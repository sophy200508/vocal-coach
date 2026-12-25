import { useEffect, useRef, useState } from 'preact/hooks';
import { extremes, type Extremes } from '../../audio/pitch/etendue';
import { hzVersMidi, midiVersHz, nomNote } from '../../audio/pitch/notes';
import { LissageMedian } from '../../audio/pitch/stats';
import { EcouteNote, evaluerNote, type ResultatNote } from '../../audio/pitch/tenue';
import type { Trame } from '../../audio/pitch/types';
import { jouerModele } from '../../audio/synth/ton';
import { apresGlissando, apresPalier, palier, PALIERS_MAX, type Ressenti, type Sens } from '../../coach/etendue';
import { conseiller } from '../../coach/justesse';
import { typeVoix } from '../../coach/typeVoix';
import { parler, taire } from '../../coach/voix';
import { ajouterSeance, ecrireReglages, lireReglages } from '../../data/db';
import type { Etendue } from '../../data/models';
import { CarteErreurMicro, CartePause, Entete, nouvelId, pause } from '../commun';
import { useMicro } from '../useMicro';

type Phase = 'accueil' | 'demarrage' | 'glissando' | 'modele' | 'chante' | 'ressenti' | 'rate' | 'stop' | 'pause';

const TOLERANCE = 50;
const DUREE_GLISSANDO_S = 8;

function TypeVoix({ e }: { e: Etendue }) {
  const t = typeVoix(e);
  return (
    <p data-test="type-voix">{t ? `Tes notes ressemblent le plus à celles d’une voix de ${t.join(' ou de ')}. C’est une indication : le timbre compte aussi, et ton étendue va changer avec l’entraînement.`
      : 'Il faut au moins une octave détectée pour comparer ta voix aux types habituels (basse, ténor, alto, soprano).'}</p>
  );
}

export function EtendueVocale() {
  const [phase, setPhase] = useState<Phase>('accueil');
  const [zone, setZone] = useState<Etendue | null>(null);
  const [sens, setSens] = useState<Sens | null>(null); // null = glissando
  const [cible, setCible] = useState(0);
  const [reussis, setReussis] = useState(0);
  const [trouve, setTrouve] = useState<Extremes | null>(null);
  const [resultat, setResultat] = useState<ResultatNote | null>(null);
  const [direct, setDirect] = useState<number | null>(null);
  const [progres, setProgres] = useState(0);
  const [message, setMessage] = useState('');
  const [raison, setRaison] = useState('');
  const jeton = useRef(0);
  const debut = useRef(0);
  const lissage = useRef(new LissageMedian(5));
  const ecoute = useRef<{ note: EcouteNote; fin: (t: Trame[]) => void } | null>(null);
  const relancer = useRef<() => void>(() => undefined);

  useEffect(() => {
    void lireReglages().then((r) => setZone(r.etendue ?? null));
    return () => void jeton.current++;
  }, []);

  const annuler = () => {
    taire();
    jeton.current++;
    ecoute.current = null;
  };

  const micro = useMicro(
    (trames) => {
      for (const t of trames) {
        const e = ecoute.current;
        if (!e) return;
        const etat = e.note.ajouter(t);
        const hz = lissage.current.ajouter(t);
        if (Math.round(t.t * 50) % 4 === 0) {
          setDirect(hz === null ? null : hzVersMidi(hz));
          const d = e.note.trames[0]?.t;
          setProgres(d === undefined ? 0 : Math.min(1, (t.t - d) / e.note.dureeS));
        }
        if (etat === 'fini' || etat === 'rien') {
          ecoute.current = null;
          e.fin(e.note.trames);
        }
      }
    },
    (r) => {
      if (phase === 'ressenti' || phase === 'rate') return; // réparé au palier suivant
      annuler();
      setRaison(r);
      setPhase('pause');
    },
  );

  const ecouter = (dureeS: number, fin: (t: Trame[]) => void) => {
    lissage.current.vider();
    setDirect(null);
    setProgres(0);
    ecoute.current = { note: new EcouteNote(dureeS), fin };
  };

  const quitter = () => {
    annuler();
    micro.arreter();
    setPhase('accueil');
  };

  const sauver = async (e: Etendue, exercice: string, ressenti: Ressenti) => {
    setZone(e);
    try {
      await ecrireReglages({ ...(await lireReglages()), etendue: e });
      await ajouterSeance({
        id: nouvelId(),
        date: new Date().toISOString(),
        espace: 'etendue',
        exercice,
        dureeS: Math.round((Date.now() - debut.current) / 1000),
        mesures: { zone: `${nomNote(e.graveConf)} → ${nomNote(e.aiguConf)}`, ...e, ressenti },
      });
    } catch {
      setMessage('Ce résultat n’a pas pu être enregistré sur l’appareil.');
    }
  };

  const glissando = async () => {
    annuler();
    setMessage('');
    setSens(null);
    setPhase('demarrage');
    debut.current = Date.now();
    if (!(await micro.ouvrir())) return setPhase('accueil');
    relancer.current = () => void glissando();
    setPhase('glissando');
    ecouter(DUREE_GLISSANDO_S, (trames) => {
      micro.arreter();
      const x = extremes(trames);
      if (!x) {
        setMessage('Je n’ai pas entendu de glissade assez nette. Recommence sur « ou », lentement et sans forcer.');
        return setPhase('accueil');
      }
      setTrouve(x);
      setPhase('ressenti');
    });
  };

  const jouerPalier = async (midi: number) => {
    annuler();
    const id = jeton.current;
    relancer.current = () => void jouerPalier(midi);
    setCible(midi);
    setPhase('modele');
    if (!(await micro.pret())) return setPhase('accueil');
    if (id !== jeton.current) return;
    const ctx = micro.contexte();
    if (!ctx) return;
    const hz = midiVersHz(midi);
    await Promise.race([jouerModele(ctx, hz, 1.5), pause(2500)]);
    await pause(400);
    if (id !== jeton.current) return;
    setPhase('chante');
    ecouter(3, (trames) => {
      const r = evaluerNote(trames, hz, TOLERANCE);
      setResultat(r);
      setPhase(r.verdict === 'juste' ? 'ressenti' : 'rate');
      parler(r.verdict === 'juste' ? 'Note juste. Comment c’était ?' : `${conseiller(r).titre}. Réessaie une fois si c’est confortable, sinon arrête-toi là.`);
    });
  };

  const commencerPaliers = async (s: Sens) => {
    const m = zone && palier(zone, s);
    if (!m) return setMessage('Tu as atteint la limite prévue pour cet exercice.');
    setMessage('');
    setSens(s);
    setReussis(0);
    setPhase('demarrage');
    debut.current = Date.now();
    if (await micro.ouvrir()) void jouerPalier(m);
    else setPhase('accueil');
  };

  const repondre = (r: Ressenti) => {
    if (sens === null) {
      const e = apresGlissando(zone, trouve!, r);
      void sauver(e, 'Glissando', r);
      setMessage(r === 'facile' ? 'Zone confortable mise à jour.' : 'Notes extrêmes enregistrées. Ta zone confortable ne change pas, puisque ce n’était pas facile.');
      return setPhase(r === 'gene' ? 'stop' : 'accueil');
    }
    const e = apresPalier(zone!, sens, cible, true, r);
    void sauver(e, sens === 'aigu' ? 'Palier aigu' : 'Palier grave', r);
    const suivant = palier(e, sens);
    const n = reussis + 1;
    setReussis(n);
    if (r === 'facile' && n < PALIERS_MAX && suivant !== null) return void jouerPalier(suivant);
    micro.arreter();
    setMessage(r === 'facile' ? `${n} palier(s) gagné(s). C’est assez pour cette séance : ta voix progresse en se reposant.` : 'On s’arrête ici. Ta zone confortable reste celle d’avant, on réessaiera un autre jour.');
    setPhase(r === 'gene' ? 'stop' : 'accueil');
  };

  const conseil = resultat && conseiller(resultat);

  return (
    <>
      <Entete titre="Notes graves et aiguës" intro={phase === 'accueil' ? 'Élargir ta voix demi-ton par demi-ton, sans jamais pousser.' : undefined} />
      <CarteErreurMicro erreur={micro.erreur} />
      {message && <p class="message" role="status" data-test="message">{message}</p>}

      {phase === 'accueil' && (
        <>
          <section class="carte" data-test="zone">
            <h2>Ta voix aujourd’hui</h2>
            {zone ? (
              <>
                <p>Zone confortable</p>
                <span class="chiffre">{nomNote(zone.graveConf)} → {nomNote(zone.aiguConf)}</span>
                <p>Notes extrêmes détectées : {nomNote(zone.graveObs)} → {nomNote(zone.aiguObs)}</p>
              </>
            ) : <p>Pas encore mesurée. Commence par une glissade.</p>}
            {zone && <TypeVoix e={zone} />}
            <p class="discret">Échauffe-toi avant. Au moindre inconfort, arrête : l’application ne peut pas sentir une tension à ta place.</p>
          </section>
          <section class="carte">
            <h2>Glissade</h2>
            <p>Sur « ou », pars d’une note facile, descends lentement vers le grave, puis remonte vers l’aigu. Tu as huit secondes. Reste douce, même en haut.</p>
            <div class="rangee"><button class={zone ? 'bouton' : 'bouton principal'} onClick={() => void glissando()}>Faire une glissade</button></div>
          </section>
          {zone && (
            <section class="carte" data-test="paliers">
              <h2>Paliers</h2>
              <p>Une note modèle juste au bord de ta zone. Si elle est juste et facile, ta zone s’élargit d’un demi-ton. Trois paliers au maximum par séance.</p>
              <div class="rangee">
                <button class="bouton principal" onClick={() => void commencerPaliers('aigu')}>Vers les aigus</button>
                <button class="bouton" onClick={() => void commencerPaliers('grave')}>Vers les graves</button>
              </div>
            </section>
          )}
        </>
      )}

      {phase === 'demarrage' && <section class="carte"><p role="status">Démarrage du micro…</p></section>}
      {phase === 'pause' && <CartePause raison={raison} reprendre={() => void micro.reprendre().then((ok) => (ok ? relancer.current() : setPhase('accueil')))} arreter={quitter} />}

      {(phase === 'glissando' || phase === 'modele' || phase === 'chante') && (
        <section class="carte centre" data-test="exercice">
          {sens !== null && <span class="sur-titre">Palier {reussis + 1} · {nomNote(cible)}</span>}
          <h2>{phase === 'modele' ? 'Écoute…' : phase === 'chante' ? 'À toi, en douceur' : 'Glisse sur « ou »'}</h2>
          <span class="note" data-test="note">{phase === 'modele' || direct === null ? '—' : nomNote(direct)}</span>
          <div class="barre"><span style={`width:${phase === 'modele' ? 0 : Math.round(progres * 100)}%`} /></div>
          <p>{phase === 'glissando' ? 'Vers le grave, puis vers l’aigu.' : 'Pas plus fort que ta voix parlée.'}</p>
          <button class="bouton" onClick={quitter}>Arrêter</button>
        </section>
      )}

      {phase === 'ressenti' && (
        <section class="carte" data-test="ressenti">
          {sens === null
            ? <p>Notes détectées : <strong>{nomNote(trouve!.grave)} → {nomNote(trouve!.aigu)}</strong></p>
            : <p>Note juste : <strong>{nomNote(cible)}</strong></p>}
          <h2>Comment c’était ?</h2>
          <button class="bouton large" onClick={() => repondre('facile')}>Facile</button>
          <button class="bouton large" onClick={() => repondre('serre')}>Un peu serré</button>
          <button class="bouton large" onClick={() => repondre('gene')}>Gêne ou douleur</button>
        </section>
      )}

      {phase === 'rate' && conseil && (
        <section class="carte" data-test="rate">
          <span class="sur-titre">{nomNote(cible)}</span>
          <h2>{conseil.titre}</h2>
          <p>{conseil.constat}</p>
          <p>Ta zone ne change pas. Réessaie une fois si c’est confortable, sinon arrête-toi là.</p>
          <div class="rangee">
            <button class="bouton" onClick={() => void jouerPalier(cible)}>Réessayer</button>
            <button class="bouton principal" onClick={quitter}>Arrêter là</button>
          </div>
        </section>
      )}

      {phase === 'stop' && (
        <section class="carte" data-test="stop" role="alert">
          <h2>On arrête pour aujourd’hui</h2>
          <p>Repose ta voix et bois un peu d’eau. Si la gêne dure plusieurs jours ou si ta voix reste enrouée, consulte un médecin ou un phoniatre.</p>
          <div class="rangee"><button class="bouton principal" onClick={quitter}>D’accord</button></div>
        </section>
      )}
    </>
  );
}
