import { useEffect, useRef, useState } from 'preact/hooks';
import { echauffementDuJour } from '../../coach/echauffement';
import { parler, taire } from '../../coach/voix';
import { ajouterSeance } from '../../data/db';
import { Entete, nouvelId } from '../commun';
import { useEcranAllume } from '../useMicro';

export function Echauffement() {
  const [etapes] = useState(() => echauffementDuJour());
  const totalMin = Math.round(etapes.reduce((a, e) => a + e.dureeS, 0) / 60);
  const [index, setIndex] = useState<number | null>(null);
  const [reste, setReste] = useState(0);
  const [enPause, setEnPause] = useState(false);
  const [fini, setFini] = useState(false);
  const [message, setMessage] = useState('');
  const resteMs = useRef(0);
  const pratiqueMs = useRef(0);
  const completes = useRef(0);

  const etape = index === null ? null : etapes[index]!;
  const enCours = etape !== null && !enPause;
  useEcranAllume(enCours);

  const aller = (i: number) => {
    if (i >= etapes.length) {
      parler('Échauffement terminé. Comment est ta voix ?');
      setIndex(null);
      return setFini(true);
    }
    resteMs.current = etapes[i]!.dureeS * 1000;
    setReste(etapes[i]!.dureeS);
    setEnPause(false);
    setIndex(i);
    parler(`${etapes[i]!.titre}. ${etapes[i]!.consigne}`);
  };

  useEffect(() => {
    if (!enCours) return;
    let avant = Date.now();
    const minuterie = setInterval(() => {
      const maintenant = Date.now();
      const ecoule = Math.min(maintenant - avant, 1000, resteMs.current);
      avant = maintenant; // écart plafonné à 1 s : une mise en veille ne compte pas
      resteMs.current -= ecoule;
      pratiqueMs.current += ecoule;
      setReste(Math.ceil(resteMs.current / 1000));
      if (resteMs.current <= 0) {
        clearInterval(minuterie);
        completes.current++;
        aller(index! + 1);
      }
    }, 200);
    return () => clearInterval(minuterie);
  }, [index, enPause]);

  const commencer = () => {
    pratiqueMs.current = 0;
    completes.current = 0;
    setMessage('');
    aller(0);
  };

  const repondre = async (ressenti: 'detendue' | 'fatiguee') => {
    setFini(false);
    setMessage(ressenti === 'detendue' ? 'Bien. Tu peux passer à un exercice.' : 'Laisse ta voix se reposer aujourd’hui, ou limite-toi à la respiration guidée.');
    if (completes.current === 0) return; // tout a été passé : rien à enregistrer
    try {
      await ajouterSeance({
        id: nouvelId(), date: new Date().toISOString(), espace: 'echauffement', exercice: 'Échauffement',
        dureeS: Math.round(pratiqueMs.current / 1000), mesures: { etapesCompletes: completes.current, etapesTotal: etapes.length, ressenti },
      });
    } catch {
      setMessage('L’échauffement n’a pas pu être enregistré sur l’appareil.');
    }
  };

  return (
    <>
      <Entete titre="Échauffement" intro={etape || fini ? undefined : `${etapes.length} étapes douces, environ ${totalMin} minutes. Il change chaque jour.`} />
      {message && <p class="message" role="status" data-test="message">{message}</p>}
      {!etape && !fini && (
        <section class="carte">
          <ul>{etapes.map((e) => <li key={e.titre}>{e.titre} · {e.dureeS} s</li>)}</ul>
          <p>Le micro n’est pas utilisé ici. Rien ne doit tirer ni faire mal.</p>
          <div class="rangee"><button class="bouton principal" onClick={commencer}>Commencer</button></div>
        </section>
      )}
      {etape && (
        <section class="carte centre" data-test="etape">
          <span class="sur-titre">Étape {index! + 1} sur {etapes.length}</span>
          <h2>{etape.titre}</h2>
          <span class="chiffre" data-test="reste">{reste} s</span>
          <div class="barre"><span style={`width:${100 - (reste / etape.dureeS) * 100}%`} /></div>
          <p>{etape.consigne}</p>
          <div class="rangee">
            <button class="bouton principal" onClick={() => setEnPause(!enPause)}>{enPause ? 'Continuer' : 'Pause'}</button>
            <button class="bouton" onClick={() => aller(index! + 1)}>Passer</button>
            <button class="bouton" onClick={() => { taire(); setIndex(null); }}>Arrêter</button>
          </div>
        </section>
      )}
      {fini && (
        <section class="carte" data-test="fini">
          <h2>Comment est ta voix ?</h2>
          <button class="bouton large" onClick={() => void repondre('detendue')}>Détendue</button>
          <button class="bouton large" onClick={() => void repondre('fatiguee')}>Fatiguée ou gênée</button>
        </section>
      )}
    </>
  );
}
