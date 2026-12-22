// Enregistrements, import, comparaison et chansons dans Chromium avec faux micro. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { ecrireWav } = require('./outils.cjs');

const URL = 'http://localhost:4176/vocal-coach/';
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
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4176', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4176') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-p6-'));
  const wav = ecrireWav(d, 'melodie.wav', (t) => [220, 246.94, 277.18, 293.66, 329.63, 293.66, 277.18, 246.94][Math.min(7, Math.floor(t))]);

  const enregistrements = async () => {
    const { nav, p, bouton, voir, photo } = await ouvrir('#/espace/enregistrements', wav);
    const jouer = async () => {
      await bouton('Écouter').click();
      await p.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.5);
      await bouton('Pause').click();
      assert.equal(await p.evaluate(() => document.querySelector('audio').paused), true);
    };
    await etape('Enregistrer : note en direct, arrêt, prise sauvegardée et analysée', async () => {
      await bouton('Enregistrer ma voix').click();
      await voir('enregistreur', 'Note entendue : La2');
      await voir('chrono', '0:07');
      await bouton('Arrêter et garder').click();
      await voir('analyse', /Étendue chantéeLa2 → Mi3/);
      await voir('analyse', /Écart à la gamme\d cents/);
      await photo('prise');
    });
    await etape('Lecture, pause, déplacement en touchant la courbe', async () => {
      await jouer();
      const c = await p.locator('[data-test=courbe]').boundingBox();
      await p.locator('[data-test=courbe]').click({ position: { x: c.width * 0.9, y: 50 } });
      await voir('position', /0:06/);
    });
    await etape('Après rechargement : prise et son toujours là ; renommer', async () => {
      await p.reload();
      await jouer();
      await p.fill('input[name=titre]', 'Premiere prise');
      await bouton('Renommer').click();
      await p.locator('h1', { hasText: 'Premiere prise' }).waitFor();
    });
    await etape('Exporter le son : fichier non vide', async () => {
      const [dl] = await Promise.all([p.waitForEvent('download'), bouton('Exporter le son').click()]);
      assert.match(dl.suggestedFilename(), /^Premiere prise\.(m4a|webm)$/);
      assert.ok(fs.statSync(await dl.path()).size > 5000);
    });
    await etape('Interruption simulée : la prise en cours est gardée', async () => {
      await p.goto(URL + '#/espace/enregistrements');
      await bouton('Enregistrer ma voix').click();
      await voir('chrono', '0:02');
      await p.evaluate(() => window.piste.dispatchEvent(new Event('mute')));
      await voir('analyse', 'Notes tenues');
      await jouer();
    });
    await etape('Importer un fichier : analysé et lisible ; faux fichier refusé', async () => {
      await p.goto(URL + '#/espace/enregistrements');
      const faux = path.join(d, 'faux.mp3');
      fs.writeFileSync(faux, 'pas du son');
      await p.setInputFiles('input[type=file]', faux);
      await voir('erreur-import', 'pas pris en charge');
      await p.setInputFiles('input[type=file]', wav);
      await p.locator('h1', { hasText: 'melodie' }).waitFor();
      await voir('analyse', /La2 → Mi3Notes tenues8/);
      await jouer();
    });
    await etape('Comparer deux prises : tableau, courbes, écoute de la seconde', async () => {
      await p.goto(URL + '#/espace/enregistrements');
      assert.equal(await p.locator('[data-test=prises] a').count(), 3);
      await bouton('Comparer des prises').click();
      await bouton(/melodie/).click();
      assert.equal(await bouton('Comparer (1)').isDisabled(), true);
      await bouton(/Premiere prise/).click();
      await bouton('Comparer (2)').click();
      await voir('comparaison', /Prise 1.*Prise 2/s);
      // Les deux courbes sont réellement dessinées (or et bleu présents dans l'image).
      await p.waitForFunction(() => {
        const c = document.querySelector('[data-test=comparaison] canvas');
        const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let or = 0, bleu = 0;
        for (let i = 0; i < px.length; i += 4) {
          if (px[i] > 200 && px[i + 2] < 140) or++;
          if (px[i] < 130 && px[i + 2] > 220) bleu++;
        }
        return or > 20 && bleu > 20;
      }, null, { timeout: 5000 });
      await photo('comparaison');
      await bouton('Prise 2').click();
      await jouer();
    });
    await etape('Supprimer : annulation puis suppression réelle', async () => {
      await bouton('Mes enregistrements').click();
      await p.locator('[data-test=prises] a', { hasText: 'melodie' }).click();
      await bouton('Supprimer…').click();
      await bouton('Annuler').click();
      await bouton('Supprimer…').click();
      await bouton('Confirmer la suppression').click();
      await p.waitForFunction(() => document.querySelectorAll('[data-test=prises] a').length === 2);
    });
    await nav.close();
  };

  const chansons = async () => {
    const { nav, p, bouton, voir, photo } = await ouvrir('#/espace/chansons/nouvelle', wav);
    await etape('Chanson : titre obligatoire, création, paroles affichées', async () => {
      await bouton('Enregistrer la chanson').click();
      await p.locator('text=Donne un titre').waitFor();
      await p.fill('input[name=titre]', 'Ma chanson test');
      await p.fill('textarea[name=paroles]', 'Première ligne\nDeuxième ligne');
      await bouton('Enregistrer la chanson').click();
      await voir('paroles', 'Deuxième ligne');
    });
    await etape('Prise liée à la chanson, paroles visibles pendant l’enregistrement', async () => {
      await bouton('Enregistrer ma voix').click();
      await voir('chrono', '0:02');
      await voir('paroles', 'Première ligne');
      await photo('chanson');
      await bouton('Arrêter et garder').click();
      await voir('prises', 'Ma chanson test');
    });
    await etape('Quitter l’écran pendant l’enregistrement : la prise est gardée', async () => {
      await bouton('Enregistrer ma voix').click();
      await voir('chrono', '0:02');
      await p.locator('a.retour').click();
      await p.waitForTimeout(1500);
      await p.reload();
      await voir('chansons', '2 prises');
    });
    await etape('Modifier puis supprimer la chanson : ses prises restent', async () => {
      await p.locator('[data-test=chansons] a').click();
      await bouton('Modifier').click();
      await p.fill('input[name=titre]', 'Titre changé');
      await bouton('Enregistrer la chanson').click();
      await p.locator('h1', { hasText: 'Titre changé' }).waitFor();
      await bouton('Supprimer…').click();
      await bouton('Confirmer la suppression').click();
      await p.locator('text=Aucune chanson').waitFor();
      await p.goto(URL + '#/espace/enregistrements');
      await voir('prises', 'Ma chanson test');
      assert.equal(await p.locator('[data-test=prises] a').count(), 2);
    });
    await nav.close();
  };

  await Promise.all([enregistrements(), chansons()]);
  await etape('Phase 6 : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  fs.rmSync(d, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (phase 6, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
