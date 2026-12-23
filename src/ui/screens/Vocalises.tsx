import { useEffect, useRef, useState } from 'preact/hooks';
import { evaluerMotif, type NoteMotif } from '../../audio/pitch/motif';
import { ecartCents, midiVersHz, nomNote } from '../../audio/pitch/notes';
import { LissageMedian, mediane } from '../../audio/pitch/stats';
import { EcouteNote } from '../../audio/pitch/tenue';
import { jouerModele } from '../../audio/synth/ton';
import { commenterPalier, commenterVocalise, departs, palierMesure, palierReussi, TOLERANCE_VOCALISE, VOCALISES, type Vocalise } from '../../coach/vocalises';
import { parler, taire } from '../../coach/voix';
import { ajouterSeance, lireReglages } from '../../data/db';
import type { Reglages } from '../../data/models';
import { CarteErreurMicro, CartePause, Entete, nouvelId, pause } from '../commun';
import { useMicro } from '../useMicro';

type Phase = 'accueil' | 'demarrage' | 'modele' | 'chante' | 'palier' | 'bilan' | 'stop' | 'pause';

export function Vocalises() {
  const [phase, setPhase] = useState<Phase>('accueil');
  const [reglages, setReglages] = useState<Reglages | null>(null);
  const [vocalise, setVocalise] = useState<Vocalise>(VOCALISES[0]!);
  const [paliers, setPaliers] = useState<number[]>([]);
  const [numero, setNumero] = useState(0);
  const [rang, setRang] = useState(-1);
  const [direct, setDirect] = useState<number | null>(null);
  /** Dernier essai du palier en cours. */
  const [essai, setEssai] = useState<NoteMotif[]>([]);
  /** Dernier essai mesuré de chaque palier, dans l'ordre des paliers. */
  const [resultats, setResultats] = useState<(NoteMotif[] | undefined)[]>([]);
  const [message, setMessage] = useState('');
  const [raison, setRaison] = useState('');
  const seance = useRef({ id: '', debut: 0 });
  const jeton = useRef(0);
  const lissage = useRef(new LissageMedian(5));
  const ecoute = useRef<{ note: EcouteNote; midis: number[]; noteS: number } | null>(null);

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
        const i = d === undefined ? -1 : Math.min(e.midis.length - 1, Math.floor((t.t - d) / e.noteS));
        setRang(i);
        setDirect(hz === null ? null : ecartCents(hz, midiVersHz(e.midis[Math.max(0, i)]!)));
        if (etat === 'fini' || etat === 'rien') {
          ecoute.current = null;
          finirPalier(evaluerMotif(e.note.trames, e.midis, e.noteS, TOLERANCE_VOCALISE));
        }
      }
    },
    (r) => {
      // Entre deux paliers, rien n'est en cours : le micro sera relancé par le prochain bouton.
      if (phase !== 'demarrage' && phase !== 'modele' && phase !== 'chante') return;
      jeton.current++;
      ecoute.current = null;
      setRaison(r);
      setPhase('pause');
    },
  );

  /** Enregistre la séance après chaque palier, sous le même identifiant : rien n'est perdu si on quitte. */
  const sauver = (tous: (NoteMotif[] | undefined)[], gene = false) => {
    const faits = tous.filter((p): p is NoteMotif[] => p !== undefined);
    if (faits.length === 0 && !gene) return;
    const notes = faits.flat();
    const mesurees = notes.filter((n) => n.verdict !== 'insuffisant');
    const ecarts = mesurees.filter((n) => n.verdict !== 'octave').map((n) => Math.abs(n.cents!));
    ajouterSeance({
      id: seance.current.id, date: new Date().toISOString(), espace: 'vocalises', exercice: vocalise.titre, dureeS: Math.round((Date.now() - seance.current.debut) / 1000),
      mesures: {
        ...(faits.length ? {
          paliersMesures: faits.length, paliersReussis: faits.filter(palierReussi).length,
          notesTotal: notes.length, notesMesurees: mesurees.length, notesJustes: notes.filter((n) => n.verdict === 'juste').length, toleranceCents: TOLERANCE_VOCALISE,
          ecartMedianCents: ecarts.length ? Math.round(mediane(ecarts)) : null,
          detail: notes.map((n) => `${n.midi}:${n.verdict}${n.cents === null ? '' : `:${Math.round(n.cents)}`}`).join(' '),
        } : {}),
        ...(gene ? { ressenti: 'gene' } : {}),
      },
    }).catch(() => setMessage('Ce résultat n’a pas pu être enregistré sur l’appareil.'));
  };

  const finirPalier = (notes: NoteMotif[]) => {
    setEssai(notes);
    setPhase('palier');
    if (!palierMesure(notes)) return;
    const tous = [...resultats];
    tous[numero] = notes;
    setResultats(tous);
    sauver(Array.from(tous));
  };

  const jouerPalier = async (v: Vocalise, tous: number[], n: number) => {
    const id = ++jeton.current;
    const midis = v.motif.map((m) => tous[n]! + m);
    ecoute.current = null;
    setNumero(n);
    setRang(-1);
    setPhase('demarrage');
    if (!(await micro.pret())) return setPhase('accueil');
    if (id !== jeton.current) return;
    setPhase('modele');
    for (let i = 0; i < midis.length; i++) {
      const ctx = micro.contexte();
      if (!ctx) return;
      setRang(i);
      await Promise.race([jouerModele(ctx, midiVersHz(midis[i]!), v.noteS - 0.05), pause(v.noteS * 1000 + 600)]);
      if (id !== jeton.current) return;
    }
    await pause(400);
    if (id !== jeton.current) return;
    lissage.current.vider();
    setRang(-1);
    setDirect(null);
    ecoute.current = { note: new EcouteNote(midis.length * v.noteS), midis, noteS: v.noteS };
    setPhase('chante');
  };

  const commencer = (v: Vocalise, tous: number[]) => {
    taire();
    setMessage('');
    setVocalise(v);
    setPaliers(tous);
    setResultats([]);
    seance.current = { id: nouvelId(), debut: Date.now() };
    void jouerPalier(v, tous, 0);
  };

  const couper = () => {
    taire();
    jeton.current++;
    ecoute.current = null;
    micro.arreter();
  };

  const faits = Array.from(resultats).filter((p): p is NoteMotif[] => p !== undefined);
  const terminer = () => {
    couper();
    if (faits.length === 0) return setPhase('accueil');
    setPhase('bilan');
    parler(commenterVocalise(faits));
  };

  const signalerGene = () => {
    couper();
    sauver(Array.from(resultats), true);
    setPhase('stop');
  };

  const zone = reglages?.etendue;
  const midis = vocalise.motif.map((m) => (paliers[numero] ?? 0) + m);
  const ton = direct === null ? '' : Math.abs(direct) <= TOLERANCE_VOCALISE ? 'juste' : direct < 0 ? 'grave' : 'aigu';
  const retour = phase === 'palier' ? commenterPalier(essai) : null;
  const reussi = phase === 'palier' && palierReussi(essai);
  const dernier = numero + 1 >= paliers.length;

  return (
    <>
      <Entete titre="Vocalises" intro={phase === 'accueil' ? 'Le même petit air, répété un demi-ton plus haut à chaque palier, sans sortir de ta zone confortable.' : undefined} />
      <CarteErreurMicro erreur={micro.erreur} />
      {message && <p class="message erreur" role="alert" data-test="message">{message}</p>}

      {phase === 'accueil' && reglages && (zone ? (
        <>
          {VOCALISES.map((v) => {
            const d = departs(v.motif, zone, reglages.justesse?.base);
            return d.length ? (
              <button class="carte lien" key={v.id} onClick={() => commencer(v, d)}>
                <span class="texte">
                  <h3>{v.titre}</h3>
                  <span class="discret">{v.conseil}</span>
                  <span class="discret">{d.length} palier{d.length > 1 ? 's' : ''}, de {nomNote(d[0]! + Math.min(...v.motif))} à {nomNote(d.at(-1)! + Math.max(...v.motif))}</span>
                </span>
              </button>
            ) : (
              <section class="carte" key={v.id} data-test="trop-large">
                <h3>{v.titre}</h3>
                <p>Cet air dépasse ta zone confortable actuelle ({nomNote(zone.graveConf)} → {nomNote(zone.aiguConf)}). Il s’ouvrira quand elle sera plus large.</p>
              </section>
            );
          })}
          <p class="discret">Échauffe-toi avant. Chante sur « ma » ou « nou », pas plus fort que ta voix parlée. Arrête-toi à la moindre gêne, même si la note est dans ta zone.</p>
        </>
      ) : (
        <section class="carte" data-test="sans-zone">
          <p>Il me faut d’abord ta zone confortable, pour ne jamais te faire chanter trop haut ou trop bas.</p>
          <a class="bouton principal" href="#/espace/etendue">Mesurer ma zone</a>
        </section>
      ))}

      {phase === 'demarrage' && <section class="carte"><p role="status">Démarrage du micro…</p></section>}
      {phase === 'pause' && <CartePause raison={raison} reprendre={() => void jouerPalier(vocalise, paliers, numero)} arreter={terminer} />}

      {(phase === 'modele' || phase === 'chante') && (
        <section class={`carte centre lecture ${phase === 'chante' ? ton : ''}`} data-test="exercice">
          <span class="sur-titre">{vocalise.titre} · palier {numero + 1} sur {paliers.length}</span>
          <h2>{phase === 'modele' ? 'Écoute…' : rang < 0 ? 'À toi, en douceur' : 'Suis la note éclairée'}</h2>
          <div class="suite">{midis.map((m, i) => <span key={i} class={i === Math.max(phase === 'chante' ? 0 : -1, rang) ? 'actif' : ''}>{nomNote(m)}</span>)}</div>
          <p>{phase === 'modele' ? 'Ne chante pas encore.' : ton === 'juste' ? 'Juste' : ton === 'grave' ? 'Trop grave' : ton === 'aigu' ? 'Trop aiguë' : 'Je t’écoute.'}</p>
          <button class="bouton" onClick={terminer}>Arrêter</button>
        </section>
      )}

      {retour && (
        <section class="carte" data-test="palier" role="status">
          <span class="sur-titre">Palier {numero + 1} sur {paliers.length} · départ {nomNote(midis[0]!)}</span>
          <h2>{retour.titre}</h2>
          <p>{retour.texte}</p>
          <div class="rangee">
            {reussi ? (
              <button class="bouton principal" onClick={() => (dernier ? terminer() : void jouerPalier(vocalise, paliers, numero + 1))}>{dernier ? 'Voir mon bilan' : 'Palier suivant'}</button>
            ) : (
              <>
                <button class="bouton principal" onClick={() => void jouerPalier(vocalise, paliers, numero)}>Refaire ce palier</button>
                {!dernier && <button class="bouton" onClick={() => void jouerPalier(vocalise, paliers, numero + 1)}>Palier suivant</button>}
              </>
            )}
            {!(reussi && dernier) && <button class="bouton" onClick={terminer}>Arrêter là</button>}
            <button class="bouton" onClick={signalerGene}>Ça me gêne</button>
          </div>
        </section>
      )}

      {phase === 'bilan' && (
        <section class="carte" data-test="bilan">
          <span class="sur-titre">{vocalise.titre}</span>
          <h2>{faits.filter(palierReussi).length} palier{faits.filter(palierReussi).length > 1 ? 's' : ''} réussi{faits.filter(palierReussi).length > 1 ? 's' : ''} sur {faits.length} mesuré{faits.length > 1 ? 's' : ''}</h2>
          <div class="notes">{faits.map((p) => <span key={p[0]!.midi} class={palierReussi(p) ? 'ok' : ''}><strong>{palierReussi(p) ? '✓ ' : ''}{nomNote(p[0]!.midi)}</strong>{p.filter((n) => n.verdict === 'juste').length}/{p.length}</span>)}</div>
          <p>{commenterVocalise(faits)}</p>
          <p class="discret">Un palier est réussi à partir de 80 % de notes justes, à {TOLERANCE_VOCALISE} cents près. Si tu refais un palier, c’est le dernier essai mesuré qui compte.</p>
          <div class="rangee">
            <button class="bouton principal" onClick={() => commencer(vocalise, paliers)}>Recommencer</button>
            <button class="bouton" onClick={() => { taire(); setPhase('accueil'); }}>Autre vocalise</button>
          </div>
        </section>
      )}

      {phase === 'stop' && (
        <section class="carte" data-test="stop" role="alert">
          <h2>On arrête pour aujourd’hui</h2>
          <p>Repose ta voix et bois un peu d’eau. Le coach en tiendra compte. Si la gêne dure plusieurs jours ou si ta voix reste enrouée, consulte un médecin ou un phoniatre.</p>
          <div class="rangee"><a class="bouton principal" href="#/coach">D’accord</a></div>
        </section>
      )}
    </>
  );
}
