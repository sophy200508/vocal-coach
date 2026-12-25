import { useEffect, useState } from 'preact/hooks';
import { compterSeances, lireReglages } from '../../data/db';
import { lireParcours } from '../../data/parcours';
import type { EtatParcours } from '../../coach/programme';
import { Parcours } from '../Parcours';

function estInstallee(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function Accueil() {
  const [prenom, setPrenom] = useState('');
  const [parcours, setParcours] = useState<EtatParcours | null>(null);
  const [nbSeances, setNbSeances] = useState<number | null>(null);

  useEffect(() => {
    void lireReglages().then((r) => setPrenom(r.prenom));
    void compterSeances().then(setNbSeances);
    void lireParcours().then(setParcours);
  }, []);

  return (
    <>
      <section>
        <p class="sur-titre">Tableau de bord</p>
        <h1>{prenom ? `Bonjour ${prenom}` : 'Bonjour'}</h1>
        <p class="intro">Ton parcours de chant en huit semaines, à ton rythme et sans forcer.</p>
      </section>

      <a class="bouton principal" href="#/coach">Voir ma séance du jour</a>
      <a class="bouton" href="#/espace/chanter">Chanter une chanson</a>

      <section class="carte" data-test="etat-seances">
        <h3>Tes séances</h3>
        {nbSeances === null ? (
          <p>Lecture des données…</p>
        ) : nbSeances === 0 ? (
          <p>Aucune séance enregistrée pour l’instant. Commence par l’exercice de justesse, dans l’onglet Exercices.</p>
        ) : (
          <>
            <span class="chiffre">{nbSeances}</span>
            <p>{nbSeances > 1 ? 'séances enregistrées' : 'séance enregistrée'} sur cet appareil.</p>
          </>
        )}
      </section>

      {!estInstallee() && (
        <section class="carte" data-test="aide-installation">
          <h3>Installer sur l’iPhone</h3>
          <p>Dans Safari : touche Partager, puis « Sur l’écran d’accueil ». L’application s’ouvrira en plein écran et tes données seront mieux protégées.</p>
        </section>
      )}

      {parcours && <Parcours etat={parcours} />}
    </>
  );
}
