// Analyse d'une prise complète, chantée librement (sans mélodie de référence).
import { extremes } from './etendue';
import { hzVersMidi } from './notes';
import { LissageMedian, mediane } from './stats';
import type { Trame } from './types';

/** Pas de la courbe enregistrée, en secondes. */
export const PAS_COURBE_S = 0.04;

export interface AnalysePrise {
  /** Hauteur (MIDI, 2 décimales) tous les PAS_COURBE_S ; null = pas de note. */
  courbe: (number | null)[];
  /** Part du temps où une note est entendue (0 à 1). */
  partVoisee: number;
  grave: number | null;
  aigu: number | null;
  notesTenues: number;
  /** Écart médian des notes tenues à la gamme, une fois ton propre diapason pris en compte. null si trop peu de notes. */
  ecartGammeCents: number | null;
  /** Variation médiane de hauteur pendant les notes tenues. */
  stabiliteCents: number | null;
}

const TENUE_MIN = 15; // 0,3 s
const NOTES_MIN = 5;
const HAUTEURS_MIN = 3;

function notesTenues(midis: (number | null)[]): { midi: number; variation: number }[] {
  const notes: { midi: number; variation: number }[] = [];
  let seg: number[] = [];
  let somme = 0;
  const clore = () => {
    const s = seg.slice(3); // attaque
    seg = [];
    somme = 0;
    if (s.length < TENUE_MIN - 3) return;
    const tiers = Math.floor(s.length / 3);
    if (Math.abs(mediane(s.slice(-tiers)) - mediane(s.slice(0, tiers))) > 0.4) return; // glissade
    const moy = s.reduce((a, b) => a + b, 0) / s.length;
    notes.push({ midi: mediane(s), variation: Math.sqrt(s.reduce((a, b) => a + (b - moy) ** 2, 0) / s.length) * 100 });
  };
  for (const m of midis) {
    if (m === null || (seg.length > 0 && Math.abs(m - somme / seg.length) > 0.6)) clore();
    if (m !== null) {
      seg.push(m);
      somme += m;
    }
  }
  clore();
  return notes;
}

export function analyserPrise(trames: Trame[]): AnalysePrise {
  const lissage = new LissageMedian(5);
  const midis = trames.map((t) => {
    const hz = lissage.ajouter(t);
    return hz === null ? null : hzVersMidi(hz);
  });
  const t0 = trames[0]?.t ?? 0;
  const duree = trames.length ? trames[trames.length - 1]!.t - t0 : 0;
  const courbe: (number | null)[] = new Array(Math.floor(duree / PAS_COURBE_S) + (trames.length ? 1 : 0)).fill(null);
  trames.forEach((t, i) => {
    const m = midis[i]!;
    if (m !== null) courbe[Math.min(courbe.length - 1, Math.floor((t.t - t0) / PAS_COURBE_S))] = Math.round(m * 100) / 100;
  });

  const x = extremes(trames);
  const tenues = notesTenues(midis);
  let ecartGammeCents: number | null = null;
  if (tenues.length >= NOTES_MIN) {
    // Diapason propre à la prise : a cappella, on peut chanter juste sans être calée sur 440 Hz.
    const angles = tenues.map((n) => (n.midi - Math.round(n.midi)) * 2 * Math.PI);
    const decalage = Math.atan2(angles.reduce((a, b) => a + Math.sin(b), 0), angles.reduce((a, b) => a + Math.cos(b), 0)) / (2 * Math.PI);
    if (new Set(tenues.map((n) => Math.round(n.midi - decalage))).size >= HAUTEURS_MIN) {
      ecartGammeCents = mediane(tenues.map((n) => Math.abs(n.midi - decalage - Math.round(n.midi - decalage)) * 100));
    }
  }
  return {
    courbe,
    partVoisee: midis.length ? midis.filter((m) => m !== null).length / midis.length : 0,
    grave: x?.grave ?? null,
    aigu: x?.aigu ?? null,
    notesTenues: tenues.length,
    ecartGammeCents,
    stabiliteCents: tenues.length ? mediane(tenues.map((n) => n.variation)) : null,
  };
}

/** Temps de la première note, en secondes (pour aligner deux prises). */
export function debutVoix(courbe: (number | null)[]): number {
  return Math.max(0, courbe.findIndex((m) => m !== null)) * PAS_COURBE_S;
}
