// Placement : exercices guidés et auto-évaluation. Le micro ne permet pas de mesurer
// la nasalité ni la tension : les réponses viennent de l'utilisatrice, jamais de l'application.
export interface ExerciceGuide {
  id: string;
  titre: string;
  but: string;
  etapes: string[];
  question: string;
  reponses: { texte: string; conseil: string; gene?: boolean }[];
}

const GENE = { texte: 'Ça tire ou ça gêne', conseil: 'Arrête cet exercice et repose ta voix. Si la gêne dure plusieurs jours, consulte un médecin ou un phoniatre.', gene: true };

export const EXERCICES_PLACEMENT: ExerciceGuide[] = [
  {
    id: 'resonance', titre: 'Résonance « mmm »', but: 'Sentir où ta voix vibre.',
    etapes: ['Pose deux doigts sur tes lèvres et ton nez.', 'Fredonne « mmm » sur une note facile, lèvres à peine jointes, dents desserrées.', 'Ouvre doucement vers « mmma », en gardant la même sensation.'],
    question: 'Qu’as-tu senti ?',
    reponses: [
      { texte: 'Une vibration nette', conseil: 'C’est la sensation à retrouver. Cherche-la au début de tes phrases chantées.' },
      { texte: 'Presque rien', conseil: 'Chante un peu moins fort et desserre les dents. La vibration vient souvent quand on pousse moins.' },
      GENE,
    ],
  },
  {
    id: 'nez', titre: 'Test du nez pincé', but: 'Te faire une idée de l’air qui passe par ton nez.',
    etapes: ['Tiens un « a » confortable.', 'Pendant le son, pince ton nez une seconde, puis relâche.', 'Écoute si le son change au moment où tu pinces.'],
    question: 'Le son a-t-il changé ?',
    reponses: [
      { texte: 'Oui, nettement', conseil: 'De l’air passe peut-être par ton nez sur cette voyelle. Ce n’est pas un défaut en soi. Essaie de commencer par un bâillement léger, puis « ga, ga, ga » avant de refaire le test.' },
      { texte: 'Non ou à peine', conseil: 'Sur cette voyelle, le son semble passer surtout par la bouche. Refais le test sur « i » et « ou ».' },
      GENE,
    ],
  },
  {
    id: 'articulation', titre: 'Articulation', but: 'Des mots clairs avec une mâchoire souple.',
    etapes: ['Dis lentement « ma, mé, mi, mo, mou », en ouvrant bien.', 'Chante la même suite sur une seule note confortable.', 'Accélère un peu, sans serrer la mâchoire ni chanter plus fort.'],
    question: 'Comment était ta mâchoire ?',
    reponses: [
      { texte: 'Souple', conseil: 'Garde cette souplesse et essaie sur une phrase de ta chanson.' },
      { texte: 'Un peu serrée', conseil: 'Masse tes joues, laisse tomber la mâchoire, puis recommence plus lentement.' },
      GENE,
    ],
  },
];

export const VOYELLES = ['i', 'é', 'a', 'o', 'ou'];
