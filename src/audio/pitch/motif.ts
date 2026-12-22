import { ecartCents, midiVersHz } from './notes';
import { LissageMedian, mediane } from './stats';
import type { Verdict } from './tenue';
import type { Trame } from './types';

export interface NoteMotif {
  midi: number;
  verdict: Verdict;
  cents: number | null;
}

const TRAMES_MIN = 10;

/**
 * Évalue un motif chanté en suivant le guide : la note i occupe la tranche i, à partir du début de la voix.
 * Le début de chaque tranche est ignoré (transition). Une tranche sans voix suffisante n'est pas notée.
 */
export function evaluerMotif(trames: Trame[], midis: number[], noteS: number, toleranceCents: number): NoteMotif[] {
  const t0 = trames[0]?.t ?? 0;
  const lissage = new LissageMedian(5);
  const propres = trames.map((t) => ({ t: t.t - t0, hz: lissage.ajouter(t) }));
  return midis.map((midi, i) => {
    const cible = midiVersHz(midi);
    const e = propres.filter((p) => p.hz !== null && p.t >= (i + 0.35) * noteS && p.t < (i + 0.95) * noteS).map((p) => ecartCents(p.hz!, cible));
    if (e.length < TRAMES_MIN) return { midi, verdict: 'insuffisant', cents: null };
    const brut = mediane(e);
    const octaves = Math.round(brut / 1200);
    const reste = brut - octaves * 1200;
    if (Math.abs(reste) <= toleranceCents) return { midi, verdict: octaves === 0 ? 'juste' : 'octave', cents: reste };
    return { midi, verdict: brut < 0 ? 'grave' : 'aigu', cents: brut };
  });
}
