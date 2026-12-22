import { useEffect, useRef, useState } from 'preact/hooks';
import { EcouteSouffle, mesurerSouffle, type EtatSouffle } from '../../audio/breath/souffle';
import { bonSon, conseillerSouffle, objectif, SONS, type Son } from '../../coach/souffle';
import type { Conseil } from '../../coach/justesse';
import { parler, taire } from '../../coach/voix';
import { ajouterSeance, listerSeances } from '../../data/db';
import type { Seance } from '../../data/models';
import { CarteErreurMicro, CartePause, Entete, formatDate, nouvelId, resumeSeance, secondes } from '../commun';
import { useEcranAllume, useMicro } from '../useMicro';

const INSPIRE_S = 4;
const EXPIRE_S = 6;
const CYCLES = 5;
const TOTAL_S = (INSPIRE_S + EXPIRE_S) * CYCLES;

type Phase = 'accueil' | 'guidee' | 'demarrage' | 'mesure' | 'resultat' | 'pause';

export function Respiration() {
  const [phase, setPhase] = useState<Phase>('accueil');
  const [seances, setSeances] = useState<Seance[]>([]);
  const [son, setSon] = useState<Son>('SSS');
  const [cible, setCible] = useState<number | null>(null);
  const [etat, setEtat] = useState<EtatSouffle>('calibrage');
  const [duree, setDuree] = useState(0);
  const [conseil, setConseil] = useState<Conseil | null>(null);
  const [message, setMessage] = useState('');
  const [raison, setRaison] = useState('');
  const [ecoule, setEcoule] = useState(0);
  const ecoute = useRef<EcouteSouffle | null>(null);

  const charger = async () => setSeances((await listerSeances()).filter((s) => s.espace === 'respiration'));
  useEffect(() => void charger(), []);

  const enregistrer = async (s: Omit<Seance, 'id' | 'date' | 'espace'>) => {
    try {
      await ajouterSeance({ id: nouvelId(), date: new Date().toISOString(), espace: 'respiration', ...s });
      await charger();
    } catch {
      setMessage('Cet essai n’a pas pu être enregistré sur l’appareil.');
    }
  };

  // Respiration guidée : simple minuterie, sans micro.
  useEcranAllume(phase === 'guidee');
  useEffect(() => {
    if (phase !== 'guidee') return;
    let avant = Date.now();
    let s = 0;
    setEcoule(0);
    const minuterie = setInterval(() => {
      const maintenant = Date.now();
      s += Math.min(1, (maintenant - avant) / 1000); // une mise en veille ne compte pas comme de la pratique
      avant = maintenant;
      setEcoule(s);
      if (s >= TOTAL_S) {
        clearInterval(minuterie);
        setMessage('Respiration guidée terminée. Reprends un souffle normal.');
        setPhase('accueil');
        void enregistrer({ exercice: 'Respiration guidée', dureeS: TOTAL_S, mesures: { cycles: CYCLES } });
      }
    }, 100);
    return () => clearInterval(minuterie);
  }, [phase]);

  const micro = useMicro(
    (trames) => {
      for (const t of trames) {
        const e = ecoute.current;
        if (!e) return;
        const nouvel = e.ajouter(t);
        setEtat(nouvel);
        setDuree(Math.floor(e.dureeS * 10) / 10);
        if (nouvel === 'fini' || nouvel === 'rien' || nouvel === 'bruyant') {
          ecoute.current = null;
          finir(e, nouvel);
        }
      }
    },
    (r) => {
      ecoute.current = null;
      if (phase !== 'mesure' && phase !== 'demarrage') return;
      setRaison(r);
      setPhase('pause');
    },
  );

  const finir = (e: EcouteSouffle, fin: EtatSouffle) => {
    micro.arreter();
    setPhase('resultat');
    const m = fin === 'fini' ? mesurerSouffle(e.trames, e.bruitDb) : null;
    if (!m) {
      setConseil(fin === 'bruyant'
        ? { titre: 'Pièce trop bruyante', constat: 'Le bruit de fond est trop fort pour mesurer ton souffle.', consigne: 'Éloigne-toi du bruit ou coupe-le, puis recommence.' }
        : { titre: 'Je n’ai rien entendu', constat: 'Aucun son assez net n’a été capté, donc il n’y a pas de résultat.', consigne: 'Place le téléphone à 15 ou 20 cm de ta bouche et recommence.' });
      return;
    }
    const c = conseillerSouffle(son, m, cible);
    setConseil(c);
    parler(`${c.titre}. ${c.consigne}`);
    if (!bonSon(son, m)) return;
    const arrondi = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);
    void enregistrer({
      exercice: son,
      dureeS: Math.round(m.dureeS),
      mesures: { expirationS: arrondi(m.dureeS), variationDb: arrondi(m.variationDb), penteDb: arrondi(m.penteDb), objectifS: cible },
    });
  };

  const ecouter = () => {
    setEtat('calibrage');
    setDuree(0);
    setConseil(null);
    ecoute.current = new EcouteSouffle();
    setPhase('mesure');
  };

  const mesurer = async (s: Son) => {
    taire();
    setMessage('');
    setSon(s);
    setCible(objectif(s, seances));
    setPhase('demarrage');
    if (await micro.ouvrir()) ecouter();
    else setPhase('accueil');
  };

  const reprendre = async () => {
    if (await micro.reprendre()) ecouter();
    else setPhase('accueil');
  };

  const quitter = () => {
    ecoute.current = null;
    micro.arreter();
    setPhase('accueil');
  };

  const dansCycle = ecoule % (INSPIRE_S + EXPIRE_S);
  const inspire = dansCycle < INSPIRE_S;
  const taille = inspire ? dansCycle / INSPIRE_S : 1 - (dansCycle - INSPIRE_S) / EXPIRE_S;

  return (
    <>
      <Entete titre="Respiration" intro={phase === 'accueil' ? 'Un souffle régulier avant un souffle long.' : undefined} />
      <CarteErreurMicro erreur={micro.erreur} />
      {message && <p class="message" role="status" data-test="message">{message}</p>}

      {phase === 'accueil' && (
        <>
          <section class="carte">
            <h2>Respiration guidée</h2>
            <p>Cinq respirations lentes, moins d’une minute. Laisse ton ventre et tes côtes s’ouvrir, épaules basses.</p>
            <div class="rangee"><button class="bouton principal" onClick={() => { setMessage(''); setPhase('guidee'); }}>Respirer avec le guide</button></div>
          </section>
          <section class="carte" data-test="sons">
            <h2>Mesurer mon souffle</h2>
            <p>Inspire sans bruit, tiens le son le plus régulièrement possible, et arrête-toi avant de manquer d’air. Si la tête te tourne, fais une pause.</p>
            {(Object.keys(SONS) as Son[]).map((s) => {
              const o = objectif(s, seances);
              return (
                <button class="bouton large" key={s} onClick={() => void mesurer(s)}>
                  <span>{SONS[s].titre}</span>
                  <span class="discret">{o === null ? 'première mesure' : `objectif ${o} s`}</span>
                </button>
              );
            })}
            <p class="discret">L’application mesure la durée et la régularité du son, pas ta capacité pulmonaire.</p>
          </section>
          <section class="carte" data-test="historique">
            <h2>Tes derniers essais</h2>
            {seances.length === 0 ? <p>Aucun essai pour l’instant.</p> : (
              <ul>
                {seances.slice(-6).reverse().map((s) => <li key={s.id}>{formatDate.format(new Date(s.date))} · {s.exercice} · {resumeSeance(s)}</li>)}
              </ul>
            )}
          </section>
        </>
      )}

      {phase === 'guidee' && (
        <section class="carte centre" data-test="guidee">
          <div class="bulle"><span style={`transform:scale(${0.35 + 0.65 * taille})`} /></div>
          <h2>{inspire ? 'Inspire par le nez' : 'Expire doucement'}</h2>
          <p>Respiration {Math.min(CYCLES, Math.floor(ecoule / (INSPIRE_S + EXPIRE_S)) + 1)} sur {CYCLES}</p>
          <button class="bouton" onClick={() => setPhase('accueil')}>Arrêter</button>
        </section>
      )}

      {phase === 'demarrage' && <section class="carte"><p role="status">Démarrage du micro…</p></section>}
      {phase === 'pause' && <CartePause raison={raison} reprendre={() => void reprendre()} arreter={quitter} />}

      {phase === 'mesure' && (
        <section class="carte centre" data-test="mesure">
          <span class="sur-titre">{SONS[son].titre}{cible !== null && ` · objectif ${cible} s`}</span>
          <h2>{etat === 'calibrage' ? 'Silence, j’écoute la pièce…' : etat === 'attente' ? 'Inspire sans bruit, puis à toi' : 'Continue, bien régulier'}</h2>
          <span class="chiffre" data-test="chrono">{secondes(duree)}</span>
          {cible !== null && <div class="barre"><span style={`width:${Math.min(100, Math.round((duree / cible) * 100))}%`} /></div>}
          <p>{SONS[son].consigne}</p>
          <button class="bouton" onClick={quitter}>Arrêter</button>
        </section>
      )}

      {phase === 'resultat' && conseil && (
        <section class="carte" data-test="resultat">
          <span class="sur-titre">{SONS[son].titre}</span>
          <h2>{conseil.titre}</h2>
          <p>{conseil.constat}</p>
          <p>{conseil.consigne}</p>
          <div class="rangee">
            <button class="bouton principal" onClick={() => void mesurer(son)}>Recommencer</button>
            <button class="bouton" onClick={quitter}>Terminer</button>
          </div>
        </section>
      )}
    </>
  );
}
