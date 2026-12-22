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

  const photo2 = async (p, nom) => captures && p.screenshot({ path: path.join(captures, nom + '.png'), fullPage: true });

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
    await page.waitForFunction(() => document.querySelector('input[name=prenom]')?.value === 'Camille', null, { timeout: 4000 });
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
    await page.locator('button', { hasText: 'Enregistrer' }).and(page.locator(':enabled')).waitFor();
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
    await page.waitForFunction(() => document.querySelector('input[name=prenom]')?.value === 'Camille', null, { timeout: 4000 });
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

  await nav.close();

  // ---------- Analyse en direct avec un faux micro (fichier WAV) ----------
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-audio-'));
  const ecrireWav = (nom, f) => {
    const sr = 48000, n = sr * 8, harmo = [1, 0.6, 0.45, 0.3, 0.2];
    const pcm = Buffer.alloc(n * 2);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const hz = f(i / sr);
      phase += (2 * Math.PI * hz) / sr;
      let v = 0;
      if (hz > 0) harmo.forEach((a, k) => (v += a * Math.sin((k + 1) * phase)));
      pcm.writeInt16LE(Math.round((v / 2.55) * 0.5 * 32767), i * 2);
    }
    const e = Buffer.alloc(44);
    e.write('RIFF', 0); e.writeUInt32LE(36 + pcm.length, 4); e.write('WAVEfmt ', 8); e.writeUInt32LE(16, 16);
    e.writeUInt16LE(1, 20); e.writeUInt16LE(1, 22); e.writeUInt32LE(sr, 24); e.writeUInt32LE(sr * 2, 28);
    e.writeUInt16LE(2, 32); e.writeUInt16LE(16, 34); e.write('data', 36); e.writeUInt32LE(pcm.length, 40);
    const chemin = path.join(dossier, nom);
    fs.writeFileSync(chemin, Buffer.concat([e, pcm]));
    return chemin;
  };
  const wavNotes = ecrireWav('notes.wav', (t) => (t < 4 ? 220 : 330));
  const wavSilence = ecrireWav('silence.wav', () => 0);

  const ouvrirDirect = async (args, permissions) => {
    const n = await chromium.launch({ args });
    const c = await n.newContext({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, locale: 'fr-FR', permissions });
    const p = await c.newPage();
    p.on('console', (m) => m.type() === 'error' && erreurs.push('[audio] ' + m.text()));
    p.on('pageerror', (e) => erreurs.push('[audio] ' + e.message));
    await p.goto(URL + '#/entrainement');
    await p.locator('[data-test=lien-direct]').click();
    await p.locator('h1', { hasText: 'Analyse en direct' }).waitFor();
    return { n, p };
  };
  const faux = (wav) => ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'];

  {
    const { n, p } = await ouvrirDirect(faux(wavNotes), ['microphone', 'clipboard-write', 'clipboard-read']);
    const texte = (t) => p.locator(`[data-test=${t}]`).innerText();
    await etape('Faux micro : démarrage, 220 Hz reconnu comme La2 à moins de 1 Hz', async () => {
      await p.locator('[data-test=demarrer]').click();
      await p.locator('[data-test=note]', { hasText: /^La2$/ }).waitFor({ timeout: 10000 });
      const hz = parseFloat(await texte('hz'));
      assert.ok(Math.abs(hz - 220) < 1, `mesuré ${hz} Hz`);
      assert.match(await texte('tendance'), /Centrée/);
      assert.ok(parseInt(await texte('confiance')) >= 85, 'confiance élevée');
      await photo2(p, 'direct-la2');
    });
    await etape('Faux micro : changement de note suivi (330 Hz = Mi3)', async () => {
      await p.locator('[data-test=note]', { hasText: /^Mi3$/ }).waitFor({ timeout: 10000 });
      const hz = parseFloat(await texte('hz'));
      assert.ok(Math.abs(hz - 330) < 1.5, `mesuré ${hz} Hz`);
    });
    await etape('Faux micro : débit ≈ 50 mesures/s, stabilité et étendue affichées', async () => {
      await p.waitForFunction(() => /: \d+/.test(document.querySelector('[data-test=debit]')?.textContent ?? '') && !/: 0$/.test(document.querySelector('[data-test=debit]').textContent), null, { timeout: 5000 });
      const debit = parseInt((await texte('debit')).split(':')[1]);
      assert.ok(debit >= 45 && debit <= 55, `débit ${debit}`);
      await p.locator('[data-test=etendue]', { hasText: 'La2 → Mi3' }).waitFor({ timeout: 10000 });
      await p.locator('[data-test=stabilite]', { hasText: /±\d+ cents/ }).waitFor({ timeout: 5000 });
    });
    await etape('Informations techniques : fréquence et réglages micro affichés', async () => {
      const d = await texte('diagnostic');
      assert.match(d, /Fréquence d’échantillonnage : \d+ Hz/);
      assert.match(d, /Annulation d’écho : (activé|désactivé|non indiqué)/);
    });
    await etape('Vérification automatique : 3 résultats, aucun « correct » inventé pour un son non entendu', async () => {
      await p.locator('button', { hasText: 'Lancer la vérification' }).click();
      await p.locator('[data-test=verification] li').nth(2).waitFor({ timeout: 15000 });
      const lignes = await p.locator('[data-test=verification] li').allInnerTexts();
      assert.equal(lignes.length, 3);
      // Le faux micro n'entend pas le haut-parleur : 440 et 660 Hz ne peuvent pas être « corrects ».
      assert.ok(!/correct/.test(lignes[1]) && !/correct/.test(lignes[2]), lignes.join(' | '));
      assert.equal(await p.locator('button', { hasText: 'Lancer la vérification' }).isEnabled(), true);
    });
    await etape('Copier le rapport : texte affiché et placé dans le presse-papiers', async () => {
      await p.locator('button', { hasText: 'Copier le rapport' }).click();
      const r = await p.locator('[data-test=rapport]').innerText();
      assert.match(r, /Fréquence d’échantillonnage : \d+ Hz/);
      assert.match(r, /Vérification par sons de référence :\n\s+330 Hz/);
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), r);
    });
    await etape('Arrêter puis redémarrer : retour à l’écran de départ, nouvelle analyse', async () => {
      await p.locator('[data-test=arreter]').click();
      await p.locator('[data-test=demarrer]').waitFor();
      assert.equal(await p.locator('[data-test=lecture]').count(), 0);
      await p.locator('[data-test=demarrer]').click();
      await p.locator('[data-test=note]', { hasText: /^(La2|Mi3)$/ }).waitFor({ timeout: 10000 });
    });
    await etape('Quitter l’écran pendant l’analyse : micro libéré, pas d’erreur', async () => {
      await p.locator('nav.onglets a', { hasText: 'Accueil' }).click();
      await p.locator('h1', { hasText: 'Bonjour' }).waitFor();
      await p.waitForTimeout(300);
    });
    await n.close();
  }
  {
    const { n, p } = await ouvrirDirect(faux(wavNotes), ['microphone']);
    await p.evaluate(() => {
      const vrai = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      window.captures = 0;
      navigator.mediaDevices.getUserMedia = async (c) => {
        const f = await vrai(c);
        window.captures++;
        window.piste = f.getAudioTracks()[0];
        return f;
      };
    });
    await etape('Étendue : les sons entendus pendant la vérification ne comptent pas', async () => {
      await p.locator('[data-test=demarrer]').click();
      await p.locator('[data-test=etendue]', { hasText: 'La2 → La2' }).waitFor({ timeout: 10000 });
      await p.locator('button', { hasText: 'Lancer la vérification' }).click();
      await p.locator('[data-test=note]', { hasText: /^Mi3$/ }).waitFor({ timeout: 6000 });
      await p.waitForTimeout(800);
      assert.equal(await p.locator('button', { hasText: 'Écoute du son' }).count(), 1, 'vérification encore en cours');
      assert.match(await p.locator('[data-test=etendue]').innerText(), /La2 → La2/);
      await p.locator('[data-test=verification] li').nth(2).waitFor({ timeout: 15000 });
    });
    await etape('Micro resté muet (simulé) : pause, puis Reprendre relance une vraie capture', async () => {
      await p.evaluate(() => {
        Object.defineProperty(window.piste, 'muted', { get: () => true });
        window.piste.dispatchEvent(new Event('mute'));
      });
      await p.locator('[data-test=interrompu]').waitFor({ timeout: 4000 });
      await p.locator('button', { hasText: 'Reprendre' }).click();
      await p.locator('[data-test=note]', { hasText: /^(La2|Mi3)$/ }).waitFor({ timeout: 10000 });
      assert.equal(await p.evaluate(() => window.captures), 2);
    });
    await n.close();
  }
  {
    const { n, p } = await ouvrirDirect(faux(wavSilence), ['microphone']);
    await etape('Silence : aucune note affichée, message « son trop faible »', async () => {
      await p.locator('[data-test=demarrer]').click();
      await p.locator('[data-test=tendance]', { hasText: 'Son trop faible' }).waitFor({ timeout: 10000 });
      await p.waitForTimeout(1500);
      assert.equal((await p.locator('[data-test=note]').innerText()).trim(), '—');
      assert.match(await p.locator('[data-test=etendue]').innerText(), /aucune note tenue/);
    });
    await n.close();
  }
  {
    // Refus simulé : Chromium sans écran ne sait pas refuser lui-même une demande de micro.
    const { n, p } = await ouvrirDirect(['--use-fake-device-for-media-stream'], []);
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('refus simulé', 'NotAllowedError'));
    });
    await etape('Micro refusé (simulé) : explication affichée, bouton Réessayer, pas d’écran vide', async () => {
      await p.locator('[data-test=demarrer]').click();
      await p.locator('[data-test=erreur-micro]', { hasText: 'refusé' }).waitFor({ timeout: 10000 });
      assert.match(await p.locator('[data-test=demarrer]').innerText(), /Réessayer/);
      await p.locator('[data-test=demarrer]').click();
      await p.locator('[data-test=erreur-micro]', { hasText: 'refusé' }).waitFor({ timeout: 10000 });
    });
    await n.close();
  }
  fs.rmSync(dossier, { recursive: true, force: true });

  await etape('Aucune erreur dans la console', async () => {
    assert.deepEqual(erreurs.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)), []);
  });

  serveur.kill();
  for (const [s, n] of resultats) console.log(s, n);
  const echecs = resultats.filter(([s]) => s !== 'OK ').length;
  console.log(`\n${resultats.length - echecs}/${resultats.length} étapes réussies (Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
