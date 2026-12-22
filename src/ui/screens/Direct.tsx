import { useEffect, useRef, useState } from 'preact/hooks';
import { CaptureMicro, ErreurMicro, type CodeErreurMicro, type EtatCapture, type InfosCapture } from '../../audio/capture/micro';
import { evaluerTon, TONS_VERIFICATION, type ResultatTon } from '../../audio/capture/verification';
import { hzVersMidi, nomNote, noteLaPlusProche } from '../../audio/pitch/notes';
import { LissageMedian, stabilite } from '../../audio/pitch/stats';
import type { Trame } from '../../audio/pitch/types';
import { jouerTon } from '../../audio/synth/ton';
import { Icone } from '../icones';

const DUREE_TRACE_S = 8;
const TOLERANCE_CENTRE_CENTS = 20;
/** Durée minimale de tenue pour qu'une note compte dans l'étendue observée. */
const TENUE_MIN_TRAMES = 15;

const ERREURS: Record<CodeErreurMicro, { titre: string; aide: string }> = {
  refuse: {
    titre: 'Accès au micro refusé',
    aide: 'Ouvre Réglages de l’iPhone → Apps → Safari → Micro et choisis « Autoriser » ou « Demander ». Reviens ensuite ici et réessaie.',
  },
  absent: { titre: 'Aucun micro trouvé', aide: 'Vérifie qu’aucun accessoire audio défectueux n’est branché, puis réessaie.' },
  occupe: { titre: 'Micro indisponible', aide: 'Une autre application utilise peut-être le micro (appel, dictaphone). Ferme-la puis réessaie.' },
  'non-supporte': { titre: 'Navigateur non compatible', aide: 'L’analyse demande Safari à jour sur iPhone, ouvert en https.' },
  inconnu: { titre: 'Le micro n’a pas pu démarrer', aide: 'Réessaie. Si le problème continue, copie le rapport ci-dessous et transmets-le.' },
};

interface Affichage {
  voisee: boolean;
  nom: string;
  hz: number;
  cents: number;
  clarte: number;
  niveauDb: number;
  raison: string;
  tramesParSeconde: number;
  stabiliteCents: number | null;
  grave: number | null;
  aigu: number | null;
}

const VIDE: Affichage = { voisee: false, nom: '—', hz: 0, cents: 0, clarte: 0, niveauDb: -120, raison: '', tramesParSeconde: 0, stabiliteCents: null, grave: null, aigu: null };

const ouiNon = (v: boolean | null) => (v === null ? 'non indiqué par l’appareil' : v ? 'activé' : 'désactivé');
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

function dessiner(canvas: HTMLCanvasElement, points: { t: number; midi: number | null }[], maintenant: number): void {
  const dpr = window.devicePixelRatio || 1;
  const l = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(l * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(l * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, l, h);

  const visibles = points.filter((p) => p.midi !== null).map((p) => p.midi!);
  let bas = 50;
  let haut = 62;
  if (visibles.length) {
    bas = Math.floor(Math.min(...visibles)) - 2;
    haut = Math.ceil(Math.max(...visibles)) + 2;
    if (haut - bas < 10) {
      const centre = (haut + bas) / 2;
      bas = Math.floor(centre - 5);
      haut = bas + 10;
    }
  }
  const y = (m: number) => h - ((m - bas) / (haut - bas)) * h;
  const x = (t: number) => l - ((maintenant - t) / DUREE_TRACE_S) * l;

  g.font = '11px -apple-system, system-ui, sans-serif';
  g.textBaseline = 'middle';
  const pasGrille = haut - bas > 16 ? 2 : 1;
  for (let m = bas; m <= haut; m += pasGrille) {
    g.strokeStyle = m % 12 === 0 ? '#4a3f37' : '#2a231f';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(34, y(m));
    g.lineTo(l, y(m));
    g.stroke();
    g.fillStyle = '#8d8176';
    g.fillText(nomNote(m), 2, y(m));
  }

  g.strokeStyle = '#e9b872';
  g.lineWidth = 2.5;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  let enCours = false;
  g.beginPath();
  for (const p of points) {
    if (p.midi === null) {
      enCours = false;
      continue;
    }
    const px = Math.max(34, x(p.t));
    if (enCours) g.lineTo(px, y(p.midi));
    else g.moveTo(px, y(p.midi));
    enCours = true;
  }
  g.stroke();
}

export function Direct() {
  const [etat, setEtat] = useState<EtatCapture>('arret');
  const [raisonEtat, setRaisonEtat] = useState('');
  const [erreur, setErreur] = useState<CodeErreurMicro | null>(null);
  const [detailErreur, setDetailErreur] = useState('');
  const [infos, setInfos] = useState<InfosCapture | null>(null);
  const [a, setA] = useState<Affichage>(VIDE);
  const [verif, setVerif] = useState<ResultatTon[] | null>(null);
  const [verifEnCours, setVerifEnCours] = useState<number | null>(null);
  const [rapport, setRapport] = useState<{ texte: string; msg: string } | null>(null);

  const canvas = useRef<HTMLCanvasElement>(null);
  const capture = useRef<CaptureMicro | null>(null);
  const vif = useRef({
    derniere: null as Trame | null,
    lisse: null as number | null,
    recentes: [] as Trame[],
    points: [] as { t: number; midi: number | null }[],
    lissage: new LissageMedian(5),
    compteur: 0,
    tenue: 0,
    grave: null as number | null,
    aigu: null as number | null,
    collecte: null as Trame[] | null,
    /** Pendant la vérification, les sons joués par l'iPhone ne comptent pas dans l'étendue de la voix. */
    verification: false,
  });

  const recevoir = (trames: Trame[]) => {
    const v = vif.current;
    for (const t of trames) {
      v.compteur++;
      v.derniere = t;
      v.lisse = v.lissage.ajouter(t);
      v.recentes.push(t);
      v.collecte?.push(t);
      const midi = v.lisse === null ? null : hzVersMidi(v.lisse);
      v.points.push({ t: t.t, midi });
      // Étendue observée : seulement les notes réellement tenues, pas les détections fugitives.
      if (midi === null || v.verification) v.tenue = 0;
      else if (++v.tenue >= TENUE_MIN_TRAMES) {
        if (v.grave === null || midi < v.grave) v.grave = midi;
        if (v.aigu === null || midi > v.aigu) v.aigu = midi;
      }
    }
    const limite = (v.derniere?.t ?? 0) - DUREE_TRACE_S;
    while (v.points.length && v.points[0]!.t < limite) v.points.shift();
    while (v.recentes.length && v.recentes[0]!.t < (v.derniere?.t ?? 0) - 1.5) v.recentes.shift();
  };

  // Boucle d'affichage : courbe à chaque image, textes dix fois par seconde.
  useEffect(() => {
    if (etat !== 'actif') return;
    let image = 0;
    let dernierTexte = 0;
    let dernierCompte = performance.now();
    const boucle = (maintenant: number) => {
      const v = vif.current;
      if (canvas.current && v.derniere) dessiner(canvas.current, v.points, v.derniere.t);
      if (maintenant - dernierTexte > 100) {
        dernierTexte = maintenant;
        const t = v.derniere;
        let debit = -1;
        if (maintenant - dernierCompte >= 1000) {
          debit = Math.round((v.compteur * 1000) / (maintenant - dernierCompte));
          v.compteur = 0;
          dernierCompte = maintenant;
        }
        const st = stabilite(v.recentes, 25);
        setA((prec) => {
          const commun = { tramesParSeconde: debit >= 0 ? debit : prec.tramesParSeconde, grave: v.grave, aigu: v.aigu, stabiliteCents: st ? st.ecartTypeCents : null };
          if (!t) return { ...prec, ...commun };
          if (v.lisse === null) {
            const raison = t.rmsDb < -50 ? 'Son trop faible : rapproche-toi ou chante un peu plus fort.' : 'Son pas assez net pour reconnaître une note.';
            return { ...commun, voisee: false, nom: '—', hz: 0, cents: 0, clarte: t.clarity, niveauDb: t.rmsDb, raison };
          }
          const n = noteLaPlusProche(v.lisse);
          return { ...commun, voisee: true, nom: n.nom, hz: v.lisse, cents: n.cents, clarte: t.clarity, niveauDb: t.rmsDb, raison: '' };
        });
      }
      image = requestAnimationFrame(boucle);
    };
    image = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(image);
  }, [etat]);

  useEffect(() => () => void capture.current?.arreter(), []);

  const gererErreur = (e: unknown) => {
    const err = e instanceof ErreurMicro ? e : new ErreurMicro('inconnu', (e as Error)?.message);
    setErreur(err.code);
    setDetailErreur(err.code === 'inconnu' ? err.message : '');
  };

  const demarrer = async () => {
    setErreur(null);
    setVerif(null);
    setRapport(null);
    const v = vif.current;
    Object.assign(v, { derniere: null, lisse: null, recentes: [], points: [], compteur: 0, tenue: 0, grave: null, aigu: null, collecte: null });
    v.lissage.vider();
    setA(VIDE);
    capture.current ??= new CaptureMicro({
      trames: recevoir,
      etat: (e, raison) => {
        setEtat(e);
        setRaisonEtat(raison ?? '');
      },
    });
    try {
      setInfos(await capture.current.demarrer());
    } catch (e) {
      gererErreur(e);
    }
  };

  const reprendre = async () => {
    // Une nouvelle capture repart au temps zéro : on vide la courbe, on garde l'étendue observée.
    const v = vif.current;
    Object.assign(v, { derniere: null, lisse: null, recentes: [], points: [], compteur: 0, tenue: 0 });
    v.lissage.vider();
    setErreur(null);
    try {
      const nouvelles = await capture.current?.reprendre();
      if (nouvelles) setInfos(nouvelles);
    } catch (e) {
      gererErreur(e);
    }
  };

  const arreter = () => void capture.current?.arreter();

  const verifier = async () => {
    const ctx = capture.current?.contexte;
    if (!ctx) return;
    const resultats: ResultatTon[] = [];
    setVerif(null);
    vif.current.verification = true;
    for (const hz of TONS_VERIFICATION) {
      setVerifEnCours(hz);
      const fin = jouerTon(ctx, hz, 1.6);
      await pause(400); // on ignore l'attaque du son
      vif.current.collecte = [];
      await pause(1000);
      const recues = vif.current.collecte ?? [];
      vif.current.collecte = null;
      await Promise.race([fin, pause(1500)]); // la fin du son n'arrive jamais si l'audio est coupé
      if (capture.current?.contexte !== ctx || ctx.state !== 'running') {
        // Interruption en cours de route : aucun résultat plutôt qu'un résultat faux.
        vif.current.verification = false;
        setVerifEnCours(null);
        return;
      }
      resultats.push(evaluerTon(recues, hz));
      await pause(250);
    }
    vif.current.verification = false;
    setVerifEnCours(null);
    setVerif(resultats);
  };

  const texteRapport = (): string => {
    const lignes = [
      `Vocal Coach ${__APP_VERSION__} — rapport d’analyse en direct`,
      `Appareil : ${navigator.userAgent}`,
      `Installée sur l’écran d’accueil : ${window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true ? 'oui' : 'non'}`,
      `État : ${etat}${raisonEtat ? ` (${raisonEtat})` : ''}${erreur ? ` — erreur : ${erreur} ${detailErreur}` : ''}`,
    ];
    if (infos) {
      lignes.push(
        `Micro : ${infos.micro}`,
        `Fréquence d’échantillonnage : ${infos.sampleRate} Hz`,
        `Annulation d’écho : ${ouiNon(infos.annulationEcho)} · Réduction de bruit : ${ouiNon(infos.reductionBruit)} · Gain automatique : ${ouiNon(infos.gainAuto)}`,
        `Mesures par seconde : ${a.tramesParSeconde}`,
        `Niveau actuel : ${a.niveauDb.toFixed(0)} dB · Clarté : ${(a.clarte * 100).toFixed(0)} %`,
        `Étendue observée : ${a.grave === null ? 'aucune note tenue' : `${nomNote(a.grave)} → ${nomNote(a.aigu!)}`}`,
      );
    }
    if (verif) {
      lignes.push('Vérification par sons de référence :');
      for (const r of verif) {
        lignes.push(
          r.verdict === 'non-capte'
            ? `  ${r.cibleHz} Hz : non capté (${Math.round(r.partVoisee * 100)} % de trames avec note, niveau ${r.niveauMedianDb?.toFixed(0) ?? '?'} dB, ${r.trames} trames)`
            : `  ${r.cibleHz} Hz : mesuré ${r.mesureHz!.toFixed(1)} Hz, écart ${r.ecartCents!.toFixed(1)} cents, ${Math.round(r.partVoisee * 100)} % de trames avec note, niveau ${r.niveauMedianDb!.toFixed(0)} dB`,
        );
      }
    } else lignes.push('Vérification par sons de référence : non faite.');
    return lignes.join('\n');
  };

  const copierRapport = async () => {
    const texte = texteRapport();
    try {
      await navigator.clipboard.writeText(texte);
      setRapport({ texte, msg: 'Rapport copié. Colle-le dans ta conversation avec Claude.' });
    } catch {
      setRapport({ texte, msg: 'Copie automatique impossible : sélectionne le texte ci-dessous et copie-le.' });
    }
  };

  const actif = etat === 'actif';
  const position = Math.max(-50, Math.min(50, a.cents));
  const tendance = !a.voisee ? '' : Math.abs(a.cents) <= TOLERANCE_CENTRE_CENTS ? 'juste' : a.cents < 0 ? 'grave' : 'aigu';
  const libelleTendance = { '': '', juste: 'Centrée sur la note', grave: 'Un peu en dessous de la note', aigu: 'Un peu au-dessus de la note' }[tendance];

  return (
    <>
      <a class="retour" href="#/entrainement"><Icone.retour /> Exercices</a>
      <section>
        <h1>Analyse en direct</h1>
        <p class="intro">Chante ou tiens une note : l’application affiche la note qu’elle entend, en temps réel.</p>
      </section>

      {erreur && (
        <section class="carte" data-test="erreur-micro" role="alert">
          <h2>{ERREURS[erreur].titre}</h2>
          <p>{ERREURS[erreur].aide}</p>
          {detailErreur && <p class="discret">Détail technique : {detailErreur}</p>}
        </section>
      )}

      {etat === 'arret' && (
        <section class="carte">
          <p>Installe-toi dans une pièce calme, le téléphone à 30 cm environ. L’iPhone va te demander l’autorisation d’utiliser le micro. Le son n’est ni enregistré ni envoyé : il est seulement analysé sur l’appareil.</p>
          <div class="rangee">
            <button class="bouton principal" onClick={demarrer} data-test="demarrer">{erreur ? 'Réessayer' : 'Activer le micro'}</button>
          </div>
        </section>
      )}

      {etat === 'demarrage' && <section class="carte"><p role="status">Démarrage du micro…</p></section>}

      {etat === 'interrompu' && (
        <section class="carte" data-test="interrompu" role="alert">
          <h2>Analyse en pause</h2>
          <p>{raisonEtat || 'L’audio a été interrompu.'}</p>
          <div class="rangee">
            <button class="bouton principal" onClick={reprendre}>Reprendre</button>
            <button class="bouton" onClick={arreter}>Arrêter</button>
          </div>
        </section>
      )}

      {actif && (
        <>
          <section class={`carte lecture ${tendance}`} data-test="lecture" aria-live="off">
            <div class="note-ligne">
              <span class="note" data-test="note">{a.nom}</span>
              <span class="hz" data-test="hz">{a.voisee ? `${a.hz.toFixed(1)} Hz` : ''}</span>
            </div>
            <div class="jauge" aria-hidden="true">
              <span class="zone" />
              <span class="repere" />
              {a.voisee && <span class="curseur" style={`left:${50 + position}%`} />}
            </div>
            <p data-test="tendance">
              {a.voisee ? `${libelleTendance} (${a.cents >= 0 ? '+' : ''}${a.cents.toFixed(0)} cents)` : a.raison || 'En attente de ta voix…'}
            </p>
            <div class="mesures">
              <div>
                <span class="discret">Confiance</span>
                <div class="barre"><span style={`width:${Math.round(a.clarte * 100)}%`} /></div>
                <span class="discret" data-test="confiance">{Math.round(a.clarte * 100)} %</span>
              </div>
              <div>
                <span class="discret">Niveau du micro</span>
                <div class="barre"><span style={`width:${Math.round(Math.max(0, Math.min(1, (a.niveauDb + 70) / 70)) * 100)}%`} /></div>
                <span class="discret">{a.niveauDb.toFixed(0)} dB</span>
              </div>
            </div>
          </section>

          <section class="carte">
            <h3>Hauteur sur les {DUREE_TRACE_S} dernières secondes</h3>
            <canvas ref={canvas} class="trace" />
            <p data-test="stabilite">
              {a.stabiliteCents === null
                ? 'Stabilité : tiens une note au moins une demi-seconde pour la mesurer.'
                : `Variation de hauteur sur la dernière seconde et demie : ±${a.stabiliteCents.toFixed(0)} cents${a.stabiliteCents <= 15 ? ' (tenue stable)' : a.stabiliteCents <= 40 ? ' (légères variations)' : ' (hauteur changeante)'}.`}
            </p>
            <p data-test="etendue">
              {a.grave === null
                ? 'Étendue observée : aucune note tenue pour l’instant.'
                : `Étendue observée depuis le démarrage : ${nomNote(a.grave)} → ${nomNote(a.aigu!)}.`}
            </p>
            <div class="rangee">
              <button class="bouton" onClick={arreter} data-test="arreter">Arrêter</button>
            </div>
          </section>

          <section class="carte" data-test="verification">
            <h2>Vérification automatique</h2>
            <p>L’iPhone joue trois sons et vérifie qu’il les reconnaît. Monte le volume, reste silencieuse pendant 6 secondes. Sans écouteurs.</p>
            <div class="rangee">
              <button class="bouton" onClick={verifier} disabled={verifEnCours !== null}>
                {verifEnCours !== null ? `Écoute du son ${verifEnCours} Hz…` : 'Lancer la vérification'}
              </button>
            </div>
            {verif && (
              <ul>
                {verif.map((r) => (
                  <li key={r.cibleHz} class={r.verdict === 'ok' ? 'ok' : 'ko'}>
                    {r.cibleHz} Hz :{' '}
                    {r.verdict === 'non-capte'
                      ? 'son non capté par le micro'
                      : `mesuré ${r.mesureHz!.toFixed(1)} Hz, écart ${r.ecartCents!.toFixed(1)} cents${r.verdict === 'ok' ? ' — correct' : ' — écart trop grand'}`}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {(infos || erreur) && (
        <section class="carte" data-test="diagnostic">
          <h2>Informations techniques</h2>
          {infos && (
            <ul>
              <li>Micro : {infos.micro}</li>
              <li>Fréquence d’échantillonnage : {infos.sampleRate} Hz</li>
              <li>Annulation d’écho : {ouiNon(infos.annulationEcho)}</li>
              <li>Réduction de bruit : {ouiNon(infos.reductionBruit)}</li>
              <li>Gain automatique : {ouiNon(infos.gainAuto)}</li>
              {actif && <li data-test="debit">Mesures par seconde : {a.tramesParSeconde}</li>}
            </ul>
          )}
          <div class="rangee">
            <button class="bouton" onClick={copierRapport}>Copier le rapport</button>
          </div>
          {rapport && (
            <>
              <p class="message" role="status">{rapport.msg}</p>
              <pre class="rapport" data-test="rapport">{rapport.texte}</pre>
            </>
          )}
        </section>
      )}
    </>
  );
}
