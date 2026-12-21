// Conversion fréquence ↔ note. Notation française : La3 = 440 Hz (soit A4 en notation internationale).

const NOMS = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
/** Décalage entre l'octave internationale (A4) et l'octave française (La3). */
const DECALAGE_OCTAVE_FR = -1;

export const LA_REFERENCE_HZ = 440;

/** Numéro MIDI fractionnaire (69 = La 440). */
export function hzVersMidi(hz: number, la = LA_REFERENCE_HZ): number {
  return 69 + 12 * Math.log2(hz / la);
}

export function midiVersHz(midi: number, la = LA_REFERENCE_HZ): number {
  return la * 2 ** ((midi - 69) / 12);
}

export function nomNote(midi: number): string {
  const m = Math.round(midi);
  const octave = Math.floor(m / 12) - 1 + DECALAGE_OCTAVE_FR;
  return `${NOMS[((m % 12) + 12) % 12]}${octave}`;
}

/** Écart en cents entre une fréquence et une cible (négatif = trop grave). */
export function ecartCents(hz: number, cibleHz: number): number {
  return 1200 * Math.log2(hz / cibleHz);
}

export interface NoteProche {
  midi: number;
  nom: string;
  hz: number;
  /** Écart à la note la plus proche, entre -50 et +50 cents. */
  cents: number;
}

export function noteLaPlusProche(hz: number, la = LA_REFERENCE_HZ): NoteProche {
  const exact = hzVersMidi(hz, la);
  const midi = Math.round(exact);
  return { midi, nom: nomNote(midi), hz: midiVersHz(midi, la), cents: (exact - midi) * 100 };
}
