export interface Etape {
  titre: string;
  consigne: string;
  dureeS: number;
}

export const ECHAUFFEMENT: Etape[] = [
  { titre: 'Relâcher', consigne: 'Roule doucement les épaules, puis laisse tomber la mâchoire et masse tes joues.', dureeS: 40 },
  { titre: 'Souffler', consigne: 'Inspire sans lever les épaules, puis souffle sur un « fff » léger et régulier. Recommence tranquillement.', dureeS: 40 },
  { titre: 'Lèvres qui vibrent', consigne: 'Fais « brrr » avec les lèvres, sur une note facile. Si elles bloquent, soutiens tes joues avec deux doigts.', dureeS: 45 },
  { titre: 'Bouche fermée', consigne: 'Fredonne « mmm » sur des notes confortables, lèvres à peine jointes, dents desserrées.', dureeS: 45 },
  { titre: 'Petites glissades', consigne: 'Sur « ou », glisse doucement vers le haut puis redescends, sans aller chercher tes notes extrêmes.', dureeS: 60 },
];
