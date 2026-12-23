// Vocalises (1.2.0) dans Chromium, avec une voix synthétique qui chante au signal. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');

const URL = 'http://localhost:4183/vocal-coach/';
const captures = process.env.CAPTURES;
let echecs = 0, total = 0;
const erreurs = [];
async function etape(nom, fn) {
  total++;
  try { await fn(); console.log('OK ', nom); } catch (e) { echecs++; console.log('ÉCHEC', nom, '—', e.message.split('\n').slice(0, 4).join(' ')); }
}

(async () => {
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4183', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4183') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-voc-'));
  const nav = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await nav.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', permissions: ['microphone'] });
  await ctx.addInitScript(() => {
    window.voix = [];
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], speak: (u) => window.voix.push(u.text), cancel: () => undefined } });
    // Le micro rend ce que chanter() joue dans un autre contexte audio ; on note aussi les modèles joués par l'app.
    window.modeles = [];
    let bouche = null, sortie = null;
    navigator.mediaDevices.getUserMedia = async () => {
      bouche = new AudioContext();
      sortie = bouche.createMediaStreamDestination();
      window.piste = sortie.stream.getAudioTracks()[0];
      return sortie.stream;
    };
    const creer = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const o = creer.call(this);
      if (this !== bouche) { window.contexte = this; const s = o.start.bind(o); o.start = (t) => { window.modeles.push(o.frequency.value); s(t); }; }
      return o;
    };
    window.chanter = (midis, noteS) => {
      const o = bouche.createOscillator(), g = bouche.createGain(), t = bouche.currentTime + 0.1;
      o.type = 'triangle';
      g.gain.value = 0.4;
      midis.forEach((m, i) => o.frequency.setValueAtTime(440 * 2 ** ((m - 69) / 12), t + i * noteS));
      o.connect(g).connect(sortie);
      o.start(t);
      o.stop(t + midis.length * noteS + 0.3);
    };
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('pageerror', (e) => erreurs.push(e.message));
  const bouton = (t) => p.getByRole('button', { name: t });
  const voir = (t, texte) => p.locator(`[data-test=${t}]`, { hasText: texte }).waitFor();
  const photo = (n) => captures && p.screenshot({ path: path.join(captures, n + '.png') });
  const restaurer = async (reglages) => {
    const f = path.join(d, 's.json');
    fs.writeFileSync(f, JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, exporteLe: '', seances: [], reglages: { prenom: '', creeLe: '2026-12-22', ...reglages } }));
    await p.goto(URL + '#/parametres');
    await p.setInputFiles('input[type=file]', f);
    await bouton('Remplacer mes données').click();
    await p.locator('text=Sauvegarde restaurée').waitFor();
    await p.goto(URL + '#/espace/vocalises');
  };
  const TROIS = [0, 2, 4, 2, 0];
  /** Attend le tour de chant et chante le palier ; vérifie que le modèle joué est le bon. */
  const chanterPalier = async (n, depart, motif = TROIS, noteS = 0.9, decalage = () => 0) => {
    await voir('exercice', `palier ${n} sur`);
    await voir('exercice', 'À toi');
    const joues = await p.evaluate((k) => window.modeles.slice(-k).map((f) => Math.round(69 + 12 * Math.log2(f / 440))), motif.length);
    assert.deepEqual(joues, motif.map((m) => depart + m));
    await p.evaluate(([m, s]) => window.chanter(m, s), [motif.map((m, i) => depart + m + decalage(i)), noteS]);
  };

  await etape('Sans zone mesurée : renvoie vers la mesure', async () => {
    await p.goto(URL + '#/entrainement');
    await p.locator('main a', { hasText: 'Vocalises' }).click();
    await voir('sans-zone', 'Il me faut d’abord ta zone confortable');
  });
  await etape('Zone étroite : air trop large refusé, autre proposé avec ses limites', async () => {
    await restaurer({ etendue: { graveObs: 50, aiguObs: 60, graveConf: 52, aiguConf: 58 } });
    await bouton(/Trois notes.*3 paliers, de Mi2 à La♯2/).waitFor();
    assert.equal(await p.locator('[data-test=trop-large]').count(), 2);
    await photo('vocalises-accueil');
  });
  await etape('Palier 1 juste, palier 2 trop bas puis refait, palier 3 non chanté', async () => {
    await bouton(/Trois notes/).click();
    await voir('exercice', 'Écoute');
    await chanterPalier(1, 52);
    await p.waitForTimeout(1500);
    await photo('vocalises-chant');
    await voir('palier', 'Palier réussi');
    assert.equal(await p.evaluate(() => window.voix.length), 0, 'voix du coach muette entre les paliers');
    await bouton('Palier suivant').click();
    await chanterPalier(2, 53, TROIS, 0.9, () => -0.9);
    await voir('palier', 'Tout l’air est trop bas');
    await photo('vocalises-palier');
    await bouton('Refaire ce palier').click();
    await chanterPalier(2, 53);
    await voir('palier', 'Palier réussi');
    await bouton('Palier suivant').click();
    await voir('palier', 'Pas assez de voix captée');
    await bouton('Arrêter là').click();
    await voir('bilan', '2 paliers réussis sur 2 mesurés');
    assert.match(await p.evaluate(() => window.voix.at(-1)), /réussis/);
    assert.equal(await p.evaluate(() => window.piste.readyState), 'ended', 'micro libéré');
    await photo('vocalises-bilan');
  });
  await etape('Une seule séance dans l’historique, avec le dernier essai du palier refait', async () => {
    await p.goto(URL + '#/progression');
    await voir('historique', 'Vocalises · Trois notes · 2/2 paliers réussis');
    assert.equal(await p.locator('[data-test=historique] li').count(), 1);
  });
  await etape('Audio interrompu pendant le modèle : pause, reprise du même palier', async () => {
    await p.goto(URL + '#/espace/vocalises');
    await bouton(/Trois notes/).click();
    await voir('exercice', 'Écoute');
    await p.evaluate(() => window.contexte.suspend());
    await voir('interrompu', 'Exercice en pause');
    await bouton('Reprendre').click();
    await chanterPalier(1, 52);
    await voir('palier', 'Palier réussi');
  });
  await etape('Audio coupé entre deux paliers : le palier suivant relance le micro', async () => {
    await p.evaluate(() => window.contexte.suspend());
    await p.waitForTimeout(300);
    assert.equal(await p.locator('[data-test=interrompu]').count(), 0);
    await bouton('Palier suivant').click();
    await chanterPalier(2, 53, TROIS, 0.9, (i) => (i > 1 ? -1.2 : 0));
    await voir('palier', 'Palier à reprendre');
  });
  await etape('Quitter sans bilan : les paliers mesurés sont gardés', async () => {
    await p.locator('nav.onglets a', { hasText: 'Progrès' }).click();
    await voir('historique', '1/2 paliers réussis');
    assert.equal(await p.locator('[data-test=historique] li').count(), 2);
  });
  await etape('Cinq notes : gamme de neuf notes juste ; paliers autour de la note confortable', async () => {
    await restaurer({ justesse: { base: 55, niveau: 1 }, etendue: { graveObs: 48, aiguObs: 66, graveConf: 50, aiguConf: 64 } });
    await bouton(/Cinq notes.*8 paliers, de Ré2 à Mi3/).click();
    await chanterPalier(1, 50, [0, 2, 4, 5, 7, 5, 4, 2, 0], 0.75);
    await p.waitForTimeout(1200);
    await photo('vocalises-cinq');
    await voir('palier', '9 notes justes sur 9');
  });
  await etape('Gêne signalée : arrêt, repos demandé par le coach, résultat conservé', async () => {
    await bouton('Ça me gêne').click();
    await voir('stop', 'On arrête pour aujourd’hui');
    await p.locator('[data-test=stop] a').click();
    await voir('constats', 'besoin de repos');
    await p.goto(URL + '#/progression');
    await voir('historique', '1/1 paliers réussis, gêne signalée');
  });
  await etape('Vocalises : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  await nav.close();
  fs.rmSync(d, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (vocalises, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
