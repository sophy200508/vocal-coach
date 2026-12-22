import { useEffect, useState } from 'preact/hooks';
import { compterSeances, lireReglages } from '../../data/db';
import { PROGRAMME } from '../../coach/programme';

function estInstallee(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function Accueil() {
  const [prenom, setPrenom] = useState('');
  const [nbSeances, setNbSeances] = useState<number | null>(null);

  useEffect(() => {
    void lireReglages().then((r) => setPrenom(r.prenom));
    void compterSeances().then(setNbSeances);
  }, []);

  return (
    <>
      <section>
        <p class="sur-titre">Tableau de bord</p>
        <h1>{prenom ? `Bonjour ${prenom}` : 'Bonjour'}</h1>
        <p class="intro">Ton parcours de chant en huit semaines, à ton rythme et sans forcer.</p>
      </section>

      <a class="bouton principal" href="#/coach">Voir ma séance du jour</a>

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

      <section class="carte">
        <h2>Ton parcours</h2>
        <p>Tu avanceras selon tes résultats réels, pas seulement selon le calendrier.</p>
        <div>
          {PROGRAMME.map((b, i) => (
            <div class="etape" key={b.titre}>
              <div class="rail">
                <span class="pastille" />
                {i < PROGRAMME.length - 1 && <span class="fil" />}
              </div>
              <div class="contenu">
                <span class="quand">{b.semaines}</span>
                <h3>{b.titre}</h3>
                <ul>{b.objectifs.map((o) => <li key={o}>{o}</li>)}</ul>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
