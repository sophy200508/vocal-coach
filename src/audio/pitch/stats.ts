import type { Trame } from './types';
import { hzVersMidi } from './notes';

export function mediane(valeurs: number[]): number {
  if (valeurs.length === 0) return NaN;
  const v = [...valeurs].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}

/** Filtre médian glissant sur les fréquences voisées : supprime les sauts isolés (erreurs d'octave). */
export class LissageMedian {
  private readonly recents: number[] = [];
  constructor(private readonly taille = 5) {}

  /** Renvoie la fréquence lissée, ou null si la trame n'est pas voisée. */
  ajouter(trame: Trame): number | null {
    if (!trame.voiced || trame.f0 === null) {
      this.recents.length = 0;
      return null;
    }
    this.recents.push(trame.f0);
    if (this.recents.length > this.taille) this.recents.shift();
    return mediane(this.recents);
  }

  vider(): void {
    this.recents.length = 0;
  }
}

export interface Stabilite {
  /** Nombre de trames voisées prises en compte. */
  n: number;
  /** Hauteur médiane en Hz. */
  medianeHz: number;
  /** Écart-type de la hauteur autour de sa moyenne, en cents. */
  ecartTypeCents: number;
}

/** Stabilité de la hauteur sur un ensemble de trames. null s'il y a trop peu de trames voisées. */
export function stabilite(trames: Trame[], minimum = 10): Stabilite | null {
  const midis = trames.filter((t) => t.voiced && t.f0 !== null).map((t) => hzVersMidi(t.f0!));
  if (midis.length < minimum) return null;
  const moyenne = midis.reduce((a, b) => a + b, 0) / midis.length;
  const variance = midis.reduce((a, b) => a + (b - moyenne) ** 2, 0) / midis.length;
  const med = mediane(midis);
  return { n: midis.length, medianeHz: 440 * 2 ** ((med - 69) / 12), ecartTypeCents: Math.sqrt(variance) * 100 };
}
