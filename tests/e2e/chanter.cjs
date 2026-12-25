// Chanter une chanson (1.3.0) dans Chromium, avec une voix synthétique qui chante au signal. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const kar = require('../midi.cjs');

const URL = 'http://localhost:4184/vocal-coach/';
const captures = process.env.CAPTURES;
let echecs = 0, total = 0;
const erreurs = [];
async function etape(nom, fn) {
  total++;
  try { await fn(); console.log('OK ', nom); } catch (e) { echecs++; console.log('ÉCHEC', nom, '—', e.message.split('\n').slice(0, 4).join(' ')); }
}

(async () => {
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4184', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4184') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-cha-'));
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
    // Fuite des écouteurs : le contrôle (440 Hz) est aussi envoyé au micro.
    window.fuite = () => { const o = creer.call(bouche); o.frequency.value = 440; const g = bouche.createGain(); g.gain.value = 0.3; o.connect(g).connect(sortie); o.start(); o.stop(bouche.currentTime + 1); };
    window.chanter = (midis, noteS) => {
      const o = bouche.createOscillator(), g = bouche.createGain(), t = bouche.currentTime + 0.1;
      o.type = 'triangle';
      g.gain.value = 0.4;
      let s = t;
      const durees = midis.map((_, i) => (Array.isArray(noteS) ? noteS[i] : noteS));
      midis.forEach((m, i) => { o.frequency.setValueAtTime(440 * 2 ** ((m - 69) / 12), s); s += durees[i]; });
      o.connect(g).connect(sortie);
      o.start(t);
      o.stop(s);
    };
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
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
    await p.goto(URL + '#/espace/chanter');
  };
  const ODE = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60];
  const NOIRE = 60 / 92;
  const RYTHME = ODE.map((_, i) => NOIRE * ([12, 27].includes(i) ? 1.5 : [13, 28].includes(i) ? 0.5 : [14, 29].includes(i) ? 2 : 1));
  /** Attend la fin du décompte puis chante. */
  const chanter = async (midis, durees) => {
    await voir('scene', 'À toi');
    await p.waitForFunction(() => document.querySelector('[data-test=decompte]')?.textContent === '1');
    await p.waitForFunction(() => document.querySelector('[data-test=decompte]')?.textContent === '');
    await p.evaluate(([m, s]) => window.chanter(m, s), [midis, durees]);
  };
  const zone = { graveObs: 48, aiguObs: 66, graveConf: 52, aiguConf: 62 };

  await etape('Sans zone mesurée : renvoie vers la mesure, liste visible', async () => {
    await p.goto(URL + '#/studio');
    await p.locator('main a', { hasText: 'Chanter une chanson' }).click();
    await voir('sans-zone', 'zone confortable');
    await voir('niveau-1', 'Au clair de la lune');
    await p.goto(URL + '#/espace/chanter/ode');
    await voir('sans-zone', 'zone confortable');
  });
  await etape('Tonalité adaptée à la zone, réglable, alerte au-dessus', async () => {
    await restaurer({ etendue: zone });
    await voir('niveau-3', 'Plus large que ta zone');
    await voir('niveau-2', 'à débloquer');
    await voir('xp', '0 XP');
    await voir('xp', 'Pour toi : Ode à la joie');
    await photo('chanter-liste');
    await p.fill('input[name=recherche]', 'FRERE');
    await voir('niveau-3', 'Frère Jacques');
    assert.equal(await p.locator('[data-test=niveau-1]').count(), 0);
    await p.locator('main a', { hasText: 'Frère Jacques' }).click();
    await voir('passage', '2 chansons faciles à 70 % (0/2)');
    assert.equal(await bouton('Chanter').count(), 0);
    await p.goBack();
    await p.fill('input[name=recherche]', '');
    await p.locator('main a.carte', { hasText: 'Ode à la joie' }).click();
    await voir('tonalite', 'De Sol2 à Ré3. 5 demi-tons plus bas');
    await bouton('Plus haut').click();
    await voir('tonalite', 'Attention : 1 demi-ton au-dessus');
    await bouton('Tonalité conseillée').click();
    await voir('tonalite', 'peut tenir');
    await photo('chanter-reglages');
  });
  await etape('Écouter : mélodie dans la bonne tonalité, micro non demandé, arrêt net', async () => {
    await bouton('Écouter d’abord').click();
    await voir('scene', 'Écoute');
    const joues = await p.evaluate(() => window.modeles.map((f) => Math.round(69 + 12 * Math.log2(f / 440))));
    assert.ok(joues.includes(59), String(joues));
    assert.equal(await p.evaluate(() => window.piste), undefined);
    await bouton('Arrêter').click();
    await voir('tonalite', 'Ta tonalité');
  });
  await etape('Chanson entière a cappella : aucun son pendant le chant, score, étoiles, prise réécoutable et gardée', async () => {
    await bouton('Chanter').click();
    await voir('scene', 'Ta première note');
    await voir('scene', 'À toi');
    const avant = await p.evaluate(() => window.modeles.length);
    await chanter(ODE.map((m) => m - 5), RYTHME);
    await p.waitForTimeout(3500);
    await photo('chanter-scene');
    await voir('resultat', 'notes justes sur 30');
    assert.equal(await p.evaluate(() => window.modeles.length), avant, 'aucune musique pendant le chant');
    const score = Number((await p.locator('[data-test=resultat] .chiffre').textContent()).replace(/\D/g, ''));
    assert.ok(score >= 90, `score ${score}`);
    assert.equal(await p.locator('.etoiles').textContent(), '★★★');
    const rythme = Number(/Rythme : (\d+) %/.exec(await p.locator('[data-test=resultat]').textContent())[1]);
    assert.ok(rythme >= 80, `rythme ${rythme}`);
    await photo('chanter-resultat');
    await p.waitForFunction(() => document.querySelector('[data-test=prise] audio')?.readyState >= 1);
    await bouton('Garder cette prise').click();
    await voir('prise', 'Prise gardée');
  });
  await etape('Phrase seule : modèle joué puis chant trop bas, repéré', async () => {
    await p.locator('[data-test=phrases] button').nth(1).click();
    await voir('scene', 'ne chante pas encore');
    await chanter(ODE.slice(8, 15).map((m) => m - 6), RYTHME.slice(8, 15));
    await voir('resultat', '0 notes justes sur 7');
    await voir('resultat', 'trop basses');
  });
  await etape('Étapes d’apprentissage à jour, liste créée, filtrée puis supprimée', async () => {
    await bouton('Réglages').click();
    await voir('etapes', '0 sur 4 à 70 %');
    await voir('etapes', 'meilleur résultat');
    await p.fill('input[name=nouvelle-liste]', 'Le soir');
    await bouton('Créer et y ajouter la chanson').click();
    await bouton('✓ Le soir').waitFor();
    await p.goto(URL + '#/espace/chanter');
    await p.selectOption('select[name=liste]', 'Le soir');
    assert.equal(await p.locator('[data-test^=niveau] a').count(), 1);
    await bouton('Supprimer cette liste').click();
    await voir('niveau-3', 'Frère Jacques');
    await voir('passage', '(1/2)');
    await p.goto(URL + '#/espace/chanter/ode');
  });
  await etape('Écouteurs non branchés : le micro entend le contrôle, chant refusé', async () => {
    await p.selectOption('select[name=ecouteurs]', '1');
    await bouton('Chanter').click();
    await p.locator('text=Je vérifie tes écouteurs').waitFor();
    await p.evaluate(() => window.fuite());
    await voir('message', 'Le micro entend la musique');
  });
  await etape('Avec écouteurs : la musique joue pendant le chant ; interruption puis reprise', async () => {
    await bouton('Chanter').click();
    await voir('scene', 'À toi');
    const n = await p.evaluate(() => window.modeles.length);
    await p.waitForFunction((k) => window.modeles.length > k + 5, n);
    await p.evaluate(() => window.contexte.suspend());
    await voir('interrompu', 'Exercice en pause');
    await bouton('Reprendre').click();
    await voir('scene', 'À toi');
    await bouton('Arrêter').click();
    assert.equal(await p.evaluate(() => window.piste.readyState), 'ended', 'micro libéré');
    await p.selectOption('select[name=ecouteurs]', '0');
  });
  await etape('Fichier étranger refusé, KAR importé dans une chanson, paroles et tonalité', async () => {
    await p.goto(URL + '#/espace/chansons/nouvelle');
    await p.fill('input[name=titre]', 'Ma chanson');
    await bouton('Enregistrer la chanson').click();
    await voir('melodie', 'fichier MIDI ou KAR');
    await p.setInputFiles('input[name=midi]', { name: 'x.mid', mimeType: 'audio/midi', buffer: Buffer.from('pas du midi, vraiment pas') });
    await voir('melodie', 'n’est pas un fichier MIDI');
    await p.setInputFiles('input[name=midi]', { name: 'x.kar', mimeType: 'audio/midi', buffer: kar.fichier() });
    await voir('melodie', '8 notes, de Do3 à Sol3');
    await voir('melodie', 'Paroles trouvées');
    await photo('chanter-import');
    await bouton('Utiliser cette piste').click();
    await p.locator('main a', { hasText: 'Chanter avec le défilement' }).click();
    await voir('phrases', 'Bonjour toi là');
    await voir('tonalite', '5 demi-tons plus bas');
  });
  await etape('Chanson importée, non chantée : aucun score inventé', async () => {
    await bouton('Chanter').click();
    await voir('resultat', 'Pas assez de voix captée');
  });
  await etape('Modifier le titre garde la mélodie', async () => {
    await p.goto(URL + '#/espace/chansons');
    await p.locator('main a', { hasText: 'Ma chanson' }).click();
    await bouton('Modifier').click();
    await p.fill('input[name=titre]', 'Ma chanson 2');
    await bouton('Enregistrer la chanson').click();
    await voir('melodie', 'Une mélodie est associée');
  });
  await etape('Historique et meilleur score : chanson entière et phrase, rien pour le silence', async () => {
    await p.goto(URL + '#/espace/chanter');
    await voir('niveau-0', 'Ma chanson 2');
    await p.locator('[data-test=niveau-1] .badge').waitFor();
    await p.goto(URL + '#/progression');
    await voir('historique', 'Ode à la joie, phrase 2 · 0 % de notes justes');
    assert.equal(await p.locator('[data-test=historique] li').count(), 2);
    await p.goto(URL + '#/espace/enregistrements');
    await voir('prises', 'Ode à la joie');
  });
  await etape('Chanter : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  await nav.close();
  fs.rmSync(d, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (chanter, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
