// Les espaces d'entraînement et de studio. Tant qu'un espace n'est pas développé et testé,
// l'interface affiche sa fiche descriptive, sans aucune commande factice.

export interface Espace {
  id: string;
  titre: string;
  groupe: 'entrainement' | 'studio';
  resume: string;
  mesure: string[];
  /** Ce que l'application ne prétendra pas mesurer. */
  limites: string[];
  /** Phase de développement qui rendra l'espace utilisable. */
  phase: number;
  disponible: boolean;
}

export const ESPACES: Espace[] = [
  {
    id: 'echauffement',
    titre: 'Échauffement',
    groupe: 'entrainement',
    resume: 'Préparer la voix en douceur avant chaque séance : souffle, lèvres, glissades légères.',
    mesure: ['Durée de chaque étape', 'Hauteur des glissades'],
    limites: ['L’application ne peut pas savoir si ta voix est « assez chaude » : c’est ton ressenti qui décide.'],
    phase: 5,
    disponible: false,
  },
  {
    id: 'justesse',
    titre: 'Justesse',
    groupe: 'entrainement',
    resume: 'Écouter une note, la chanter, voir tout de suite si tu es trop grave, juste ou trop aiguë.',
    mesure: ['Note chantée', 'Écart en cents avec la note visée', 'Stabilité de la tenue', 'Confiance de la détection'],
    limites: ['Si le signal est trop faible ou bruité, aucun score n’est donné.'],
    phase: 4,
    disponible: false,
  },
  {
    id: 'respiration',
    titre: 'Respiration',
    groupe: 'entrainement',
    resume: 'Allonger et régulariser l’expiration sur SSS, ZZZ et voyelles tenues.',
    mesure: ['Durée de l’expiration', 'Régularité du volume quand le signal le permet'],
    limites: ['Aucune mesure de capacité pulmonaire : un téléphone ne le permet pas.'],
    phase: 5,
    disponible: false,
  },
  {
    id: 'placement',
    titre: 'Placement vocal',
    groupe: 'entrainement',
    resume: 'Exercices guidés de résonance, de voyelles et d’articulation, avec auto-évaluation.',
    mesure: ['Stabilité de la hauteur', 'Justesse pendant les voyelles'],
    limites: ['Nasalité, tension et placement ne sont pas mesurables de façon fiable au micro : tu t’évalues avec des repères simples.'],
    phase: 7,
    disponible: false,
  },
  {
    id: 'etendue',
    titre: 'Notes graves et aiguës',
    groupe: 'entrainement',
    resume: 'Repérer tes notes confortables puis élargir doucement, sans jamais forcer.',
    mesure: ['Note la plus grave et la plus aiguë réellement détectées', 'Zone confortable', 'Hauteur des glissandos'],
    limites: ['L’application ne détecte pas la tension : au moindre inconfort, on s’arrête.'],
    phase: 5,
    disponible: false,
  },
  {
    id: 'styles',
    titre: 'Entraînement par style',
    groupe: 'entrainement',
    resume: 'Exercices techniques typiques de différents styles, sans chanson protégée.',
    mesure: ['Justesse et stabilité sur des motifs mélodiques'],
    limites: ['Un score d’exercice ne juge pas ta qualité artistique.'],
    phase: 7,
    disponible: false,
  },
  {
    id: 'chansons',
    titre: 'Mes chansons',
    groupe: 'studio',
    resume: 'Tes propres chansons : textes, notes de travail, prises associées et fichiers importés.',
    mesure: ['Courbe de hauteur de chaque prise'],
    limites: ['Aucun titre du commerce n’est fourni par l’application.'],
    phase: 6,
    disponible: false,
  },
  {
    id: 'enregistrements',
    titre: 'Mes enregistrements',
    groupe: 'studio',
    resume: 'Enregistrer, réécouter, analyser et comparer tes prises. Tout reste sur ton iPhone.',
    mesure: ['Courbe de hauteur après enregistrement', 'Comparaison entre prises'],
    limites: ['Les enregistrements ne sont jamais envoyés sur Internet.'],
    phase: 6,
    disponible: false,
  },
];

export const espaceParId = (id: string): Espace | undefined => ESPACES.find((e) => e.id === id);
