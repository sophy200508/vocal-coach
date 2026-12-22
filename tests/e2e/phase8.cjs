// Miroir (fausse caméra) et liste de contrôle dans Chromium avec faux micro. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');

const URL = 'http://localhost:4178/vocal-coach/';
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
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4178', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4178') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-p8-'));
  const etats = (p) => p.evaluate(() => window.pistes.map((t) => t.readyState));

  const miroir = async () => {
    const { nav, p, bouton, voir, photo } = await ouvrir('#/espace/miroir');
    const requetes = [];
    p.on('request', (r) => !['GET', 'HEAD'].includes(r.method()) && requetes.push(r.url()));
    await etape('Ouvrir l’écran ne demande rien : caméra éteinte', async () => {
      await voir('camera', 'facultative');
      assert.equal(await p.evaluate(() => window.demandes.length), 0);
    });
    await etape('Allumer : image réellement affichée, inversée, sans micro', async () => {
      await bouton('Allumer la caméra').click();
      await p.locator('[data-test=miroir]').waitFor();
      await p.waitForFunction(() => { const v = document.querySelector('video'); return v.videoWidth > 0 && v.currentTime > 0.2 && !v.paused; });
      assert.equal(await p.evaluate(() => window.demandes[0].audio), false);
      assert.deepEqual(await p.evaluate(() => window.pistes.map((t) => t.kind)), ['video']);
      assert.match(await p.evaluate(() => getComputedStyle(document.querySelector('video')).transform), /matrix\(-1/);
    });
    await etape('Liste avec caméra : 5 oui, 1 à corriger, bilan et historique exacts', async () => {
      await bouton('Commencer la liste').click();
      // Les réponses sont visibles sans défiler, au-dessus de la barre du bas.
      const oui = await bouton('Oui').boundingBox();
      const barre = await p.locator('nav.onglets').boundingBox();
      await photo('miroir');
      assert.ok(oui.y + oui.height <= barre.y, `bouton à ${oui.y + oui.height}, barre à ${barre.y}`);
      await bouton('Oui').click();
      await voir('point', 'Épaules');
      await bouton('Pas encore').click();
      await voir('point', 'Monte-les vers les oreilles');
      assert.match(await p.evaluate(() => window.voix.filter(Boolean).at(-1)), /Monte-les/);
      await bouton('Point suivant').click();
      for (const t of ['Tête et cou', 'Inspiration', 'Mâchoire', 'En montant']) {
        await voir('point', t);
        await bouton('Oui').click();
      }
      await voir('bilan', '5 points sur 6 en place');
      await voir('bilan', 'Épaules :');
      await photo('bilan');
    });
    await etape('Quitter l’écran éteint la caméra', async () => {
      await p.locator('nav.onglets a', { hasText: 'Progrès' }).click();
      await voir('historique', 'Liste de contrôle · 5/6 points en place');
      assert.deepEqual(await etats(p), ['ended']);
    });
    await etape('Arrière-plan : caméra coupée, puis rallumée à la demande', async () => {
      await p.goto(URL + '#/espace/miroir');
      await bouton('Allumer la caméra').click();
      await p.locator('[data-test=miroir]').waitFor();
      await p.evaluate(() => {
        Object.defineProperty(document, 'hidden', { get: () => window.cache, configurable: true });
        window.cache = true;
        document.dispatchEvent(new Event('visibilitychange'));
        window.cache = false;
      });
      await voir('camera-coupee', 'coupée');
      assert.ok((await etats(p)).every((e) => e === 'ended'));
      await bouton('Allumer la caméra').click();
      await p.locator('[data-test=miroir]').waitFor();
      await bouton('Éteindre la caméra').click();
      await voir('camera', 'facultative');
      assert.ok((await etats(p)).every((e) => e === 'ended'));
    });
    await etape('Partir pendant le démarrage : la caméra ne reste pas allumée', async () => {
      const avant = (await etats(p)).length;
      await p.evaluate(() => (window.attente = 800));
      await bouton('Allumer la caméra').click();
      await p.locator('nav.onglets a', { hasText: 'Accueil' }).click();
      await p.waitForFunction((n) => window.pistes.length > n && window.pistes.every((t) => t.readyState === 'ended'), avant);
    });
    await etape('Aucun enregistreur créé, aucun envoi réseau', async () => {
      assert.equal(await p.evaluate(() => window.enregistreurs), 0);
      assert.deepEqual(requetes, []);
    });
    await nav.close();
  };

  const refus = async () => {
    const { nav, p, bouton, voir } = await ouvrir('#/espace/miroir', undefined, true);
    await etape('Caméra refusée : aide claire, liste utilisable sans caméra', async () => {
      await bouton('Allumer la caméra').click();
      await voir('erreur-camera', 'Appareil photo');
      await bouton('Commencer la liste').click();
      for (let i = 0; i < 6; i++) await bouton('Oui').click();
      await voir('bilan', '6 points sur 6 en place');
    });
    await etape('Liste arrêtée en route : rien d’enregistré', async () => {
      await bouton('Refaire').click();
      await bouton('Oui').click();
      await bouton('Arrêter la liste').click();
      await p.locator('nav.onglets a', { hasText: 'Progrès' }).click();
      await voir('historique', '6/6 points en place');
      assert.equal(await p.locator('[data-test=historique] li').count(), 1);
    });
    await nav.close();
  };

  await Promise.all([miroir(), refus()]);
  await etape('Phase 8 : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  fs.rmSync(d, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (phase 8, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
