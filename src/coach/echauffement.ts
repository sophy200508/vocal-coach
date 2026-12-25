export interface Etape {
  titre: string;
  consigne: string;
  dureeS: number;
}

/** Une variante par étape et par jour. L'ordre reste le même : corps, souffle, vibration, résonance, passage grave-aigu. */
const VARIANTES: Etape[][] = [
  [
    { titre: 'Relâcher', consigne: 'Roule doucement les épaules, puis laisse tomber la mâchoire et masse tes joues.', dureeS: 40 },
    { titre: 'Bâiller', consigne: 'Bâille largement deux ou trois fois, puis étire doucement la nuque d’un côté et de l’autre.', dureeS: 40 },
    { titre: 'Secouer', consigne: 'Secoue les mains, les bras, puis laisse le visage tout mou, langue posée derrière les dents du bas.', dureeS: 40 },
  ],
  [
    { titre: 'Souffler', consigne: 'Inspire sans lever les épaules, puis souffle sur un « fff » léger et régulier. Recommence tranquillement.', dureeS: 40 },
    { titre: 'Souffle en petits coups', consigne: 'Fais quatre petits « s » légers, puis un « sss » long. Laisse l’air revenir tout seul entre deux.', dureeS: 40 },
    { titre: 'Paille imaginaire', consigne: 'Inspire en bas du dos, puis souffle comme dans une paille, lentement et sans vider tout l’air.', dureeS: 40 },
  ],
  [
    { titre: 'Lèvres qui vibrent', consigne: 'Fais « brrr » avec les lèvres, sur une note facile. Si elles bloquent, soutiens tes joues avec deux doigts.', dureeS: 45 },
    { titre: 'Bourdon', consigne: 'Tiens un « vvv » doux sur une note facile, puis sur la note voisine. Cherche une vibration sur les lèvres.', dureeS: 45 },
    { titre: 'Lèvres en vagues', consigne: 'Fais « brrr » en montant et descendant à peine, comme de petites vagues, sans pousser l’air.', dureeS: 45 },
  ],
  [
    { titre: 'Bouche fermée', consigne: 'Fredonne « mmm » sur des notes confortables, lèvres à peine jointes, dents desserrées.', dureeS: 45 },
    { titre: 'Du « mmm » au « a »', consigne: 'Commence sur « mmm », puis ouvre doucement en « ma », sans changer de note ni de volume.', dureeS: 45 },
    { titre: 'Voyelles liées', consigne: 'Sur une seule note facile, enchaîne « ou, o, a, é, i » sans coupure, mâchoire souple.', dureeS: 45 },
  ],
  [
    { titre: 'Petites glissades', consigne: 'Sur « ou », glisse doucement vers le haut puis redescends, sans aller chercher tes notes extrêmes.', dureeS: 60 },
    { titre: 'Soupirs', consigne: 'Pars d’une note moyenne et laisse descendre un long soupir sur « ha », très léger. Remonte un peu la fois suivante.', dureeS: 60 },
    { titre: 'Sirène douce', consigne: 'Sur « ou », fais une petite sirène qui monte et descend, à mi-voix. Arrête-toi avant que ça serre.', dureeS: 60 },
  ],
];

/** Échauffement du jour : change chaque jour, identique toute la journée. */
export function echauffementDuJour(d = new Date()): Etape[] {
  const jour = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  // Décalages différents par étape : la même combinaison ne revient qu'après neuf jours.
  return VARIANTES.map((v, i) => v[(jour + (i % 2) * Math.floor(jour / 3)) % v.length]!);
}
