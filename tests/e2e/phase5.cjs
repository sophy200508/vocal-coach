// Respiration, étendue et échauffement dans Chromium avec faux micro. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { ecrireWav } = require('./outils.cjs');

const URL = 'http://localhost:4175/vocal-coach/';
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
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4175', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4175') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-p5-'));
  const bruit = (a) => a * (2 * Math.random() - 1);
  const wavSss = ecrireWav(d, 'sss.wav', () => 0, (t) => bruit(t > 2.5 && t < 6.5 ? 0.06 : 0.0008));
  const wavGliss = ecrireWav(d, 'gliss.wav', (t) => (t < 3 ? 220 * 2 ** (-t / 7.2) : 165 * 2 ** ((t - 3) / 5)));
  const wavLa = ecrireWav(d, 'la.wav', () => 220);

  const respiration = async () => {
    const { nav, p, bouton, voir, photo } = await ouvrir('#/espace/respiration', wavSss);
    await etape('SSS de 4 s : durée mesurée, régularité, première mesure sans objectif', async () => {
      await bouton(/^SSS/).click();
      await voir('mesure', 'Silence, j’écoute la pièce');
      await voir('mesure', 'Continue, bien régulier');
      await photo('souffle-mesure');
      await voir('resultat', /Première mesure : (3,9|4,0|4,1) s/);
      await voir('resultat', 'Volume régulier');
    });
    await etape('Essai enregistré, objectif personnel proposé ensuite', async () => {
      await bouton('Terminer').click();
      await voir('historique', /SSS · (3,9|4,0|4,1) s de souffle/);
      await voir('sons', /objectif [45] s/);
    });
    await etape('ZZZ demandé mais SSS entendu : refusé et non enregistré', async () => {
      await bouton(/^ZZZ/).click();
      await voir('resultat', 'Ce n’est pas le son attendu');
      await bouton('Terminer').click();
      assert.equal(await p.locator('[data-test=historique] li').count(), 1);
    });
    await etape('Souffle : coupure simulée, pause puis reprise', async () => {
      await bouton(/^SSS/).click();
      await voir('mesure', 'à toi');
      await p.evaluate(() => window.piste.dispatchEvent(new Event('mute')));
      await voir('interrompu', 'pause');
      await bouton('Reprendre').click();
      await voir('resultat', 's');
    });
    await nav.close();
  };

  const glissade = async () => {
    const { nav, p, bouton, voir, photo } = await ouvrir('#/espace/etendue', wavGliss);
    await etape('Glissade : notes extrêmes détectées, zone prudente après « Facile »', async () => {
      await bouton('Faire une glissade').click();
      await voir('ressenti', /Mi2 → (Mi3|Ré♯3|Fa3)/);
      await photo('etendue-ressenti');
      await bouton('Facile').click();
      await voir('zone', /Fa♯2 → (Do♯3|Ré3|Ré♯3)/);
      await photo('etendue-zone');
    });
    await etape('Glissade avec gêne : arrêt conseillé, zone inchangée', async () => {
      const avant = await p.locator('[data-test=zone] .chiffre').innerText();
      await bouton('Faire une glissade').click();
      await bouton('Gêne ou douleur').click();
      await voir('stop', 'On arrête pour aujourd’hui');
      await bouton('D’accord').click();
      assert.equal(await p.locator('[data-test=zone] .chiffre').innerText(), avant);
    });
    await etape('Étendue visible dans Progrès', async () => {
      await p.locator('nav.onglets a', { hasText: 'Progrès' }).click();
      await voir('etendue', 'Zone confortable : Fa♯2');
    });
    await nav.close();
  };

  const paliers = async () => {
    const { nav, p, bouton, voir } = await ouvrir('#/parametres', wavLa);
    await etape('Palier : note juste et facile = +1 demi-ton ; note suivante ratée = zone inchangée', async () => {
      const f = path.join(d, 'depart.json');
      fs.writeFileSync(f, JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, exporteLe: '', seances: [], reglages: { prenom: '', creeLe: '2026-12-22', etendue: { graveObs: 50, aiguObs: 58, graveConf: 52, aiguConf: 56 } } }));
      await p.setInputFiles('input[type=file]', f);
      await bouton('Remplacer mes données').click();
      await p.locator('text=Sauvegarde restaurée').waitFor();
      await p.goto(URL + '#/espace/etendue');
      await voir('zone', 'Mi2 → Sol♯2');
      await bouton('Vers les aigus').click();
      await voir('exercice', 'Écoute');
      await voir('ressenti', 'La2');
      await bouton('Facile').click();
      await voir('rate', 'Trop grave');
      await bouton('Arrêter là').click();
      await voir('zone', 'Mi2 → La2');
    });
    await nav.close();
  };

  const sansMicro = async () => {
    const { nav, p, bouton, voir, photo } = await ouvrir('#/espace/echauffement');
    await p.clock.install();
    await etape('Échauffement : pause, passer, déroulé complet, enregistrement', async () => {
      await bouton('Commencer').click();
      await voir('etape', 'Étape 1 sur 5');
      await bouton('Pause').click();
      const r = await p.locator('[data-test=reste]').innerText();
      await p.clock.runFor(5000);
      assert.equal(await p.locator('[data-test=reste]').innerText(), r);
      await bouton('Continuer').click();
      await bouton('Passer').click();
      await voir('etape', 'Étape 2 sur 5');
      await photo('echauffement');
      await p.clock.runFor(41000);
      await voir('etape', 'Étape 3 sur 5');
      await p.clock.runFor(46000);
      await voir('etape', 'Étape 4 sur 5');
      await p.clock.runFor(46000);
      await voir('etape', 'Étape 5 sur 5');
      await p.clock.runFor(61000);
      await bouton('Détendue').click();
      await voir('message', 'Bien');
      await p.locator('nav.onglets a', { hasText: 'Progrès' }).click();
      await voir('historique', /Échauffement · Échauffement · 19\d s/);
    });
    await etape('Respiration guidée : inspire, expire, fin enregistrée ; arrêt = rien d’enregistré', async () => {
      await p.evaluate(() => (location.hash = '#/espace/respiration'));
      await bouton('Respirer avec le guide').click();
      await p.clock.runFor(1000);
      await voir('guidee', 'Inspire');
      await p.clock.runFor(5000);
      await voir('guidee', 'Expire');
      await photo('respiration-guidee');
      await bouton('Arrêter').click();
      await voir('historique', 'Aucun essai');
      await bouton('Respirer avec le guide').click();
      await p.clock.fastForward(120000); // mise en veille : ne doit pas terminer l'exercice
      await voir('guidee', 'Respiration 1 sur 5');
      await p.clock.runFor(51000);
      await voir('historique', 'Respiration guidée · 50 s');
    });
    await nav.close();
  };

  await Promise.all([respiration(), glissade(), paliers(), sansMicro()]);
  await etape('Phase 5 : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  fs.rmSync(d, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (phase 5, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
