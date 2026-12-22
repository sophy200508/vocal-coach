import { useEffect, useRef, useState } from 'preact/hooks';
import { midiVersHz, nomNote } from '../../audio/pitch/notes';
import { EcouteNote, evaluerNote } from '../../audio/pitch/tenue';
import { jouerModele } from '../../audio/synth/ton';
import type { Conseil } from '../../coach/justesse';
import { conseiller } from '../../coach/justesse';
import { EXERCICES_PLACEMENT, VOYELLES, type ExerciceGuide } from '../../coach/placement';
import { CRESCENDO_S, conseillerCrescendo, mesurerCrescendo } from '../../coach/puissance';
import { parler, taire } from '../../coach/voix';
import { ajouterSeance, lireReglages } from '../../data/db';
import { CarteErreurMicro, CartePause, Entete, nouvelId, pause } from '../commun';
import { useMicro } from '../useMicro';

const VOYELLE_S = 1.2;
const TOLERANCE = 50;
type Mode = 'voyelles' | 'crescendo';
const PALIERS = ['doux', 'plus plein', 'facile'];
type Phase = 'accueil' | 'guide' | 'reponse' | 'demarrage' | 'modele' | 'chante' | 'resultat' | 'pause';

export function Placement() {
  const [phase, setPhase] = useState<Phase>('accueil');
  const [exo, setExo] = useState<ExerciceGuide | null>(null);
  const [base, setBase] = useState<number | null>(null);
  const [voyelle, setVoyelle] = useState(-1);
  const [mode, setMode] = useState<Mode>('voyelles');
  const modeVif = useRef<Mode>('voyelles');
  const [conseil, setConseil] = useState<Conseil | null>(null);
  const [message, setMessage] = useState('');
  const [raison, setRaison] = useState('');
  const debut = useRef(0);
  const jeton = useRef(0);
  const ecoute = useRef<EcouteNote | null>(null);

  useEffect(() => {
    void lireReglages().then((r) => setBase(r.justesse?.base ?? null));
    return () => void jeton.current++;
  }, []);

  const enregistrer = async (exercice: string, mesures: Record<string, number | string | null>) => {
    try {
      await ajouterSeance({ id: nouvelId(), date: new Date().toISOString(), espace: 'placement', exercice, dureeS: Math.round((Date.now() - debut.current) / 1000), mesures });
    } catch {
      setMessage('Cet exercice n’a pas pu être enregistré sur l’appareil.');
    }
  };

  const micro = useMicro(
    (trames) => {
      for (const t of trames) {
        const e = ecoute.current;
        if (!e) return;
        const etat = e.ajouter(t);
        const d = e.trames[0]?.t;
        const [n, duree] = modeVif.current === 'voyelles' ? [VOYELLES.length, VOYELLE_S] : [PALIERS.length, CRESCENDO_S / PALIERS.length];
        setVoyelle(d === undefined ? -1 : Math.min(n - 1, Math.floor((t.t - d) / duree)));
        if (etat === 'fini' || etat === 'rien') {
          ecoute.current = null;
          finir(e);
        }
      }
    },
    (r) => {
      if (phase === 'resultat') return; // la voix du coach peut couper le micro : sans effet ici
      jeton.current++;
      ecoute.current = null;
      setRaison(r);
      setPhase('pause');
    },
  );

  const finir = (e: EcouteNote) => {
    micro.arreter();
    if (modeVif.current === 'crescendo') {
      const m = mesurerCrescendo(e.trames, midiVersHz(base!));
      const c = conseillerCrescendo(m);
      setConseil(c);
      setPhase('resultat');
      parler(`${c.titre}. ${c.consigne}`);
      if (m) void enregistrer('Crescendo doux', { gainDb: Math.round(m.gainDb), deriveCents: Math.round(m.deriveCents), reussi: m.reussi ? 1 : 0 });
      return;
    }
    const r = evaluerNote(e.trames, midiVersHz(base!), TOLERANCE);
    const c: Conseil = r.verdict !== 'insuffisant' && r.stabiliteCents !== null
      ? {
          titre: r.stabiliteCents < 20 ? 'Ligne bien stable' : r.stabiliteCents < 40 ? 'Quelques variations' : 'La hauteur bouge entre les voyelles',
          constat: `Pendant les cinq voyelles, ta hauteur varie de ±${Math.round(r.stabiliteCents)} cents.`,
          consigne: r.stabiliteCents < 20 ? 'Garde cette continuité et refais-le un peu plus lentement.' : 'Change de voyelle sans changer de souffle, en bougeant surtout la langue et les lèvres.',
        }
      : conseiller(r);
    setConseil(c);
    setPhase('resultat');
    parler(`${c.titre}. ${c.consigne}`);
    if (r.verdict !== 'insuffisant') void enregistrer('Voyelles tenues', { stabiliteCents: Math.round(r.stabiliteCents ?? 0), ecartCents: Math.round(r.cents!), octaves: r.octaves });
  };

  const chanter = async (m: Mode) => {
    taire();
    modeVif.current = m;
    setMode(m);
    ecoute.current = null;
    const id = ++jeton.current;
    debut.current = Date.now();
    setMessage('');
    setPhase('demarrage');
    if (!(await micro.ouvrir())) return setPhase('accueil');
    setPhase('modele');
    await Promise.race([jouerModele(micro.contexte()!, midiVersHz(base!), 1.5), pause(2500)]);
    await pause(400);
    if (id !== jeton.current) return;
    setVoyelle(-1);
    ecoute.current = new EcouteNote(m === 'voyelles' ? VOYELLES.length * VOYELLE_S : CRESCENDO_S);
    setPhase('chante');
  };

  const guider = (e: ExerciceGuide) => {
    setExo(e);
    setMessage('');
    debut.current = Date.now();
    setPhase('guide');
    parler(e.etapes.join(' '));
  };

  const repondre = (i: number) => {
    const r = exo!.reponses[i]!;
    setConseil({ titre: r.gene ? 'On s’arrête là' : 'Merci', constat: r.texte, consigne: r.conseil });
    setPhase('reponse');
    parler(r.conseil);
    void enregistrer(exo!.titre, { autoEvaluation: r.texte, ...(r.gene ? { ressenti: 'gene' } : {}) });
  };

  const signalerGene = () => {
    void enregistrer('Crescendo doux', { ressenti: 'gene' });
    quitter();
    setMessage('C’est noté. Repose ta voix : le coach allège ta séance. Si la gêne dure plusieurs jours, consulte un médecin ou un phoniatre.');
  };

  const quitter = () => {
    taire();
    jeton.current++;
    ecoute.current = null;
    micro.arreter();
    setPhase('accueil');
  };

  return (
    <>
      <Entete titre="Placement vocal" intro={phase === 'accueil' ? 'Résonance, voyelles et articulation, avec tes propres sensations comme guide.' : undefined} />
      <CarteErreurMicro erreur={micro.erreur} />
      {message && <p class="message" role="status">{message}</p>}
      {phase === 'accueil' && (
        <>
          {EXERCICES_PLACEMENT.map((e) => (
            <button class="carte lien" key={e.id} onClick={() => guider(e)}><span class="texte"><h3>{e.titre}</h3><span class="discret">{e.but}</span></span></button>
          ))}
          <section class="carte" data-test="voyelles">
            <h2>Voyelles tenues</h2>
            <p>Enchaîne « i, é, a, o, ou » sur une seule note, sans reprendre d’air. L’application mesure si ta hauteur reste stable.</p>
            {base === null
              ? <a class="bouton" href="#/espace/justesse">D’abord, trouver ma note</a>
              : <div class="rangee"><button class="bouton principal" onClick={() => void chanter('voyelles')}>Commencer les voyelles</button></div>}
          </section>
          {base !== null && (
            <section class="carte" data-test="crescendo">
              <h2>Crescendo doux</h2>
              <p>Tiens « a » cinq secondes : commence tout doucement, puis laisse le son devenir plus plein, sans jamais pousser. L’application compare le volume du début et de la fin, et vérifie que la note ne bouge pas.</p>
              <p class="discret">Garde le téléphone à la même distance. Arrête-toi dès que ça tire.</p>
              <div class="rangee"><button class="bouton principal" onClick={() => void chanter('crescendo')}>Commencer le crescendo</button></div>
            </section>
          )}
          <p class="discret">La nasalité, la tension et le placement ne se mesurent pas de façon fiable avec un téléphone. Pour ces points, c’est toi qui évalues.</p>
        </>
      )}
      {phase === 'guide' && exo && (
        <section class="carte" data-test="guide">
          <h2>{exo.titre}</h2>
          <ol>{exo.etapes.map((t) => <li key={t}>{t}</li>)}</ol>
          <h3>{exo.question}</h3>
          {exo.reponses.map((r, i) => <button class="bouton large" key={r.texte} onClick={() => repondre(i)}>{r.texte}</button>)}
          <div class="rangee"><button class="bouton" onClick={quitter}>Quitter</button></div>
        </section>
      )}
      {phase === 'demarrage' && <section class="carte"><p role="status">Démarrage du micro…</p></section>}
      {phase === 'pause' && <CartePause raison={raison} reprendre={() => void chanter(mode)} arreter={quitter} />}
      {(phase === 'modele' || phase === 'chante') && (
        <section class="carte centre" data-test="exercice">
          <span class="sur-titre">{nomNote(base!)}</span>
          <h2>{phase === 'modele' ? 'Écoute la note…' : voyelle < 0 ? (mode === 'voyelles' ? 'À toi : commence par « i »' : 'À toi : « a » tout doux') : 'Garde la même note'}</h2>
          <div class="suite">{(mode === 'voyelles' ? VOYELLES : PALIERS).map((v, i) => <span key={v} class={phase === 'chante' && i === Math.max(0, voyelle) ? 'actif' : ''}>{v}</span>)}</div>
          <button class="bouton" onClick={quitter}>Arrêter</button>
        </section>
      )}
      {(phase === 'reponse' || phase === 'resultat') && conseil && (
        <section class="carte" data-test="resultat">
          <h2>{conseil.titre}</h2>
          <p>{conseil.constat}</p>
          <p>{conseil.consigne}</p>
          <div class="rangee">
            {phase === 'resultat' && <button class="bouton principal" onClick={() => void chanter(mode)}>Recommencer</button>}
            <button class="bouton" onClick={quitter}>Terminer</button>
            {phase === 'resultat' && mode === 'crescendo' && <button class="bouton" onClick={signalerGene}>Ça tire ou ça gêne</button>}
          </div>
        </section>
      )}
    </>
  );
}
