// Coach, voix (simulée), placement et styles dans Chromium avec faux micro. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { ecrireWav } = require('./outils.cjs');

const URL = 'http://localhost:4177/vocal-coach/';
const captures = process.env.CAPTURES;
let echecs = 0, total = 0;
const erreurs = [];
async function etape(nom, fn) {
  total++;
  try { await fn(); console.log('OK ', nom); } catch (e) { echecs++; console.log('ÉCHEC', nom, '—', e.message.split('\n').slice(0, 4).join(' ')); }
}

async function ouvrir(chemin, wav) {
  const nav = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...(wav ? [`--use-file-for-fake-audio-capture=${wav}`] : [])] });
  const ctx = await nav.newContext({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, locale: 'fr-FR', permissions: ['microphone'] });
  await ctx.addInitScript(() => {
    // Synthèse vocale simulée : on note ce qui serait dit et quand la voix est coupée.
    window.voix = [];
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], speak: (u) => window.voix.push(u.text), cancel: () => window.voix.push(null) } });
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (x) => { const f = await g(x); window.piste = f.getAudioTracks()[0]; return f; };
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(18000);
  p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(URL + chemin);
  return {
    nav, p,
    bouton: (t) => p.getByRole('button', { name: t }),
    voir: (t, texte) => p.locator(`[data-test=${t}]`, { hasText: texte }).waitFor(),
    photo: (n) => captures && p.screenshot({ path: path.join(captures, n + '.png') }),
  };
}

(async () => {
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4177', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4177') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-p7-'));
  const M = [196, 220, 246.94, 220, 196];
  const wavMotif = ecrireWav(d, 'motif.wav', (t) => (t < 5.5 ? M[Math.floor(t / 1.1)] : 0), undefined);
  const wavLa = ecrireWav(d, 'la.wav', () => 220);
  const wavVide = ecrireWav(d, 'vide.wav', () => 0);
  const depart = path.join(d, 'depart.json');
  const hier = new Date(Date.now() - 86400000 * 1.2).toISOString();
  fs.writeFileSync(depart, JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, exporteLe: '', reglages: { prenom: '', creeLe: '2026-12-22', justesse: { base: 57, niveau: 1 } },
    seances: [{ id: 'a', date: hier, espace: 'justesse', exercice: 'Niveau 1', dureeS: 60, mesures: { notesJustes: 1, notesMesurees: 5, stabiliteMedianeCents: 10, detail: '57:grave:-42 55:grave:-40 57:juste:-20 59:grave:-60 57:grave:-45' } }] }));
  const preparer = async (x) => {
    await x.p.setInputFiles('input[type=file]', depart);
    await x.bouton('Remplacer mes données').click();
    await x.p.locator('text=Sauvegarde restaurée').waitFor();
  };
  const dit = (p) => p.evaluate(() => window.voix.filter(Boolean).at(-1) ?? '');
  const muette = (p) => p.evaluate(() => window.voix.at(-1) === null);

  const coach = async () => {
    const x = await ouvrir('#/coach', wavLa);
    const { nav, p, bouton, voir, photo } = x;
    await etape('Coach sans donnée : propose de mesurer, plan de 4 étapes', async () => {
      await voir('constats', 'aucune série de justesse');
      assert.equal(await p.locator('[data-test=plan] a').count(), 4);
    });
    await etape('Coach avec une série : tendance mesurée, conseil lu à la demande', async () => {
      await p.goto(URL + '#/parametres');
      await preparer(x);
      await p.goto(URL + '#/coach');
      await voir('constats', '42 cents en dessous');
      await bouton('Écouter le conseil').first().click();
      assert.match(await dit(p), /un peu trop bas/);
      await photo('coach');
    });
    await etape('Changer d’écran coupe la voix', async () => {
      await p.locator('nav.onglets a', { hasText: 'Exercices' }).click();
      await p.locator('h1', { hasText: 'entraîner' }).waitFor();
      await p.waitForFunction(() => window.voix.at(-1) === null);
    });
    await etape('Justesse : résultat lu, voix coupée avant le modèle, micro muet entre deux notes réparé', async () => {
      await p.goto(URL + '#/espace/justesse');
      await bouton('Commencer').click();
      await voir('etape', 'Écoute');
      assert.equal(await muette(p), true);
      await voir('verdict', 'Juste');
      assert.match(await dit(p), /^Juste !/);
      await p.evaluate(() => {
        Object.defineProperty(window.piste, 'muted', { get: () => true });
        window.piste.dispatchEvent(new Event('mute'));
      });
      await voir('verdict', 'Juste');
      await bouton('Note suivante').click();
      await voir('etape', 'À toi');
      assert.equal(await muette(p), true);
      await voir('verdict', 'Trop aiguë');
    });
    await etape('Voyelles tenues : stabilité mesurée et enregistrée', async () => {
      await p.goto(URL + '#/espace/placement');
      await bouton('Commencer les voyelles').click();
      await voir('exercice', 'Garde la même note');
      assert.equal(await muette(p), true);
      await photo('voyelles');
      await voir('resultat', 'Ligne bien stable');
    });
    await etape('Voix coupée dans les réglages : plus de lecture automatique, choix conservé', async () => {
      await p.goto(URL + '#/parametres');
      await bouton('Couper la voix').click();
      await voir('voix', 'coupée');
      await p.reload();
      await voir('voix', 'coupée');
      await p.goto(URL + '#/espace/placement');
      await bouton(/Articulation/).click();
      assert.equal(await dit(p), '');
      await p.goto(URL + '#/parametres');
      await bouton('Tester la voix').click();
      assert.match(await dit(p), /Bonjour/);
      await bouton('Activer la voix').click();
      await voir('voix', 'activée');
    });
    await etape('Exercices guidés : 3 auto-évaluations, une gêne met le coach au repos', async () => {
      await p.goto(URL + '#/espace/placement');
      for (const [titre, reponse] of [['Résonance', 'Une vibration nette'], ['Test du nez', 'Oui, nettement'], ['Articulation', 'Ça tire ou ça gêne']]) {
        await bouton(new RegExp(titre)).click();
        await voir('guide', titre);
        await bouton(reponse).click();
        await voir('resultat', reponse);
        await bouton('Terminer').click();
      }
      await p.goto(URL + '#/coach');
      await voir('constats', 'besoin de repos');
      assert.equal(await p.locator('[data-test=plan] a').count(), 1);
    });
    await nav.close();
  };

  const styles = async () => {
    const x = await ouvrir('#/espace/styles', wavMotif);
    const { nav, p, bouton, voir, photo } = x;
    await etape('Styles sans note de départ : renvoie vers la justesse', async () => {
      await p.locator('main a', { hasText: 'Trouver ma note' }).waitFor();
    });
    await etape('Ballade chantée juste : 5 notes sur 5, enregistrée', async () => {
      await p.goto(URL + '#/parametres');
      await preparer(x);
      await p.goto(URL + '#/espace/styles');
      await bouton(/^Ballade/).click();
      await voir('exercice', 'Écoute le motif');
      await voir('exercice', 'Suis la note éclairée');
      await photo('style');
      await voir('resultat', '5 justes sur 5 notes mesurées');
      assert.match(await dit(p), /en place/);
      await p.locator('nav.onglets a', { hasText: 'Progrès' }).click();
      await voir('historique', 'Ballade · 5/5 notes justes');
    });
    await etape('Styles : arrêt pendant le modèle', async () => {
      await p.goto(URL + '#/espace/styles');
      await bouton(/^Jazz/).click();
      await voir('exercice', 'Écoute le motif');
      await bouton('Arrêter').click();
      await bouton(/^Pop/).waitFor();
    });
    await nav.close();
  };

  const vide = async () => {
    const x = await ouvrir('#/parametres', wavVide);
    const { nav, p, bouton, voir } = x;
    await etape('Prénom tapé avant la fin de la lecture des données : pas écrasé', async () => {
      const q = await p.context().newPage();
      await q.addInitScript(() => {
        const ouvrirBase = indexedDB.open.bind(indexedDB);
        IDBFactory.prototype.open = function (...args) {
          const r = ouvrirBase(...args);
          const ecouter = r.addEventListener.bind(r);
          r.addEventListener = (type, f, o) => ecouter(type, type === 'success' ? (e) => setTimeout(() => f.call(r, e), 1000) : f, o);
          return r;
        };
      });
      await q.goto(URL + '#/parametres');
      await q.fill('input[name=prenom]', 'Camille');
      assert.equal(await q.locator('button[type=submit]').isDisabled(), true, 'lecture bien ralentie');
      await q.locator('button[type=submit]').click();
      await q.locator('text=Prénom enregistré.').waitFor();
      assert.equal(await q.inputValue('input[name=prenom]'), 'Camille');
      await q.close();
    });
    await etape('Styles sans chanter : aucun résultat inventé, rien d’enregistré', async () => {
      await preparer(x);
      await p.goto(URL + '#/espace/styles');
      await bouton(/^Pop/).click();
      await voir('resultat', 'Aucune note mesurée');
      await p.locator('nav.onglets a', { hasText: 'Progrès' }).click();
      await voir('historique', 'Niveau 1');
      assert.equal(await p.locator('[data-test=historique] li').count(), 1);
    });
    await nav.close();
  };

  await Promise.all([coach(), styles(), vide()]);
  await etape('Phase 7 : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  fs.rmSync(d, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (phase 7, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
