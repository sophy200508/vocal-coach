export interface Espace {
  id: string;
  titre: string;
  groupe: 'entrainement' | 'studio';
  resume: string;
}

export const ESPACES: Espace[] = [
  { id: 'miroir', titre: 'Miroir et posture', groupe: 'entrainement', resume: 'Six points à vérifier, avec ou sans caméra.' },
  { id: 'echauffement', titre: 'Échauffement', groupe: 'entrainement', resume: 'Préparer ta voix en douceur, en quatre minutes.' },
  { id: 'oreille', titre: 'Oreille', groupe: 'entrainement', resume: 'Reconnaître la note la plus haute, sans chanter.' },
  { id: 'justesse', titre: 'Justesse', groupe: 'entrainement', resume: 'Écouter une note, la chanter, voir si tu es dessus.' },
  { id: 'vocalises', titre: 'Vocalises', groupe: 'entrainement', resume: 'De petites gammes qui montent demi-ton par demi-ton.' },
  { id: 'respiration', titre: 'Respiration', groupe: 'entrainement', resume: 'Un souffle plus régulier, puis plus long.' },
  { id: 'placement', titre: 'Placement vocal', groupe: 'entrainement', resume: 'Résonance, voyelles, articulation et volume.' },
  { id: 'etendue', titre: 'Notes graves et aiguës', groupe: 'entrainement', resume: 'Élargir ta zone confortable, sans forcer.' },
  { id: 'styles', titre: 'Entraînement par style', groupe: 'entrainement', resume: 'De courts motifs : ballade, pop, soul, jazz, rock.' },
  { id: 'chanter', titre: 'Chanter une chanson', groupe: 'studio', resume: 'Paroles qui défilent, tonalité adaptée à ta voix, résultat note par note.' },
  { id: 'chansons', titre: 'Mes chansons', groupe: 'studio', resume: 'Tes textes, tes notes de travail et tes prises.' },
  { id: 'enregistrements', titre: 'Mes enregistrements', groupe: 'studio', resume: 'Enregistrer, réécouter, analyser et comparer.' },
];

export const espaceParId = (id: string): Espace | undefined => ESPACES.find((e) => e.id === id);
