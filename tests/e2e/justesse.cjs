// Exercice de justesse dans Chromium avec un faux micro qui chante toujours La2 (220 Hz).
// NE VALIDE PAS Safari iOS. Usage : npm run build && node tests/e2e/justesse.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { ecrireWav } = require('./outils.cjs');

const URL = 'http://localhost:4174/vocal-coach/#/espace/justesse';
const captures = process.env.CAPTURES;
let echecs = 0, total = 0;
async function etape(nom, fn) {
  total++;
  try { await fn(); console.log('OK ', nom); } catch (e) { echecs++; console.log('ÉCHEC', nom, '—', e.message.split('\n').slice(0, 3).join(' ')); }
}

(async () => {
  const serveur = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4174', '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
  await new Promise((ok, ko) => {
    serveur.stdout.on('data', (d) => String(d).includes('4174') && ok());
    serveur.on('exit', () => ko(new Error('serveur arrêté')));
  });
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-justesse-'));
  const erreurs = [];
  const ouvrir = async (wav) => {
    const nav = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] });
    const ctx = await nav.newContext({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, locale: 'fr-FR', permissions: ['microphone'] });
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
    p.on('pageerror', (e) => erreurs.push(e.message));
    await p.goto(URL);
    return { nav, p };
  };
  const outils = (p) => ({
    bouton: (t) => p.getByRole('button', { name: t, exact: true }),
    voir: (t, texte) => p.locator(`[data-test=${t}]`, { hasText: texte }).waitFor(),
    photo: (n) => captures && p.screenshot({ path: path.join(captures, n + '.png') }),
  });

  const chant = async () => {
    const { nav, p } = await ouvrir(ecrireWav(dossier, 'la.wav', () => 220));
    const { bouton, voir, photo } = outils(p);
    await etape('Trouver ma note : La2 reconnu et conservé après rechargement', async () => {
      await bouton('Trouver ma note').click();
      await voir('message', 'Ta note de départ : La2');
      await p.reload();
      await voir('depart', 'autour de La2');
      await photo('justesse-depart');
    });
    await etape('Note 1 (La2) : écoute, chant, puis « Juste »', async () => {
      await bouton('Commencer').click();
      await voir('etape', 'Écoute');
      await voir('etape', 'À toi');
      await voir('verdict', 'Juste');
    });
    await etape('Note 2 (Sol2) : La2 chanté = trop aiguë de 200 cents, avec consigne', async () => {
      await bouton('Note suivante').click();
      await voir('verdict', 'Trop aiguë');
      await voir('cible', 'Sol2');
      await voir('constat', /(199|200|201) cents au-dessus/);
      await photo('justesse-resultat');
    });
    await etape('Recommencer la même note', async () => {
      await bouton('Recommencer').click();
      await voir('etape', 'Écoute');
      await voir('verdict', 'Trop aiguë');
      await voir('position', 'Note 2 sur 5');
    });
    await etape('Interruption simulée pendant le chant : pause, puis reprise sur la même note', async () => {
      await bouton('Note suivante').click();
      await voir('etape', 'À toi');
      await p.evaluate(() => window.piste.dispatchEvent(new Event('mute')));
      await voir('interrompu', 'pause');
      await bouton('Reprendre').click();
      await voir('verdict', 'Juste');
      await voir('position', 'Note 3 sur 5');
    });
    await etape('Note 4 (Si2) : trop grave ; note 5 passée', async () => {
      await bouton('Note suivante').click();
      await voir('verdict', 'Trop grave');
      await bouton('Note suivante').click();
      await voir('position', 'Note 5 sur 5');
      await bouton('Passer cette note').click();
      await voir('bilan', '2 justes sur 4 notes mesurées');
      await voir('bilan', '2 essais');
      await voir('suite', 'On reste sur ce niveau');
      await photo('justesse-bilan');
    });
    await etape('Historique et Progrès : la série réelle est enregistrée', async () => {
      await bouton('Terminer').click();
      await voir('historique', '2/4 justes');
      await p.locator('nav.onglets a', { hasText: 'Progrès' }).click();
      await voir('historique', '2/4 notes justes');
    });
    await nav.close();
  };

  const silence = async () => {
    const { nav, p } = await ouvrir(ecrireWav(dossier, 'silence.wav', () => 0));
    const { bouton, voir } = outils(p);
    await etape('Silence : aucune note de départ inventée', async () => {
      await bouton('Trouver ma note').click();
      await voir('message', 'pas trouvé de note');
      await voir('depart', 'D’abord, trouver ta note');
    });
    await etape('Arrêter pendant l’écoute : retour au départ', async () => {
      await bouton('Trouver ma note').click();
      await voir('confort', 'Je t’écoute');
      await bouton('Arrêter').click();
      await voir('depart', 'D’abord');
    });
    await nav.close();
  };

  // La piste micro est exposée aux tests pour simuler une coupure.
  const lancer = chromium.launch.bind(chromium);
  chromium.launch = async (o) => {
    const n = await lancer(o);
    const nc = n.newContext.bind(n);
    n.newContext = async (a) => {
      const c = await nc(a);
      await c.addInitScript(() => {
        const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async (x) => { const f = await g(x); window.piste = f.getAudioTracks()[0]; return f; };
      });
      return c;
    };
    return n;
  };

  await Promise.all([chant(), silence()]);
  await etape('Justesse : aucune erreur dans la console', async () => assert.deepEqual(erreurs, []));
  fs.rmSync(dossier, { recursive: true, force: true });
  serveur.removeAllListeners('exit');
  serveur.kill();
  console.log(`\n${total - echecs}/${total} étapes réussies (justesse, Chromium uniquement)`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
