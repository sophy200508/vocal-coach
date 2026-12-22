// Motifs techniques de cinq notes, typiques de la couleur de chaque style. Aucun extrait de chanson existante.
import type { Etendue } from '../data/models';

export interface Style {
  id: string;
  titre: string;
  conseil: string;
  /** Demi-tons à partir de la note de départ. */
  motif: number[];
  noteS: number;
}

export const STYLES: Style[] = [
  { id: 'ballade', titre: 'Ballade', conseil: 'Relie les notes, comme une seule longue phrase.', motif: [0, 2, 4, 2, 0], noteS: 1.1 },
  { id: 'pop', titre: 'Pop', conseil: 'Attaque chaque note proprement, avec un son direct et simple.', motif: [0, 4, 7, 4, 2], noteS: 0.9 },
  { id: 'soul', titre: 'Soul et R&B', conseil: 'Glisse très légèrement entre les notes, puis pose-toi sur chacune.', motif: [0, 3, 5, 3, 0], noteS: 1 },
  { id: 'jazz', titre: 'Jazz', conseil: 'Reste détendue : la quatrième note est surprenante, imagine-la avant.', motif: [0, 4, 7, 10, 7], noteS: 1 },
  { id: 'rock', titre: 'Rock', conseil: 'Cherche l’énergie dans l’articulation, pas dans la force.', motif: [0, 5, 7, 5, 0], noteS: 0.9 },
];

/** Place le motif dans la zone confortable, centré autour d'elle. null si elle est trop étroite pour ce motif. */
export function placerMotif(motif: number[], base: number, zone?: Etendue): number[] | null {
  const min = Math.min(...motif);
  const max = Math.max(...motif);
  // Sans étendue mesurée : on reste entre -5 et +5 demi-tons de la note confortable, comme en justesse.
  const bas = zone ? zone.graveConf : base - 5;
  const haut = zone ? zone.aiguConf : base + 5;
  if (max - min > haut - bas) return null;
  const depart = Math.round(Math.max(bas - min, Math.min(haut - max, base - (min + max) / 2)));
  return motif.map((m) => depart + m);
}
