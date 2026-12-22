import { useEffect, useRef, useState } from 'preact/hooks';
import { CaptureMicro, ErreurMicro, type CodeErreurMicro } from '../../audio/capture/micro';
import { ecartCents, hzVersMidi, midiVersHz, nomNote } from '../../audio/pitch/notes';
import { LissageMedian, mediane } from '../../audio/pitch/stats';
import { EcouteNote, evaluerNote, noteTenue, type ResultatNote } from '../../audio/pitch/tenue';
import type { Trame } from '../../audio/pitch/types';
import { jouerModele } from '../../audio/synth/ton';
import { BASE_MAX, BASE_MIN, borneNiveau, conseiller, estJugee, NIVEAUX, niveauSuivant, notesSerie, type NoteJouee } from '../../coach/justesse';
import { parler, taire } from '../../coach/voix';
import { ajouterSeance, ecrireReglages, lireReglages, listerSeances } from '../../data/db';
import type { Seance } from '../../data/models';
import { ERREURS_MICRO } from '../erreursMicro';
import { Icone } from '../icones';

type Phase = 'accueil' | 'demarrage' | 'confort' | 'modele' | 'chante' | 'resultat' | 'bilan' | 'pause';

const DUREE_MODELE_S = 1.5;
/** Silence après le modèle, pour que le micro ne capte pas la fin du son. */
const SILENCE_MS = 400;
const ECHELLE_CENTS = 200;

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const identifiant = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const formatDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const LIBELLES: Record<NoteJouee['verdict'], string> = {
  juste: 'juste', grave: 'trop grave', aigu: 'trop aiguë', octave: 'autre octave', insuffisant: 'non mesurée', passee: 'passée',
};

export function Justesse() {
  const [phase, setPhase] = useState<Phase>('accueil');
  const [base, setBase] = useState<number | null>(null);
  const [niveau, setNiveau] = useState(1);
  const [serie, setSerie] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [notes, setNotes] = useState<NoteJouee[]>([]);
  const [resultat, setResultat] = useState<ResultatNote | null>(null);
  const [direct, setDirect] = useState<number | null>(null);
  const [progres, setProgres] = useState(0);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState<{ code: CodeErreurMicro; detail: string } | null>(null);
  const [raisonPause, setRaisonPause] = useState('');
  const [niveauFait, setNiveauFait] = useState(1);
  const [historique, setHistorique] = useState<Seance[]>([]);

  const capture = useRef<CaptureMicro | null>(null);
  const jeton = useRef(0); // invalide les étapes en attente quand on annule ou recommence
  const debutSerie = useRef(0);
  const lissage = useRef(new LissageMedian(5));
  const ecoute = useRef<{ note: EcouteNote; cibleHz: number | null; fin: (t: Trame[]) => void } | null>(null);
  const phaseVive = useRef<Phase>('accueil');
  phaseVive.current = phase;
  const reprise = useRef<() => void>(() => undefined);

  const chargerHistorique = async () => {
    const s = await listerSeances();
    setHistorique(s.filter((x) => x.espace === 'justesse').reverse().slice(0, 5));
  };

  useEffect(() => {
    void lireReglages().then((r) => {
      if (r.justesse) {
        setBase(r.justesse.base);
        setNiveau(borneNiveau(r.justesse.niveau));
      }
    });
    void chargerHistorique();
    return () => {
      jeton.current++;
      ecoute.current = null;
      void capture.current?.arreter();
    };
  }, []);

  const recevoir = (trames: Trame[]) => {
    for (const t of trames) {
      const e = ecoute.current;
      if (!e) return;
      const etat = e.note.ajouter(t);
      const hz = lissage.current.ajouter(t);
      if (Math.round(t.t * 50) % 4 === 0) {
        setDirect(hz === null ? null : e.cibleHz === null ? hz : ecartCents(hz, e.cibleHz));
        const debut = e.note.trames[0]?.t;
        setProgres(debut === undefined ? 0 : Math.min(1, (t.t - debut) / e.note.dureeS));
      }
      if (etat === 'fini' || etat === 'rien') {
        ecoute.current = null;
        e.fin(etat === 'fini' ? e.note.trames : []);
      }
    }
  };

  const ecouter = (cibleHz: number | null, fin: (t: Trame[]) => void) => {
    lissage.current.vider();
    setDirect(null);
    setProgres(0);
    ecoute.current = { note: new EcouteNote(), cibleHz, fin };
  };

  const annuler = () => {
    taire();
    jeton.current++;
    ecoute.current = null;
  };

  /** Démarre le micro si besoin. À appeler depuis un geste. */
  const ouvrirMicro = async (): Promise<boolean> => {
    setErreur(null);
    setMessage('');
    if (capture.current?.pret) return true;
    setPhase('demarrage');
    capture.current ??= new CaptureMicro({
      trames: recevoir,
      etat: (e, raison) => {
        // Entre deux notes, une coupure (la voix du coach peut en provoquer une) est réparée par jouerNote.
        if (e !== 'interrompu' || phaseVive.current === 'resultat') return;
        annuler();
        setRaisonPause(raison ?? '');
        setPhase('pause');
      },
    });
    try {
      await capture.current.demarrer();
      return true;
    } catch (e) {
      const err = e instanceof ErreurMicro ? e : new ErreurMicro('inconnu', (e as Error)?.message);
      setErreur({ code: err.code, detail: err.code === 'inconnu' ? err.message : '' });
      setPhase('accueil');
      return false;
    }
  };

  const chercherNote = async () => {
    annuler();
    if (!(await ouvrirMicro())) return;
    reprise.current = () => void chercherNote();
    setPhase('confort');
    ecouter(null, (trames) => {
      const hz = noteTenue(trames);
      const midi = hz === null ? null : Math.round(hzVersMidi(hz));
      if (midi === null) {
        setMessage('Je n’ai pas trouvé de note assez stable. Tiens un « a » tranquille pendant trois secondes, comme si tu parlais.');
      } else if (midi < BASE_MIN || midi > BASE_MAX) {
        setMessage(`J’ai entendu ${nomNote(midi)}, trop ${midi < BASE_MIN ? 'grave' : 'aigu'} pour y placer des exercices confortables. Essaie une note plus proche de ta voix parlée.`);
      } else {
        setBase(midi);
        setMessage(`Ta note de départ : ${nomNote(midi)}. Les exercices resteront proches d’elle.`);
        void enregistrerReglages(midi, niveau);
      }
      setPhase('accueil');
    });
  };

  const enregistrerReglages = async (b: number, n: number) => {
    try {
      await ecrireReglages({ ...(await lireReglages()), justesse: { base: b, niveau: n } });
    } catch {
      setMessage('Réglage non enregistré sur cet appareil.');
    }
  };

  /** Joue le modèle, attend le silence, puis écoute la voix. Jamais les deux en même temps. */
  const jouerNote = async (midi: number, i: number, niv: number) => {
    annuler();
    const id = jeton.current;
    reprise.current = () => void jouerNote(midi, i, niv);
    setIndex(i);
    setResultat(null);
    setPhase('modele');
    if (!capture.current?.pret) {
      try {
        await capture.current?.reprendre();
      } catch {
        setRaisonPause('Le micro s’est arrêté.');
        return setPhase('pause');
      }
      if (id !== jeton.current) return;
    }
    const ctx = capture.current?.contexte;
    if (!ctx) return;
    const hz = midiVersHz(midi);
    await Promise.race([jouerModele(ctx, hz, DUREE_MODELE_S), pause(DUREE_MODELE_S * 1000 + 1000)]);
    await pause(SILENCE_MS);
    if (id !== jeton.current) return;
    setPhase('chante');
    ecouter(hz, (trames) => {
      const r = evaluerNote(trames, hz, NIVEAUX[niv - 1]!.toleranceCents);
      setResultat(r);
      setNotes((prec) => {
        const suite = [...prec];
        suite[i] = { midi, verdict: r.verdict, cents: r.cents, stabiliteCents: r.stabiliteCents, essais: (prec[i]?.essais ?? 0) + 1 };
        return suite;
      });
      setPhase('resultat');
      const c = conseiller(r);
      parler(`${c.titre}. ${c.consigne}`);
    });
  };

  const commencer = async () => {
    if (base === null || !(await ouvrirMicro())) return;
    const s = notesSerie(niveau, base, Math.random, (await lireReglages()).etendue);
    setSerie(s);
    setNotes([]);
    debutSerie.current = Date.now();
    void jouerNote(s[0]!, 0, niveau);
  };

  const terminer = async (toutes: NoteJouee[]) => {
    annuler();
    void capture.current?.arreter();
    const jugees = toutes.filter(estJugee);
    const suivant = niveauSuivant(niveau, toutes);
    setNiveauFait(niveau);
    setNiveau(suivant);
    setPhase('bilan');
    if (jugees.length === 0) return; // rien de mesuré : rien à enregistrer
    // L'écart n'a de sens que pour les notes chantées à la bonne octave.
    const ecarts = jugees.filter((n) => n.verdict !== 'octave' && n.cents !== null).map((n) => Math.abs(n.cents!));
    const stab = jugees.filter((n) => n.stabiliteCents !== null).map((n) => n.stabiliteCents!);
    try {
      await ajouterSeance({
        id: identifiant(),
        date: new Date().toISOString(),
        espace: 'justesse',
        exercice: `Niveau ${niveau}`,
        dureeS: Math.round((Date.now() - debutSerie.current) / 1000),
        mesures: {
          niveau,
          toleranceCents: NIVEAUX[niveau - 1]!.toleranceCents,
          notesTotal: toutes.length,
          notesMesurees: jugees.length,
          notesJustes: jugees.filter((n) => n.verdict === 'juste').length,
          essais: toutes.reduce((a, n) => a + n.essais, 0),
          ecartMedianCents: ecarts.length ? Math.round(mediane(ecarts)) : null,
          stabiliteMedianeCents: stab.length ? Math.round(mediane(stab)) : null,
          detail: toutes.map((n) => `${n.midi}:${n.verdict}${n.cents === null ? '' : `:${Math.round(n.cents)}`}`).join(' '),
        },
      });
      await enregistrerReglages(base!, suivant);
      await chargerHistorique();
    } catch {
      setMessage('Cette série n’a pas pu être enregistrée sur l’appareil.');
    }
  };

  const avancer = (toutes: NoteJouee[]) => {
    if (index + 1 < serie.length) void jouerNote(serie[index + 1]!, index + 1, niveau);
    else void terminer(toutes);
  };

  const passer = () => {
    const suite = [...notes];
    suite[index] = { midi: serie[index]!, verdict: 'passee', cents: null, stabiliteCents: null, essais: notes[index]?.essais ?? 0 };
    setNotes(suite);
    avancer(suite);
  };

  const quitter = () => {
    annuler();
    void capture.current?.arreter();
    setMessage('');
    setPhase('accueil');
  };

  const reprendre = async () => {
    try {
      await capture.current?.reprendre();
      reprise.current();
    } catch (e) {
      setErreur({ code: e instanceof ErreurMicro ? e.code : 'inconnu', detail: '' });
      setPhase('accueil');
    }
  };

  const n = NIVEAUX[niveau - 1]!;
  const tol = n.toleranceCents;
  const cible = serie[index];
  const conseil = resultat && conseiller(resultat);
  const ton = (c: number | null) => (c === null ? '' : Math.abs(c) <= tol ? 'juste' : c < 0 ? 'grave' : 'aigu');
  const tonResultat = !resultat || resultat.verdict === 'insuffisant' || resultat.verdict === 'octave' ? '' : resultat.verdict;
  const curseur = (c: number) => 50 + (Math.max(-ECHELLE_CENTS, Math.min(ECHELLE_CENTS, c)) / ECHELLE_CENTS) * 50;
  const enExercice = phase === 'modele' || phase === 'chante' || phase === 'resultat';

  const jauge = (c: number | null) => (
    <div class="jauge" aria-hidden="true">
      <span class="zone" style={`left:${curseur(-tol)}%;width:${curseur(tol) - curseur(-tol)}%`} />
      <span class="repere" />
      {c !== null && <span class="curseur" style={`left:${curseur(c)}%`} />}
    </div>
  );

  return (
    <>
      <a class="retour" href="#/entrainement"><Icone.retour /> Exercices</a>
      <section>
        <h1>Justesse</h1>
        {phase === 'accueil' && <p class="intro">Écoute une note, chante-la, et vois tout de suite si tu es dessus.</p>}
      </section>

      {erreur && (
        <section class="carte" role="alert" data-test="erreur-micro">
          <h2>{ERREURS_MICRO[erreur.code].titre}</h2>
          <p>{ERREURS_MICRO[erreur.code].aide}</p>
          {erreur.detail && <p class="discret">Détail technique : {erreur.detail}</p>}
        </section>
      )}
      {message && <p class="message" role="status" data-test="message">{message}</p>}

      {phase === 'demarrage' && <section class="carte"><p role="status">Démarrage du micro…</p></section>}

      {phase === 'accueil' && (
        <>
          <section class="carte" data-test="depart">
            {base === null ? (
              <>
                <h2>D’abord, trouver ta note</h2>
                <p>Chante un « a » à la hauteur la plus facile pour toi, proche de ta voix parlée, pendant trois secondes. Tous les exercices partiront de là.</p>
                <div class="rangee"><button class="bouton principal" onClick={chercherNote}>Trouver ma note</button></div>
              </>
            ) : (
              <>
                <span class="sur-titre">Niveau {niveau} sur {NIVEAUX.length}</span>
                <h2>{n.titre}</h2>
                <p>Cinq notes autour de {nomNote(base)}, ta note confortable. Une note compte comme juste à moins de {tol} cents.</p>
                <p>Pièce calme, sans écouteurs, volume assez fort. Si une note est trop haute ou inconfortable, passe-la : ne force jamais.</p>
                <div class="rangee">
                  <button class="bouton principal" onClick={commencer}>Commencer</button>
                  <button class="bouton" onClick={chercherNote}>Trouver ma note</button>
                </div>
              </>
            )}
          </section>
          <section class="carte" data-test="historique">
            <h2>Tes dernières séries</h2>
            {historique.length === 0 ? <p>Aucune série terminée pour l’instant.</p> : (
              <ul>
                {historique.map((s) => (
                  <li key={s.id}>
                    {formatDate.format(new Date(s.date))} · {s.exercice} · {s.mesures.notesJustes}/{s.mesures.notesMesurees} justes
                    {s.mesures.ecartMedianCents !== null && ` · écart médian ${s.mesures.ecartMedianCents} cents`}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {phase === 'confort' && (
        <section class="carte lecture" data-test="confort">
          <h2>Chante un « a » confortable</h2>
          <span class="note">{direct === null ? '—' : nomNote(hzVersMidi(direct))}</span>
          <div class="barre"><span style={`width:${Math.round(progres * 100)}%`} /></div>
          <p>{progres > 0 ? 'Continue, garde la même hauteur…' : 'Je t’écoute.'}</p>
          <div class="rangee"><button class="bouton" onClick={quitter}>Arrêter</button></div>
        </section>
      )}

      {phase === 'pause' && (
        <section class="carte" role="alert" data-test="interrompu">
          <h2>Exercice en pause</h2>
          <p>{raisonPause || 'L’audio a été interrompu.'}</p>
          <div class="rangee">
            <button class="bouton principal" onClick={reprendre}>Reprendre</button>
            <button class="bouton" onClick={quitter}>Arrêter</button>
          </div>
        </section>
      )}

      {enExercice && cible !== undefined && (
        <section class={`carte lecture ${phase === 'chante' ? ton(direct) : phase === 'resultat' ? tonResultat : ''}`} data-test="exercice">
          <span class="discret" data-test="position">Note {index + 1} sur {serie.length}</span>
          <span class="note" data-test="cible">{nomNote(cible)}</span>
          {phase === 'modele' && (
            <>
              <h2 data-test="etape">Écoute…</h2>
              {jauge(null)}
              <p>Ne chante pas encore.</p>
            </>
          )}
          {phase === 'chante' && (
            <>
              <h2 data-test="etape">À toi, chante !</h2>
              {jauge(direct)}
              <p>{direct === null ? 'Je t’écoute.' : ton(direct) === 'juste' ? 'Juste, tiens la note.' : direct < 0 ? 'Trop grave, monte un peu.' : 'Trop aiguë, descends un peu.'}</p>
              <div class="barre"><span style={`width:${Math.round(progres * 100)}%`} /></div>
            </>
          )}
          {phase === 'resultat' && conseil && resultat && (
            <>
              <h2 data-test="verdict">{conseil.titre}</h2>
              {jauge(resultat.verdict === 'octave' ? null : resultat.cents)}
              <p class="neutre" data-test="constat">{conseil.constat}</p>
              <p class="neutre" data-test="consigne">{conseil.consigne}</p>
            </>
          )}
          <div class="rangee">
            {phase === 'resultat' && (
              <>
                <button class={resultat?.verdict === 'juste' ? 'bouton' : 'bouton principal'} onClick={() => void jouerNote(cible, index, niveau)}>Recommencer</button>
                <button class={resultat?.verdict === 'juste' ? 'bouton principal' : 'bouton'} onClick={() => avancer(notes)}>
                  {index + 1 < serie.length ? 'Note suivante' : 'Voir le bilan'}
                </button>
              </>
            )}
            {phase !== 'resultat' && <button class="bouton" onClick={passer}>Passer cette note</button>}
            <button class="bouton" onClick={quitter}>Arrêter</button>
          </div>
        </section>
      )}

      {phase === 'bilan' && (
        <section class="carte" data-test="bilan">
          <span class="sur-titre">Niveau {niveauFait} · bilan</span>
          {notes.some(estJugee) ? (
            <h2>{notes.filter((x) => x.verdict === 'juste').length} justes sur {notes.filter(estJugee).length} notes mesurées</h2>
          ) : (
            <h2>Aucune note mesurée</h2>
          )}
          <ul>
            {notes.map((x, i) => (
              <li key={i} class={x.verdict === 'juste' ? 'ok' : ''}>
                {nomNote(x.midi)} : {LIBELLES[x.verdict]}
                {x.cents !== null && x.verdict !== 'octave' && ` (${x.cents >= 0 ? '+' : ''}${Math.round(x.cents)} cents)`}
                {x.essais > 1 && ` · ${x.essais} essais`}
              </li>
            ))}
          </ul>
          <p data-test="suite">
            {niveau > niveauFait ? `Tu passes au niveau ${niveau} : ${n.titre.toLowerCase()}.`
              : niveau < niveauFait ? `On consolide avec le niveau ${niveau} : ${n.titre.toLowerCase()}.`
              : !notes.some(estJugee) ? 'Rien n’est enregistré. Vérifie que tu es assez près du téléphone.'
              : niveau === NIVEAUX.length && notes.filter((x) => x.verdict === 'juste').length >= 4 ? 'Tu réussis le dernier niveau disponible.'
              : 'On reste sur ce niveau. Il faut 4 notes justes sur 5 pour monter.'}
          </p>
          <p class="discret">Ce résultat note l’exercice, pas ta qualité artistique.</p>
          <div class="rangee">
            <button class="bouton principal" onClick={commencer}>Nouvelle série</button>
            <button class="bouton" onClick={quitter}>Terminer</button>
          </div>
        </section>
      )}
    </>
  );
}
