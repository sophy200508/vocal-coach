// Tests de bout en bout dans Chromium (viewport iPhone). NE VALIDE PAS Safari iOS.
// Usage : npm run build && npm run e2e
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');

const URL = 'http://localhost:4173/vocal-coach/';
const captures = process.env.CAPTURES;
const resultats = [];

async function etape(nom, fn) {
  try {
    await fn();
    resultats.push(['OK ', nom]);
  } catch (e) {
    resultats.push(['ÉCHEC', `${nom} — ${e.message.split('\n')[0]}`]);
  }
}

(async () => {
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4173') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
    setTimeout(() => ko(new Error('serveur trop lent')), 20000);
  });
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, acceptDownloads: true, locale: 'fr-FR' });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  page.on('pageerror', (e) => erreurs.push(e.message));
  // Attend que le titre de l'écran corresponde (le rendu suit le changement d'adresse).
  const attendreH1 = async (attendu) => {
    await page.locator('h1', { hasText: attendu }).first().waitFor({ timeout: 4000 });
  };
  const attendreTexte = (sel, attendu) => page.locator(sel, { hasText: attendu }).first().waitFor({ timeout: 4000 });
  const photo = async (n) => captures && page.screenshot({ path: path.join(captures, n + '.png'), fullPage: true });

  await page.goto(URL);

  await etape('Accueil : titre, séances à zéro, aide installation', async () => {
    await attendreH1(/^Bonjour$/);
    await attendreTexte('[data-test=etat-seances]', /Aucune séance/);
    assert.equal(await page.locator('[data-test=aide-installation]').count(), 1);
    await photo('accueil');
  });

  const onglets = [['Coach', /coach/i], ['Exercices', /entraîner/i], ['Studio', /Chansons/], ['Progrès', /progrès/i], ['Accueil', /Bonjour/]];
  for (const [nom, attendu] of onglets) {
    await etape(`Onglet ${nom}`, async () => {
      await page.locator('nav.onglets a', { hasText: nom }).click();
      await attendreH1(attendu);
      assert.equal((await page.locator('nav.onglets a[aria-current=page]').innerText()).trim(), nom);
      await photo('onglet-' + nom);
    });
  }

  const fiches = { '#/entrainement': ['Échauffement', 'Justesse', 'Respiration', 'Placement vocal', 'Notes graves et aiguës', 'Entraînement par style'], '#/studio': ['Mes chansons', 'Mes enregistrements'] };
  for (const [groupe, titres] of Object.entries(fiches)) {
    for (const titre of titres) {
      await etape(`Fiche ${titre} : ouverture, mention « À venir », retour`, async () => {
        await page.goto(URL + groupe);
        await page.locator('a.carte.lien', { hasText: titre }).click();
        await attendreH1(new RegExp('^' + titre + '$'));
        await attendreTexte('main', /À venir · étape \d+ sur 10/);
        assert.equal(await page.locator('main button').count(), 0, 'aucun bouton sur une fiche non disponible');
        await page.locator('a.retour').click();
        await page.waitForFunction((g) => location.hash === g, groupe, { timeout: 4000 });
        await page.locator('a.carte.lien').first().waitFor();
      });
    }
  }
  await page.goto(URL + '#/espace/justesse');
  await photo('fiche-justesse');

  await etape('Adresse inconnue : page introuvable et retour accueil', async () => {
    await page.goto(URL + '#/nimporte');
    await attendreTexte('main', /introuvable/);
    await page.locator('main a.bouton').click();
    await attendreH1(/^Bonjour/);
  });

  await etape('Bouton Paramètres', async () => {
    await page.locator('header a[aria-label=Paramètres]').click();
    await attendreH1('Réglages et données');
    await photo('parametres');
  });

  await etape('Prénom : enregistré, conservé après rechargement, affiché à l’accueil', async () => {
    await page.fill('input[name=prenom]', 'Camille');
    await page.locator('button', { hasText: 'Enregistrer' }).click();
    await page.locator('text=Prénom enregistré.').waitFor();
    await page.reload();
    assert.equal(await page.inputValue('input[name=prenom]'), 'Camille');
    await page.goto(URL + '#/');
    await page.locator('h1', { hasText: 'Bonjour Camille' }).waitFor();
  });

  let fichierSauvegarde;
  await etape('Créer une sauvegarde : fichier valide', async () => {
    await page.goto(URL + '#/parametres');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Créer une sauvegarde' }).click()]);
    fichierSauvegarde = path.join(os.tmpdir(), 'vc-e2e-' + Date.now() + '.json');
    await dl.saveAs(fichierSauvegarde);
    const s = JSON.parse(fs.readFileSync(fichierSauvegarde, 'utf8'));
    assert.equal(s.format, 'vocal-coach-sauvegarde');
    assert.equal(s.reglages.prenom, 'Camille');
    assert.match(dl.suggestedFilename(), /^vocal-coach-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);
  });

  await etape('Tout effacer : annulation puis confirmation', async () => {
    await page.locator('button', { hasText: 'Tout effacer…' }).click();
    await page.locator('[data-test=effacement] button', { hasText: 'Annuler' }).click();
    assert.equal(await page.locator('button', { hasText: 'Confirmer l’effacement' }).count(), 0);
    await page.locator('button', { hasText: 'Tout effacer…' }).click();
    await page.locator('button', { hasText: 'Confirmer l’effacement' }).click();
    await page.locator('text=Toutes les données ont été effacées.').waitFor();
    await page.reload();
    assert.equal(await page.inputValue('input[name=prenom]'), '');
  });

  await etape('Restaurer : fichier invalide refusé avec message', async () => {
    const mauvais = path.join(os.tmpdir(), 'vc-mauvais.json');
    fs.writeFileSync(mauvais, '{"format":"autre"}');
    await page.setInputFiles('input[type=file]', mauvais);
    await page.locator('button', { hasText: 'Remplacer mes données' }).click();
    await page.locator('.message.erreur', { hasText: 'pas une sauvegarde' }).waitFor();
  });

  await etape('Restaurer : annulation puis restauration réelle', async () => {
    await page.setInputFiles('input[type=file]', fichierSauvegarde);
    await page.locator('[data-test=sauvegarde] button', { hasText: 'Annuler' }).click();
    assert.equal(await page.locator('button', { hasText: 'Remplacer mes données' }).count(), 0);
    await page.setInputFiles('input[type=file]', fichierSauvegarde);
    await page.locator('button', { hasText: 'Remplacer mes données' }).click();
    await page.locator('text=Sauvegarde restaurée').waitFor();
    await page.reload();
    assert.equal(await page.inputValue('input[name=prenom]'), 'Camille');
  });

  await etape('Stockage : état affiché, demande de protection répond', async () => {
    const bloc = page.locator('[data-test=stockage]');
    await bloc.locator('strong', { hasText: /active/ }).waitFor();
    const b = bloc.locator('button', { hasText: 'Demander la protection' });
    if (await b.count()) {
      await b.click();
      await bloc.locator('.message').waitFor();
    }
  });

  await etape('Aucun débordement horizontal (430 et 320 px)', async () => {
    for (const largeur of [430, 320]) {
      await page.setViewportSize({ width: largeur, height: 800 });
      for (const h of ['#/', '#/coach', '#/entrainement', '#/espace/placement', '#/studio', '#/progression', '#/parametres']) {
        await page.goto(URL + h);
        await page.waitForTimeout(50);
        const d = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(d <= 0, `débordement de ${d}px sur ${h} à ${largeur}px`);
      }
    }
    await page.setViewportSize({ width: 430, height: 932 });
  });

  await etape('Manifeste PWA et icônes servis', async () => {
    const m = await (await page.request.get(URL + 'manifest.webmanifest')).json();
    assert.equal(m.display, 'standalone');
    assert.equal(m.start_url, '/vocal-coach/');
    for (const f of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) assert.equal((await page.request.get(URL + f)).status(), 200);
  });

  await etape('Hors ligne : l’application se recharge et garde les données', async () => {
    await page.goto(URL);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 }).catch(() => page.reload());
    await page.evaluate(() => navigator.serviceWorker.ready);
    await ctx.setOffline(true);
    await page.reload();
    await page.locator('h1', { hasText: 'Bonjour Camille' }).waitFor({ timeout: 5000 });
    await page.locator('nav.onglets a', { hasText: 'Exercices' }).click();
    await attendreH1(/entraîner/i);
    await ctx.setOffline(false);
  });

  await etape('Aucune erreur dans la console', async () => {
    assert.deepEqual(erreurs.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)), []);
  });

  await nav.close();
  serveur.kill();
  for (const [s, n] of resultats) console.log(s, n);
  const echecs = resultats.filter(([s]) => s !== 'OK ').length;
  console.log(`\n${resultats.length - echecs}/${resultats.length} étapes réussies (Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
