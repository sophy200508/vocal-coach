// Oreille et tonalité (1.1.0) dans Chromium. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { ecrireWav } = require('./outils.cjs');

const URL = 'http://localhost:4182/vocal-coach/';
const captures = process.env.CAPTURES;
let echecs = 0, total = 0;
const erreurs = [];
async function etape(nom, fn) {
  total++;
  try { await fn(); console.log('OK ', nom); } catch (e) { echecs++; console.log('ÉCHEC', nom, '—', e.message.split('\n').slice(0, 4).join(' ')); }
}

(async () => {
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4182', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4182') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-enr-'));
  const wav = ecrireWav(d, 'melodie.wav', (t) => [220, 246.94, 277.18, 293.66, 329.63, 293.66, 277.18, 246.94][Math.min(7, Math.floor(t))]);
  const nav = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] });
  const ctx = await nav.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', permissions: ['microphone'] });
  await ctx.addInitScript(() => {
    // Fréquences réellement envoyées au haut-parleur, et session audio d'iOS simulée.
    window.sons = [];
    const creer = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      window.contexte = this;
      const o = creer.call(this);
      const start = o.start.bind(o);
      o.start = (t) => { window.sons.push(o.frequency.value); start(t); };
      return o;
    };
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
    window.demandesMicro = 0;
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (x) => { window.demandesMicro++; window.sessionAuMicro = navigator.audioSession.type; return g(x); };
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('pageerror', (e) => erreurs.push(e.message));
  const bouton = (t) => p.getByRole('button', { name: t, exact: true });
  const voir = (t, texte) => p.locator(`[data-test=${t}]`, { hasText: texte }).waitFor();
  const photo = (n) => captures && p.screenshot({ path: path.join(captures, n + '.png') });
  const session = () => p.evaluate(() => navigator.audioSession.type);
  /** Répond à une série d'après les sons joués ; `juste(i)` dit s'il faut bien répondre. */
  const serie = async (juste, ecart) => {
    for (let i = 0; i < 10; i++) {
      await voir('question', `Question ${i + 1} sur 10`);
      await p.waitForFunction(() => [...document.querySelectorAll('main button')].find((b) => b.textContent === 'Plus haute')?.disabled === false);
      const [a, b] = await p.evaluate(() => window.sons.slice(-2));
      assert.ok(Math.abs(Math.abs(1200 * Math.log2(b / a)) - ecart) < 0.5, `écart joué : ${1200 * Math.log2(b / a)}`);
      const haute = b > a;
      await bouton(haute === juste(i) ? 'Plus haute' : 'Plus basse').click();
      await voir('question', juste(i) ? 'Oui !' : 'Pas cette fois');
      await voir('correction', haute ? 'plus haute' : 'plus basse');
      if (i === 0) await photo('oreille-reponse');
      await bouton(i < 9 ? 'Question suivante' : 'Voir mon résultat').click();
    }
  };

  await etape('Oreille : réponses bloquées pendant l’écoute, session « playback », micro jamais demandé', async () => {
    await p.goto(URL + '#/entrainement');
    await p.locator('main a', { hasText: 'Oreille' }).click();
    await voir('depart', 'Niveau 1 sur 5');
    await photo('oreille-accueil');
    await bouton('Commencer').click();
    assert.equal(await bouton('Plus haute').isDisabled(), true);
    assert.equal(await session(), 'playback');
    assert.equal(await p.evaluate(() => window.demandesMicro), 0);
  });
  await etape('Série réussie : 10 sur 10, écart joué exact, niveau 2 retenu après rechargement', async () => {
    await serie(() => true, 400);
    await voir('resultat', '10 bonnes réponses sur 10');
    assert.equal(await session(), 'auto');
    await photo('oreille-resultat');
    await p.reload();
    await voir('depart', 'Niveau 2 sur 5');
  });
  await etape('Série au hasard : 5 sur 10, dit que ça ne prouve rien, redescend', async () => {
    await bouton('Commencer').click();
    await serie((i) => i % 2 === 0, 200);
    await voir('resultat', '5 bonnes réponses sur 10');
    await voir('resultat', 'hasard');
    await bouton('Nouvelle série').click();
    await voir('depart', 'Niveau 1 sur 5');
  });
  await etape('Son interrompu : message clair, réponse impossible, puis reprise', async () => {
    await bouton('Commencer').click();
    await p.waitForFunction(() => document.querySelector('.suite .actif')?.textContent === 'Note 2');
    await p.evaluate(() => window.contexte.suspend());
    await voir('message', 'pas pu être joué');
    assert.equal(await bouton('Plus haute').isDisabled(), true);
    await bouton('Écouter').click();
    await p.waitForFunction(() => [...document.querySelectorAll('main button')].find((b) => b.textContent === 'Plus haute')?.disabled === false);
    await bouton('Arrêter').click();
    await voir('depart', 'Niveau 1');
    assert.equal(await session(), 'auto');
  });
  await etape('Quitter pendant l’écoute, puis chanter : session rendue au micro ; série incomplète non enregistrée', async () => {
    await bouton('Commencer').click();
    await p.locator('nav.onglets a', { hasText: 'Studio' }).click();
    await p.locator('main a', { hasText: 'Mes enregistrements' }).click();
    await bouton('Enregistrer ma voix').click();
    await voir('chrono', '0:07');
    assert.equal(await p.evaluate(() => window.sessionAuMicro), 'auto');
    await bouton('Arrêter et garder').click();
    await voir('analyse', 'Étendue chantée');
    const prise = p.url();
    await p.goto(URL + '#/progression');
    await voir('historique', /Un ton · 5\/10 bonnes réponses.*Deux tons · 10\/10 bonnes réponses/s);
    assert.equal(await p.locator('[data-test=historique] li').count(), 2);
    await p.goto(prise);
  });
  await etape('Tonalité sans zone mesurée : aucun conseil inventé', async () => {
    await voir('tonalite', 'Il me faut d’abord ta zone confortable');
    await p.locator('[data-test=tonalite] a', { hasText: 'Mesurer ma zone' }).waitFor();
  });
  // Prise : La2 (57) → Mi3 (64).
  const prise = p.url();
  for (const [nom, graveConf, aiguConf, attendu] of [
    ['trop aiguë', 50, 61, 'Essaie 3 demi-tons plus bas'],
    ['trop grave', 58, 70, 'Essaie 1 demi-ton plus haut'],
    ['adaptée', 55, 65, 'Garde cette tonalité'],
    ['plus large que la zone', 57, 62, 'Changer la tonalité ne suffit pas'],
  ]) {
    await etape(`Tonalité ${nom} : « ${attendu} »`, async () => {
      const f = path.join(d, 's.json');
      fs.writeFileSync(f, JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, exporteLe: '', seances: [], reglages: { prenom: '', creeLe: '2026-12-22', etendue: { graveObs: 45, aiguObs: 72, graveConf, aiguConf } } }));
      await p.goto(URL + '#/parametres');
      await p.setInputFiles('input[type=file]', f);
      await bouton('Remplacer mes données').click();
      await p.locator('text=Sauvegarde restaurée').waitFor();
      await p.goto(prise);
      await voir('tonalite', attendu);
      await voir('tonalite', 'Prise : La2 → Mi3');
      if (captures && graveConf === 50) await p.locator('[data-test=tonalite]').screenshot({ path: path.join(captures, 'tonalite.png') });
    });
  }
  await etape('Enrichissement : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  await nav.close();
  fs.rmSync(d, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (enrichissement, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
