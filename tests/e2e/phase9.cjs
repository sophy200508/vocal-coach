// Progrès, objectifs et parcours dans Chromium avec faux micro. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');

const URL = 'http://localhost:4179/vocal-coach/';
const captures = process.env.CAPTURES;
let echecs = 0, total = 0;
const erreurs = [];
async function etape(nom, fn) {
  total++;
  try { await fn(); console.log('OK ', nom); } catch (e) { echecs++; console.log('ÉCHEC', nom, '—', e.message.split('\n').slice(0, 4).join(' ')); }
}

async function ouvrir(chemin, wav, refus = false) {
  const nav = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...(wav ? [`--use-file-for-fake-audio-capture=${wav}`] : [])] });
  const ctx = await nav.newContext({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, locale: 'fr-FR', permissions: ['camera'] });
  await ctx.addInitScript(() => {
    // Synthèse vocale simulée : on note ce qui serait dit et quand la voix est coupée.
    window.voix = [];
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], speak: (u) => window.voix.push(u.text), cancel: () => window.voix.push(null) } });
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.demandes = [];
    window.pistes = [];
    window.attente = 0;
    navigator.mediaDevices.getUserMedia = async (x) => { window.demandes.push(x); const f = await g(x); if (window.attente) await new Promise((r) => setTimeout(r, window.attente)); window.pistes.push(...f.getTracks()); return f; };
    window.enregistreurs = 0;
    const R = window.MediaRecorder;
    window.MediaRecorder = class extends R { constructor(...a) { super(...a); window.enregistreurs++; } };
  });
  if (refus) await ctx.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('refus', 'NotAllowedError'); }; });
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
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4179', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4179') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-p9-'));
  // Trois semaines d'historique réaliste, qui progresse.
  const seances = [];
  const quand = (j, h) => new Date(Date.now() - j * 86400000 + h * 60000).toISOString();
  [21, 18, 15, 12, 10, 8].forEach((j, i) => {
    seances.push({ id: 'j' + i, date: quand(j, 0), espace: 'justesse', exercice: 'Niveau 1', dureeS: 60, mesures: { niveau: 1, notesTotal: 5, notesMesurees: 5, notesJustes: i < 2 ? 2 : 5, ecartMedianCents: 40 - i * 5, stabiliteMedianeCents: 14, detail: i < 2 ? '57:juste:3 55:grave:-60 57:juste:5 59:grave:-70 57:grave:-50' : '57:juste:3 55:juste:-8 57:juste:5 59:grave:-60 57:juste:2' } });
    seances.push({ id: 'r' + i, date: quand(j, 5), espace: 'respiration', exercice: 'SSS', dureeS: 7, mesures: { expirationS: 6 + i, variationDb: 2, penteDb: -1, objectifS: 6 } });
  });
  const depart = path.join(d, 'depart.json');
  fs.writeFileSync(depart, JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, exporteLe: '', reglages: { prenom: '', creeLe: '2026-12-01', etendue: { graveObs: 48, aiguObs: 64, graveConf: 50, aiguConf: 60 } }, seances }));

  const progres = async () => {
    const { nav, p, bouton, voir, photo } = await ouvrir('#/progression');
    await etape('Sans donnée : objectifs de départ à zéro, aucune courbe inventée', async () => {
      await voir('objectifs', /0\/\d jour/);
      await voir('historique', 'Aucune séance');
      assert.equal(await p.locator('.mini').count(), 0);
      assert.equal(await p.locator('[data-test=notes]').count(), 0);
      await voir('parcours', 'Fondations');
      assert.equal(await p.locator('.criteres .ok').count(), 0);
    });
    await etape('Avec historique : évolution chiffrée exacte', async () => {
      await p.goto(URL + '#/parametres');
      await p.setInputFiles('input[type=file]', depart);
      await bouton('Remplacer mes données').click();
      await p.locator('text=Sauvegarde restaurée').waitFor();
      await p.goto(URL + '#/progression');
      await voir('mesure-ecart', 'En progrès : de 35 à 20 cents');
      await voir('mesure-stabilite', 'Stable');
      await voir('mesure-duree', 'En progrès : de 7 à 10 s');
      assert.equal(await p.locator('[data-test=mesure-ecart] [data-test=valeur]').textContent(), '15 cents');
      await photo('progres');
    });
    await etape('Toucher la courbe : la première mesure s’affiche', async () => {
      const c = await p.locator('[data-test=mesure-ecart] svg').boundingBox();
      await p.mouse.move(c.x + 8, c.y + 40);
      await p.waitForFunction(() => document.querySelector('[data-test=mesure-ecart] [data-test=valeur]').textContent === '40 cents');
    });
    await etape('Notes maîtrisées et points à travailler', async () => {
      await voir('notes', 'Notes maîtrisées : 2');
      await voir('notes', /Si20\/5/);
      await p.locator('[data-test=notes]').scrollIntoViewIfNeeded();
      await photo('notes');
    });
    await etape('Parcours : étape 1 acquise, étape 2 en cours, aussi à l’accueil', async () => {
      await voir('parcours', /Semaines 1–2 · acquis/);
      await p.locator('nav.onglets a', { hasText: 'Accueil' }).click();
      await p.locator('h1', { hasText: 'Bonjour' }).waitFor();
      await voir('parcours', /Semaines 3–4 · en cours.*Placement et stabilité/s);
      await p.locator('[data-test=parcours]').scrollIntoViewIfNeeded();
      await photo('parcours');
      await bouton('Voir le contenu des étapes').click();
      await voir('parcours', 'Respirer bas');
    });
    await etape('Une séance réelle fait avancer l’objectif de régularité', async () => {
      await p.goto(URL + '#/progression');
      const lire = () => p.locator('[data-test=objectifs] li').first().locator('strong').textContent();
      const avant = parseInt((await lire()).replace('✓ ', ''), 10);
      await p.goto(URL + '#/espace/miroir');
      await bouton('Commencer la liste').click();
      for (let i = 0; i < 6; i++) await bouton('Oui').click();
      await voir('bilan', '6 points');
      await p.goto(URL + '#/progression');
      await voir('historique', '6/6 points');
      assert.equal(parseInt((await lire()).replace('✓ ', ''), 10), avant + 1);
    });
    await nav.close();
  };

  await progres();
  await etape('Phase 9 : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  fs.rmSync(d, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (phase 9, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
