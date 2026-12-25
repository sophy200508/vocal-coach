import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { useChemin } from './routeur';
import { Icone } from './ui/icones';
import { Accueil } from './ui/screens/Accueil';
import { Coach } from './ui/screens/Coach';
import { Groupe } from './ui/screens/Groupe';
import { taire, reglerVoix } from './coach/voix';
import { lireReglages } from './data/db';
import { Progression } from './ui/screens/Progression';
import { Parametres } from './ui/screens/Parametres';
import { Direct } from './ui/screens/Direct';
import { Justesse } from './ui/screens/Justesse';
import { Respiration } from './ui/screens/Respiration';
import { EtendueVocale } from './ui/screens/EtendueVocale';
import { Echauffement } from './ui/screens/Echauffement';
import { Enregistrements } from './ui/screens/Enregistrements';
import { Chansons } from './ui/screens/Chansons';
import { Chanter } from './ui/screens/Chanter';
import { Placement } from './ui/screens/Placement';
import { Oreille } from './ui/screens/Oreille';
import { Styles } from './ui/screens/Styles';
import { Vocalises } from './ui/screens/Vocalises';
import { Miroir } from './ui/screens/Miroir';

const ONGLETS = [
  { chemin: '/', nom: 'Accueil', icone: Icone.accueil },
  { chemin: '/coach', nom: 'Coach', icone: Icone.coach },
  { chemin: '/entrainement', nom: 'Exercices', icone: Icone.entrainement },
  { chemin: '/studio', nom: 'Studio', icone: Icone.studio },
  { chemin: '/progression', nom: 'Progrès', icone: Icone.progression },
];

function ongletActif(chemin: string): string {
  if (chemin === '/direct') return '/entrainement';
  if (chemin.startsWith('/espace/')) {
    const id = chemin.split('/')[2];
    return id === 'chanter' || id === 'chansons' || id === 'enregistrements' ? '/studio' : '/entrainement';
  }
  return chemin;
}

function Ecran({ chemin }: { chemin: string }) {
  if (chemin === '/') return <Accueil />;
  if (chemin === '/coach') return <Coach />;
  if (chemin === '/entrainement') return <Groupe groupe="entrainement" />;
  if (chemin === '/studio') return <Groupe groupe="studio" />;
  if (chemin === '/progression') return <Progression />;
  if (chemin === '/parametres') return <Parametres />;
  if (chemin === '/direct') return <Direct />;
  if (chemin === '/espace/justesse') return <Justesse />;
  if (chemin === '/espace/respiration') return <Respiration />;
  if (chemin === '/espace/etendue') return <EtendueVocale />;
  if (chemin.startsWith('/espace/enregistrements')) return <Enregistrements id={chemin.split('/')[3] ?? null} />;
  if (chemin.startsWith('/espace/chanter')) return <Chanter id={chemin.split('/')[3] ?? null} />;
  if (chemin.startsWith('/espace/chansons')) return <Chansons id={chemin.split('/')[3] ?? null} />;
  if (chemin === '/espace/echauffement') return <Echauffement />;
  if (chemin === '/espace/placement') return <Placement />;
  if (chemin === '/espace/miroir') return <Miroir />;
  if (chemin === '/espace/oreille') return <Oreille />;
  if (chemin === '/espace/vocalises') return <Vocalises />;
  if (chemin === '/espace/styles') return <Styles />;
  return (
    <div class="carte">
      <h2>Page introuvable</h2>
      <a class="bouton" href="#/">Revenir à l’accueil</a>
    </div>
  );
}

export function App() {
  const chemin = useChemin();
  const actif = ongletActif(chemin);
  const [majPrete, setMajPrete] = useState<null | (() => void)>(null);

  useEffect(() => taire(), [chemin]); // la voix ne suit pas d'un écran à l'autre
  useEffect(() => void lireReglages().then((r) => reglerVoix(r.voix ?? true)), []);

  useEffect(() => {
    const appliquer = registerSW({
      onNeedRefresh: () => setMajPrete(() => () => void appliquer(true)),
    });
  }, []);

  return (
    <>
      <header class="entete">
        <span class="marque">Vocal Coach</span>
        <a class="bouton-icone" href="#/parametres" aria-label="Paramètres" aria-current={chemin === '/parametres' ? 'page' : undefined}>
          <Icone.reglages />
        </a>
      </header>
      <main>
        <Ecran chemin={chemin} />
      </main>
      {majPrete && (
        <div class="bandeau" role="status">
          <span>Une nouvelle version est prête.</span>
          <button class="bouton principal" onClick={majPrete}>Mettre à jour</button>
        </div>
      )}
      <nav class="onglets" aria-label="Navigation principale">
        {ONGLETS.map((o) => (
          <a key={o.chemin} href={`#${o.chemin}`} aria-current={actif === o.chemin ? 'page' : undefined}>
            <o.icone />
            {o.nom}
          </a>
        ))}
      </nav>
    </>
  );
}
