import { useEffect, useRef, useState } from 'preact/hooks';
import { midiVersHz } from '../../audio/pitch/notes';
import { SortieAudio } from '../../audio/synth/sortie';
import { jouerModele } from '../../audio/synth/ton';
import { commenterOreille, niveauOreille, niveauOreilleSuivant, NIVEAUX_OREILLE, QUESTIONS, tirerPaire, type Paire, type Reponse } from '../../coach/oreille';
import { taire } from '../../coach/voix';
import { ajouterSeance, lireReglages, listerSeances } from '../../data/db';
import { Entete, nouvelId, pause } from '../commun';

const NOTE_S = 0.9;
const SILENCE_MS = 350;

export function Oreille() {
  const [niveau, setNiveau] = useState<number | null>(null);
  const [phase, setPhase] = useState<'accueil' | 'question' | 'bilan'>('accueil');
  const [paire, setPaire] = useState<Paire | null>(null);
  const [rang, setRang] = useState(0);
  /** Note en cours de lecture (0 ou 1), null si silence. */
  const [joue, setJoue] = useState<number | null>(null);
  const [entendue, setEntendue] = useState(false);
  const [reponse, setReponse] = useState<Reponse | null>(null);
  const [bonnes, setBonnes] = useState(0);
  const [message, setMessage] = useState('');
  const base = useRef<number | undefined>(undefined);
  const debut = useRef(0);
  const jeton = useRef(0);
  const sortie = useRef<SortieAudio | null>(null);
  sortie.current ??= new SortieAudio();

  useEffect(() => {
    void Promise.all([listerSeances(), lireReglages()]).then(([s, r]) => {
      base.current = r.justesse?.base;
      setNiveau(niveauOreille(s));
    });
    // Appli en arrière-plan : iOS coupe le son, la paire devra être réécoutée.
    const surVisibilite = () => {
      if (document.visibilityState === 'hidden') {
        jeton.current++;
        setJoue(null);
      }
    };
    document.addEventListener('visibilitychange', surVisibilite);
    return () => {
      document.removeEventListener('visibilitychange', surVisibilite);
      jeton.current++;
      sortie.current?.fermer();
    };
  }, []);

  const jouer = async (p: Paire) => {
    taire();
    const id = ++jeton.current;
    setMessage('');
    setJoue(0);
    const ctx = await sortie.current!.ouvrir();
    if (id !== jeton.current) return;
    if (ctx) {
      for (const [i, midi] of [p.premiere, p.seconde].entries()) {
        setJoue(i);
        const fini = await Promise.race([jouerModele(ctx, midiVersHz(midi), NOTE_S).then(() => true), pause(NOTE_S * 1000 + 1000).then(() => false)]);
        if (id !== jeton.current) return;
        if (!fini || ctx.state !== 'running') break;
        if (i === 1) {
          setJoue(null);
          return setEntendue(true);
        }
        await pause(SILENCE_MS);
        if (id !== jeton.current) return;
      }
    }
    setJoue(null);
    setMessage('Le son n’a pas pu être joué. Touche « Écouter » pour réessayer.');
  };

  const poser = (n: number) => {
    const p = tirerPaire(niveau!, base.current);
    setRang(n);
    setPaire(p);
    setReponse(null);
    setEntendue(false);
    void jouer(p);
  };

  const commencer = () => {
    debut.current = Date.now();
    setBonnes(0);
    setPhase('question');
    poser(0);
  };

  const suite = () => {
    if (rang + 1 < QUESTIONS) return poser(rang + 1);
    jeton.current++;
    sortie.current?.fermer();
    setJoue(null);
    setMessage('');
    setPhase('bilan');
    const n = NIVEAUX_OREILLE[niveau! - 1]!;
    ajouterSeance({
      id: nouvelId(), date: new Date().toISOString(), espace: 'oreille', exercice: n.titre, dureeS: Math.round((Date.now() - debut.current) / 1000),
      mesures: { niveau: niveau!, ecartCents: n.ecartCents, questions: QUESTIONS, bonnesReponses: bonnes, niveauSuivant: niveauOreilleSuivant(niveau!, bonnes) },
    }).catch(() => setMessage('Ce résultat n’a pas pu être enregistré sur l’appareil.'));
  };

  const repondre = (r: Reponse) => {
    if (reponse) return;
    setReponse(r);
    if (r === paire!.attendue) setBonnes(bonnes + 1);
  };

  const quitter = () => {
    jeton.current++;
    sortie.current?.fermer();
    setJoue(null);
    setMessage('');
    setPhase('accueil');
  };

  const recommencer = () => {
    setNiveau(niveauOreilleSuivant(niveau!, bonnes));
    setPhase('accueil');
  };

  if (niveau === null) return <p>Lecture des données…</p>;
  const n = NIVEAUX_OREILLE[niveau - 1]!;
  return (
    <>
      <Entete titre="Oreille" intro={phase === 'accueil' ? 'Deux notes : la seconde est-elle plus haute ou plus basse ? Entendre un écart aide à le corriger en chantant.' : undefined} />
      {message && <p class="message erreur" role="alert" data-test="message">{message}</p>}
      {phase === 'accueil' && (
        <section class="carte" data-test="depart">
          <span class="sur-titre">Niveau {niveau} sur {NIVEAUX_OREILLE.length}</span>
          <h2>{n.titre}</h2>
          <p>{QUESTIONS} questions, écart de {n.ecartCents} cents. Le micro n’est pas utilisé : tu peux t’entraîner même quand ta voix se repose.</p>
          <div class="rangee"><button class="bouton principal" onClick={commencer}>Commencer</button></div>
          <p class="discret">Si tu n’entends rien, monte le volume et désactive le mode silencieux.</p>
        </section>
      )}
      {phase === 'question' && paire && (
        <section class="carte centre" data-test="question">
          <span class="sur-titre">Question {rang + 1} sur {QUESTIONS}</span>
          <h2>{reponse ? (reponse === paire.attendue ? 'Oui !' : 'Pas cette fois') : 'La seconde note est…'}</h2>
          <div class="suite" aria-hidden="true">{[0, 1].map((i) => <span key={i} class={joue === i ? 'actif' : ''}>Note {i + 1}</span>)}</div>
          {reponse ? (
            <>
              <p role="status" data-test="correction">La seconde était plus {paire.attendue}, de {n.ecartCents} cents.</p>
              <div class="rangee">
                <button class="bouton principal" disabled={joue !== null} onClick={suite}>{rang + 1 < QUESTIONS ? 'Question suivante' : 'Voir mon résultat'}</button>
                <button class="bouton" disabled={joue !== null} onClick={() => void jouer(paire)}>Réécouter</button>
              </div>
            </>
          ) : (
            <>
              <div class="rangee">
                <button class="bouton principal" disabled={!entendue || joue !== null} onClick={() => repondre('haute')}>Plus haute</button>
                <button class="bouton principal" disabled={!entendue || joue !== null} onClick={() => repondre('basse')}>Plus basse</button>
              </div>
              <div class="rangee">
                <button class="bouton" disabled={joue !== null} onClick={() => void jouer(paire)}>{entendue ? 'Réécouter' : 'Écouter'}</button>
                <button class="bouton" onClick={quitter}>Arrêter</button>
              </div>
            </>
          )}
        </section>
      )}
      {phase === 'bilan' && (
        <section class="carte" data-test="resultat">
          <span class="sur-titre">{n.titre}</span>
          <h2>{bonnes} bonne{bonnes > 1 ? 's' : ''} réponse{bonnes > 1 ? 's' : ''} sur {QUESTIONS}</h2>
          <p>{commenterOreille(niveau, bonnes)}</p>
          <div class="rangee">
            <button class="bouton principal" onClick={recommencer}>Nouvelle série</button>
            <a class="bouton" href="#/espace/justesse">Passer au chant</a>
          </div>
        </section>
      )}
    </>
  );
}
