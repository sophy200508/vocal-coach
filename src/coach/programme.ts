// Parcours pédagogique de huit semaines. Contenu descriptif uniquement :
// le passage d'un bloc au suivant dépendra des résultats mesurés (phase 9), pas du calendrier.

export interface Bloc {
  semaines: string;
  titre: string;
  objectifs: string[];
}

export const PROGRAMME: Bloc[] = [
  {
    semaines: 'Semaines 1–2',
    titre: 'Fondations',
    objectifs: ['Respirer bas et expirer régulièrement', 'Tenir une note confortable', 'Reproduire une note entendue'],
  },
  {
    semaines: 'Semaines 3–4',
    titre: 'Placement et stabilité',
    objectifs: ['Explorer la résonance sur les voyelles', 'Stabiliser la hauteur sur la durée', 'Articuler sans crisper'],
  },
  {
    semaines: 'Semaines 5–6',
    titre: 'Étendue et puissance maîtrisée',
    objectifs: ['Glisser en douceur vers les aigus', 'Élargir la zone confortable', 'Gagner en volume sans forcer'],
  },
  {
    semaines: 'Semaines 7–8',
    titre: 'Interprétation et enregistrement',
    objectifs: ['Travailler des phrases chantées', 'Comparer plusieurs prises', 'Préparer ses propres chansons'],
  },
];
