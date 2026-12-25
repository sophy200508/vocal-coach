// Contrôle final : chaque écran, chaque bouton, accessibilité, hors ligne, mise à jour, gros historique, crescendo.
// Chromium uniquement. NE VALIDE PAS Safari iOS.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');

const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const ROUTES = ['/', '/coach', '/entrainement', '/studio', '/progression', '/parametres', '/direct', ...['miroir', 'echauffement', 'oreille', 'justesse', 'respiration', 'placement', 'etendue', 'styles', 'vocalises', 'chanter', 'chanter/ode', 'chansons', 'chansons/nouvelle', 'chansons/c1', 'enregistrements'].map((x) => '/espace/' + x)];
let echecs = 0, total = 0;
const erreurs = [];
async function etape(nom, fn) {
  total++;
  try { await fn(); console.log('OK ', nom); } catch (e) { echecs++; console.log('ÉCHEC', nom, '—', e.message.split('\n').slice(0, 12).join(' ')); }
}
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-fin-'));

async function serveur(port, dossier) {
  const s = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--bypass-lock', '--outDir', dossier], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    s.stdout.on('data', (x) => String(x).includes(String(port)) && ok());
    s.on('exit', () => ko(new Error('serveur arrêté')));
  });
  return { url: `http://localhost:${port}/vocal-coach/`, fermer: () => { s.removeAllListeners('exit'); s.kill(); } };
}

function donnees(n) {
  const seances = Array.from({ length: n }, (_, i) => {
    const date = new Date(Date.now() - (n - i) * 3600000 * 6).toISOString();
    return i % 2
      ? { id: 's' + i, date, espace: 'respiration', exercice: 'SSS', dureeS: 7, mesures: { expirationS: 7, variationDb: 2, penteDb: -1, objectifS: 6 } }
      : { id: 's' + i, date, espace: 'justesse', exercice: 'Niveau 1', dureeS: 60, mesures: { niveau: 1, notesTotal: 5, notesMesurees: 5, notesJustes: 5, ecartMedianCents: 12, stabiliteMedianeCents: 9, detail: '57:juste:3 55:juste:-8 57:juste:5 59:grave:-60 57:juste:2' } };
  });
  const f = path.join(d, `d${n}.json`);
  fs.writeFileSync(f, JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, exporteLe: '', reglages: { prenom: 'Test', creeLe: '2026-12-01', justesse: { base: 57, niveau: 1 }, etendue: { graveObs: 48, aiguObs: 66, graveConf: 50, aiguConf: 64 } }, seances, chansons: [{ id: 'c1', creeLe: '2026-12-01', titre: 'Essai', paroles: 'la la', notes: 'lent' }] }));
  return f;
}

(async () => {
  const S = await serveur(4180, 'dist');
  const nav = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const contexte = async (init) => {
    const ctx = await nav.newContext({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, locale: 'fr-FR', permissions: ['microphone', 'camera'], reducedMotion: 'reduce' });
    await ctx.addInitScript(() => {
      window.voix = 0;
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], speak: () => window.voix++, cancel: () => undefined } });
    });
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
    p.on('pageerror', (e) => erreurs.push(e.message));
    return { ctx, p };
  };
  const remplir = async (p, f, url = S.url) => {
    await p.goto(url + '#/parametres');
    await p.setInputFiles('input[type=file]', f);
    await p.getByRole('button', { name: 'Remplacer mes données' }).click();
    await p.locator('text=Sauvegarde restaurée').waitFor();
  };
  const aller = async (p, r) => {
    await p.goto('about:blank');
    await p.goto(S.url + '#' + r);
    await p.locator('main h1, main h2').first().waitFor();
    await p.waitForTimeout(120);
  };

  const accessibilite = async () => {
    const { ctx, p } = await contexte();
    await remplir(p, donnees(20));
    await etape(`Accessibilité et zones tactiles sur ${ROUTES.length} écrans`, async () => {
      const soucis = [];
      for (const r of ROUTES) {
        await aller(p, r);
        await p.evaluate(AXE);
        const v = await p.evaluate(async () => {
          const x = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] });
          const petits = [...document.querySelectorAll('button, nav a, a.bouton, a.carte, input:not([hidden]), select')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height < 44; }).map((e) => `petit: ${e.outerHTML.slice(0, 60)}`);
          return [...x.violations.map((q) => `${q.id}: ${q.nodes.slice(0, 2).map((m) => m.target + ' ' + (m.any[0]?.message ?? '')).join(' | ')}`), ...petits];
        });
        soucis.push(...v.map((x) => `\n${r} ${x}`));
      }
      assert.deepEqual(soucis, [], soucis.join(''));
    });
    await ctx.close();
  };

  /** Chaque bouton actif, sur un écran remis à neuf, doit produire un effet observable. */
  const boutons = async (routes) => {
    const { ctx, p } = await contexte();
    const f = donnees(20);
    await remplir(p, f);
    for (const r of routes) {
      await etape(`Chaque bouton agit : ${r}`, async () => {
        await aller(p, r);
        const n = await p.locator('main button').count();
        const inertes = [];
        for (let i = 0; i < n; i++) {
          await aller(p, r);
          const b = p.locator('main button').nth(i);
          // Masqué ou inactif dans l'état initial : testé dans la suite de son écran.
          if (!(await b.isVisible()) || (await b.isDisabled())) continue;
          const nom = (await b.textContent()).trim();
          await p.evaluate(() => {
            window.effets = 0;
            new MutationObserver((l) => (window.effets += l.length)).observe(document.querySelector('main'), { subtree: true, childList: true, attributes: true, characterData: true });
            window.voix = 0;
          });
          let externe = false;
          const vu = () => (externe = true);
          p.once('filechooser', vu);
          p.once('download', vu);
          await b.click();
          for (let k = 0; k < 20 && !externe && !(await p.evaluate(() => window.effets + window.voix)); k++) await p.waitForTimeout(100);
          if (!externe && !(await p.evaluate(() => window.effets + window.voix))) inertes.push(nom);
          p.removeListener('filechooser', vu);
          p.removeListener('download', vu);
        }
        assert.deepEqual(inertes, []);
      });
    }
    await ctx.close();
  };

  const horsLigne = async () => {
    const { ctx, p } = await contexte();
    await etape('Hors ligne : tous les écrans s’ouvrent, avec les données', async () => {
      await remplir(p, donnees(20));
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload();
      await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await ctx.setOffline(true);
      for (const r of ROUTES) await aller(p, r);
      await aller(p, '/');
      await p.locator('h1', { hasText: 'Bonjour Test' }).waitFor();
    });
    await ctx.close();
  };

  const miseAJour = async () => {
    const copie = path.join(d, 'site');
    fs.cpSync('dist', copie, { recursive: true });
    const U = await serveur(4181, copie);
    const { ctx, p } = await contexte();
    await etape('Mise à jour : bandeau proposé, nouvelle version chargée, données gardées', async () => {
      await remplir(p, donnees(20), U.url);
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload();
      await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
      // Nouvelle version : page modifiée et liste de fichiers du service worker changée en conséquence.
      const index = path.join(copie, 'index.html');
      fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace('<title>Vocal Coach', '<title>Vocal Coach NOUVEAU'));
      const sw = path.join(copie, 'sw.js');
      const avant = fs.readFileSync(sw, 'utf8');
      const apres = avant.replace(/(url:\s*"index\.html",\s*revision:\s*")[^"]+|(revision:\s*")[^"]+(",\s*url:\s*"index\.html")/, (m, a, b, c) => (a ? a + 'nouvelle' : b + 'nouvelle' + c));
      assert.notEqual(apres, avant);
      fs.writeFileSync(sw, apres);
      await p.reload();
      assert.equal(await p.title(), 'Vocal Coach');
      await p.getByRole('button', { name: 'Mettre à jour' }).click();
      await p.waitForFunction(() => document.title === 'Vocal Coach NOUVEAU');
      await p.goto(U.url + '#/');
      await p.locator('h1', { hasText: 'Bonjour Test' }).waitFor();
    });
    await ctx.close();
    U.fermer();
  };

  const volume = async () => {
    const { ctx, p } = await contexte();
    await etape('2 000 séances : Progrès et Coach s’affichent en moins de 1,5 s', async () => {
      await remplir(p, donnees(2000));
      for (const [r, t] of [['/progression', 'historique'], ['/coach', 'plan']]) {
        await p.goto(S.url + '#/studio');
        await p.locator('h1', { hasText: 'Chansons' }).waitFor();
        const t0 = Date.now();
        await p.evaluate((x) => (location.hash = x), r);
        await p.locator(`[data-test=${t}]`).waitFor();
        const ms = Date.now() - t0;
        console.log(`    ${r} : ${ms} ms`);
        assert.ok(ms < 1500, `${r} : ${ms} ms`);
      }
    });
    await ctx.close();
  };

  const crescendo = async () => {
    // Micro remplacé par une note dont le test pilote le volume.
    const { ctx, p } = await contexte(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const c = new AudioContext();
        const o = new OscillatorNode(c, { frequency: 220 });
        const g = (window.volume = new GainNode(c, { gain: 0 }));
        const s = c.createMediaStreamDestination();
        o.connect(g).connect(s);
        o.start();
        return s.stream;
      };
      window.monter = (a, b) => {
        const t = window.volume.context.currentTime;
        window.volume.gain.setValueAtTime(a, t);
        window.volume.gain.exponentialRampToValueAtTime(b, t + 5);
      };
    });
    await remplir(p, donnees(20));
    const essai = async (a, b, bouton, attendu) => {
      await p.getByRole('button', { name: bouton }).click();
      await p.locator('[data-test=exercice]', { hasText: 'À toi' }).waitFor();
      await p.evaluate(([x, y]) => window.monter(x, y), [a, b]);
      await p.locator('[data-test=resultat]', { hasText: attendu }).waitFor();
    };
    await etape('Crescendo : maîtrisé, puis volume constant, puis gêne signalée', async () => {
      await p.goto(S.url + '#/espace/placement');
      await essai(0.05, 0.2, 'Commencer le crescendo', 'Crescendo maîtrisé');
      await essai(0.1, 0.101, 'Recommencer', 'Le volume change peu');
      await p.getByRole('button', { name: 'Ça tire ou ça gêne' }).click();
      await p.locator('text=Repose ta voix').waitFor();
      await p.goto(S.url + '#/progression');
      await p.locator('[data-test=objectifs]', { hasText: 'Repos vocal' }).waitFor();
      await p.locator('[data-test=historique]', { hasText: /gêne signalée.*à retravailler.*maîtrisé/s }).waitFor();
    });
    await ctx.close();
  };

  const parts = [[], [], []];
  ROUTES.forEach((r, i) => parts[i % 3].push(r));
  await Promise.all([accessibilite(), horsLigne(), miseAJour()]);
  await volume();
  await crescendo();
  await Promise.all(parts.map(boutons));
  await etape('Contrôle final : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  await nav.close();
  S.fermer();
  fs.rmSync(d, { recursive: true, force: true });
  console.log(`\n${total - echecs}/${total} étapes réussies (contrôle final, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
