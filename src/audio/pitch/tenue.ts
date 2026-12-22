import { ecartCents } from './notes';
import { LissageMedian, mediane, stabilite } from './stats';
import type { Trame } from './types';

export type EtatEcoute = 'attente' | 'chante' | 'fini' | 'rien';

/** Nombre de trames voisées d'affilée pour considérer que la voix a démarré. */
const DEPART_TRAMES = 5;

/** Attend le début de la voix, puis garde les trames pendant une durée fixe. */
export class EcouteNote {
  readonly trames: Trame[] = [];
  private t0: number | null = null;
  private suite: Trame[] = [];

  constructor(readonly dureeS = 3, private readonly attenteMaxS = 8) {}

  ajouter(t: Trame): EtatEcoute {
    this.t0 ??= t.t;
    if (this.trames.length === 0) {
      if (t.voiced) this.suite.push(t);
      else this.suite = [];
      if (this.suite.length >= DEPART_TRAMES) {
        this.trames.push(...this.suite);
        return 'chante';
      }
      return t.t - this.t0 >= this.attenteMaxS ? 'rien' : 'attente';
    }
    this.trames.push(t);
    return t.t - this.trames[0]!.t >= this.dureeS ? 'fini' : 'chante';
  }
}

export type Verdict = 'juste' | 'grave' | 'aigu' | 'octave' | 'insuffisant';

export interface ResultatNote {
  verdict: Verdict;
  /** Écart médian avec la cible, en cents (négatif = trop grave). null si non mesurable. */
  cents: number | null;
  /** Octaves d'écart quand la bonne note est chantée à une autre hauteur. */
  octaves: number;
  /** Écart-type de la hauteur pendant la tenue, en cents. */
  stabiliteCents: number | null;
  /** Évolution entre le début et la fin de la tenue, en cents (négatif = la note descend). */
  deriveCents: number | null;
  /** Temps pour atteindre la zone juste, en secondes. null si jamais atteinte. */
  atteinteS: number | null;
}

const ATTAQUE_S = 0.3;
const TRAMES_MIN = 40; // ~0,8 s de voix mesurable
const PART_VOISEE_MIN = 0.5;

/** Note médiane de la tenue, attaque exclue. null si la voix n'a pas été assez captée. */
function analyserTenue(trames: Trame[]): { hz: number[]; propres: Trame[] } | null {
  if (trames.length === 0) return null;
  const lissage = new LissageMedian(5);
  const debut = trames[0]!.t + ATTAQUE_S;
  const apres = trames.map((t) => ({ ...t, f0: lissage.ajouter(t) })).filter((t) => t.t >= debut);
  const propres = apres.filter((t) => t.voiced && t.f0 !== null);
  if (propres.length < TRAMES_MIN || propres.length / apres.length < PART_VOISEE_MIN) return null;
  return { hz: propres.map((t) => t.f0!), propres };
}

export function evaluerNote(trames: Trame[], cibleHz: number, toleranceCents: number): ResultatNote {
  const tenue = analyserTenue(trames);
  if (!tenue) return { verdict: 'insuffisant', cents: null, octaves: 0, stabiliteCents: null, deriveCents: null, atteinteS: null };

  const ecarts = tenue.hz.map((hz) => ecartCents(hz, cibleHz));
  const brut = mediane(ecarts);
  let octaves = Math.round(brut / 1200);
  if (Math.abs(brut - octaves * 1200) > toleranceCents) octaves = 0;
  const cents = brut - octaves * 1200;
  const verdict: Verdict = octaves !== 0 ? 'octave' : Math.abs(cents) <= toleranceCents ? 'juste' : cents < 0 ? 'grave' : 'aigu';

  const tiers = Math.floor(ecarts.length / 3);
  const deriveCents = mediane(ecarts.slice(-tiers)) - mediane(ecarts.slice(0, tiers));

  let atteinteS: number | null = null;
  let suite = 0;
  for (const t of trames) {
    const dedans = t.voiced && t.f0 !== null && Math.abs(ecartCents(t.f0, cibleHz) - octaves * 1200) <= toleranceCents;
    suite = dedans ? suite + 1 : 0;
    if (suite === 8) {
      atteinteS = Math.max(0, t.t - trames[0]!.t - 7 * 0.02);
      break;
    }
  }
  return { verdict, cents, octaves, stabiliteCents: stabilite(tenue.propres)?.ecartTypeCents ?? null, deriveCents, atteinteS };
}

/** Hauteur d'une note tenue librement (recherche de la note confortable). null si pas assez nette ou stable. */
export function noteTenue(trames: Trame[], variationMaxCents = 60): number | null {
  const tenue = analyserTenue(trames);
  const st = tenue && stabilite(tenue.propres);
  return st && st.ecartTypeCents <= variationMaxCents ? st.medianeHz : null;
}
