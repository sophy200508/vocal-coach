import { useEffect, useRef, useState } from 'preact/hooks';
import { evaluerMotif, type NoteMotif } from '../../audio/pitch/motif';
import { ecartCents, midiVersHz, nomNote } from '../../audio/pitch/notes';
import { LissageMedian, mediane } from '../../audio/pitch/stats';
import { EcouteNote } from '../../audio/pitch/tenue';
import { jouerModele } from '../../audio/synth/ton';
import { placerMotif, STYLES, type Style } from '../../coach/styles';
import { parler, taire } from '../../coach/voix';
import { ajouterSeance, lireReglages } from '../../data/db';
import type { Reglages } from '../../data/models';
import { CarteErreurMicro, CartePause, Entete, nouvelId, pause } from '../commun';
import { useMicro } from '../useMicro';

const TOLERANCE = 50;
const LIBELLES = { juste: 'juste', grave: 'trop grave', aigu: 'trop aiguë', octave: 'autre octave', insuffisant: 'non mesurée' };
type Phase = 'accueil' | 'demarrage' | 'modele' | 'chante' | 'resultat' | 'pause';

function commenter(notes: NoteMotif[], style: Style): string {
  const mesurees = notes.filter((n) => n.verdict !== 'insuffisant');
  if (mesurees.length === 0) return 'Je n’ai pas assez entendu ta voix, donc je ne donne pas de résultat. Rapproche-toi et recommence.';
  const pire = mesurees.filter((n) => n.verdict === 'grave' || n.verdict === 'aigu').sort((a, b) => Math.abs(b.cents!) - Math.abs(a.cents!))[0];
  if (!pire) return `Toutes les notes mesurées sont en place. ${style.conseil}`;
  return `Travaille surtout la note ${notes.indexOf(pire) + 1}, ${nomNote(pire.midi)} : elle est ${LIBELLES[pire.verdict]} de ${Math.abs(Math.round(pire.cents!))} cents. Réécoute-la avant de recommencer.`;
}

export function Styles() {
  const [phase, setPhase] = useState<Phase>('accueil');
  const [reglages, setReglages] = useState<Reglages | null>(null);
  const [style, setStyle] = useState<Style>(STYLES[0]!);
  const [midis, setMidis] = useState<number[]>([]);
  const [rang, setRang] = useState(-1);
  const [direct, setDirect] = useState<number | null>(null);
  const [notes, setNotes] = useState<NoteMotif[]>([]);
  const [message, setMessage] = useState('');
  const [raison, setRaison] = useState('');
  const debut = useRef(0);
  const jeton = useRef(0);
  const lissage = useRef(new LissageMedian(5));
  const ecoute = useRef<{ note: EcouteNote; midis: number[]; style: Style } | null>(null);

  useEffect(() => {
    void lireReglages().then(setReglages);
    return () => void jeton.current++;
  }, []);

  const micro = useMicro(
    (trames) => {
      for (const t of trames) {
        const e = ecoute.current;
        if (!e) return;
        const etat = e.note.ajouter(t);
        const hz = lissage.current.ajouter(t);
        const d = e.note.trames[0]?.t;
        const i = d === undefined ? -1 : Math.min(e.midis.length - 1, Math.floor((t.t - d) / e.style.noteS));
        setRang(i);
        setDirect(hz === null ? null : ecartCents(hz, midiVersHz(e.midis[Math.max(0, i)]!)));
        if (etat === 'fini' || etat === 'rien') {
          ecoute.current = null;
          finir(evaluerMotif(e.note.trames, e.midis, e.style.noteS, TOLERANCE), e.style);
        }
      }
    },
    (r) => {
      if (phase === 'resultat') return;
      jeton.current++;
      ecoute.current = null;
      setRaison(r);
      setPhase('pause');
    },
  );

  const finir = (n: NoteMotif[], s: Style) => {
    micro.arreter();
    setNotes(n);
    setPhase('resultat');
    parler(commenter(n, s));
    const mesurees = n.filter((x) => x.verdict !== 'insuffisant');
    if (mesurees.length === 0) return;
    const ecarts = mesurees.filter((x) => x.verdict !== 'octave').map((x) => Math.abs(x.cents!));
    ajouterSeance({
      id: nouvelId(), date: new Date().toISOString(), espace: 'styles', exercice: s.titre, dureeS: Math.round((Date.now() - debut.current) / 1000),
      mesures: {
        notesTotal: n.length, notesMesurees: mesurees.length, notesJustes: n.filter((x) => x.verdict === 'juste').length, toleranceCents: TOLERANCE,
        ecartMedianCents: ecarts.length ? Math.round(mediane(ecarts)) : null,
        detail: n.map((x) => `${x.midi}:${x.verdict}${x.cents === null ? '' : `:${Math.round(x.cents)}`}`).join(' '),
      },
    }).catch(() => setMessage('Ce résultat n’a pas pu être enregistré sur l’appareil.'));
  };

  const commencer = async (s: Style) => {
    taire();
    setMessage('');
    const m = placerMotif(s.motif, reglages!.justesse!.base, reglages!.etendue);
    if (!m) return setMessage(`Le motif ${s.titre} dépasse ta zone confortable actuelle. Élargis-la d’abord en douceur dans « Notes graves et aiguës ».`);
    const id = ++jeton.current;
    ecoute.current = null;
    debut.current = Date.now();
    setStyle(s);
    setMidis(m);
    setPhase('demarrage');
    if (!(await micro.ouvrir())) return setPhase('accueil');
    setPhase('modele');
    for (let i = 0; i < m.length; i++) {
      setRang(i);
      await Promise.race([jouerModele(micro.contexte()!, midiVersHz(m[i]!), s.noteS - 0.05), pause(s.noteS * 1000 + 600)]);
      if (id !== jeton.current) return;
    }
    await pause(400);
    if (id !== jeton.current) return;
    lissage.current.vider();
    setRang(-1);
    setDirect(null);
    ecoute.current = { note: new EcouteNote(m.length * s.noteS), midis: m, style: s };
    setPhase('chante');
  };

  const quitter = () => {
    taire();
    jeton.current++;
    ecoute.current = null;
    micro.arreter();
    setPhase('accueil');
  };

  const ton = direct === null ? '' : Math.abs(direct) <= TOLERANCE ? 'juste' : direct < 0 ? 'grave' : 'aigu';

  return (
    <>
      <Entete titre="Entraînement par style" intro={phase === 'accueil' ? 'De courts motifs dans la couleur de chaque style, placés dans ta zone confortable.' : undefined} />
      <CarteErreurMicro erreur={micro.erreur} />
      {message && <p class="message" role="status" data-test="message">{message}</p>}
      {phase === 'accueil' && reglages && (reglages.justesse ? (
        <>
          {STYLES.map((s) => (
            <button class="carte lien" key={s.id} onClick={() => void commencer(s)}><span class="texte"><h3>{s.titre}</h3><span class="discret">{s.conseil}</span></span></button>
          ))}
          <p class="discret">Ce sont des exercices techniques, pas des chansons existantes. Chante sur « la » et suis la note éclairée.</p>
        </>
      ) : (
        <section class="carte"><p>Il me faut d’abord ta note confortable, pour placer les motifs au bon endroit.</p><a class="bouton principal" href="#/espace/justesse">Trouver ma note</a></section>
      ))}
      {phase === 'demarrage' && <section class="carte"><p role="status">Démarrage du micro…</p></section>}
      {phase === 'pause' && <CartePause raison={raison} reprendre={() => void commencer(style)} arreter={quitter} />}
      {(phase === 'modele' || phase === 'chante') && (
        <section class={`carte centre lecture ${phase === 'chante' ? ton : ''}`} data-test="exercice">
          <span class="sur-titre">{style.titre}</span>
          <h2>{phase === 'modele' ? 'Écoute le motif…' : rang < 0 ? 'À toi, sur « la »' : 'Suis la note éclairée'}</h2>
          <div class="suite">{midis.map((m, i) => <span key={i} class={i === Math.max(phase === 'chante' ? 0 : -1, rang) ? 'actif' : ''}>{nomNote(m)}</span>)}</div>
          <p>{phase === 'modele' ? 'Ne chante pas encore.' : ton === 'juste' ? 'Juste' : ton === 'grave' ? 'Trop grave' : ton === 'aigu' ? 'Trop aiguë' : 'Je t’écoute.'}</p>
          <button class="bouton" onClick={quitter}>Arrêter</button>
        </section>
      )}
      {phase === 'resultat' && (
        <section class="carte" data-test="resultat">
          <span class="sur-titre">{style.titre}</span>
          <h2>{notes.some((n) => n.verdict !== 'insuffisant') ? `${notes.filter((n) => n.verdict === 'juste').length} justes sur ${notes.filter((n) => n.verdict !== 'insuffisant').length} notes mesurées` : 'Aucune note mesurée'}</h2>
          <ul>{notes.map((n, i) => <li key={i} class={n.verdict === 'juste' ? 'ok' : ''}>{nomNote(n.midi)} : {LIBELLES[n.verdict]}{n.cents !== null && n.verdict !== 'octave' && ` (${n.cents >= 0 ? '+' : ''}${Math.round(n.cents)} cents)`}</li>)}</ul>
          <p>{commenter(notes, style)}</p>
          <p class="discret">Ce résultat note la hauteur des notes, pas ton style ni ton interprétation.</p>
          <div class="rangee">
            <button class="bouton principal" onClick={() => void commencer(style)}>Recommencer</button>
            <button class="bouton" onClick={quitter}>Autre style</button>
          </div>
        </section>
      )}
    </>
  );
}
