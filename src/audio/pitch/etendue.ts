import { hzVersMidi } from './notes';
import { LissageMedian } from './stats';
import type { Trame } from './types';

export interface Extremes {
  grave: number;
  aigu: number;
}

/** Une hauteur ne compte que si elle est tenue ou dépassée pendant ce nombre de trames (~160 ms). */
const TRAMES_TENUE = 8;
/** Un morceau continu plus court est ignoré (détection fugitive). */
const SEGMENT_MIN = 15;
const SAUT_MAX = 3; // demi-tons entre deux trames : au-delà, ce n'est plus un glissando

/** Notes la plus grave et la plus aiguë réellement chantées (MIDI, fractionnaire). null si rien de fiable. */
export function extremes(trames: Trame[]): Extremes | null {
  const lissage = new LissageMedian(5);
  const segments: number[][] = [];
  let courant: number[] = [];
  for (const t of trames) {
    const hz = lissage.ajouter(t);
    const midi = hz === null ? null : hzVersMidi(hz);
    const rupture = midi === null || (courant.length > 0 && Math.abs(midi - courant[courant.length - 1]!) > SAUT_MAX);
    if (rupture) {
      if (courant.length >= SEGMENT_MIN) segments.push(courant);
      courant = [];
    }
    if (midi !== null) courant.push(midi);
  }
  if (courant.length >= SEGMENT_MIN) segments.push(courant);
  let grave = Infinity;
  let aigu = -Infinity;
  for (const s of segments) {
    for (let i = 0; i + TRAMES_TENUE <= s.length; i++) {
      const f = s.slice(i, i + TRAMES_TENUE);
      grave = Math.min(grave, Math.max(...f));
      aigu = Math.max(aigu, Math.min(...f));
    }
  }
  return segments.length ? { grave, aigu } : null;
}
