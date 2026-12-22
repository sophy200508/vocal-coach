// Étendue vocale : la zone confortable ne s'élargit que si la note est mesurée ET ressentie comme facile.
import type { Extremes } from '../audio/pitch/etendue';
import type { Etendue } from '../data/models';

export type Ressenti = 'facile' | 'serre' | 'gene';
export type Sens = 'aigu' | 'grave';

/** Marge de prudence, en demi-tons, entre une note atteinte en glissant et une note jugée confortable. */
const MARGE = 2;
/** Nombre maximal de paliers réussis par séance et par sens. */
export const PALIERS_MAX = 3;
const LIMITE = { grave: 38, aigu: 84 };

export function apresGlissando(prec: Etendue | null, x: Extremes, ressenti: Ressenti): Etendue {
  const g = Math.round(x.grave);
  const a = Math.round(x.aigu);
  const milieu = Math.round((g + a) / 2);
  const observe = { graveObs: Math.min(g, prec?.graveObs ?? g), aiguObs: Math.max(a, prec?.aiguObs ?? a) };
  const base = prec ?? { graveConf: milieu, aiguConf: milieu };
  if (ressenti !== 'facile') return { graveConf: base.graveConf, aiguConf: base.aiguConf, ...observe };
  return {
    graveConf: Math.min(base.graveConf, g + MARGE <= milieu ? g + MARGE : milieu),
    aiguConf: Math.max(base.aiguConf, a - MARGE >= milieu ? a - MARGE : milieu),
    ...observe,
  };
}

/** Note du prochain palier : un demi-ton au-delà de la zone confortable. null si la limite est atteinte. */
export function palier(e: Etendue, sens: Sens): number | null {
  const m = sens === 'aigu' ? e.aiguConf + 1 : e.graveConf - 1;
  return m > LIMITE.aigu || m < LIMITE.grave ? null : m;
}

export function apresPalier(e: Etendue, sens: Sens, midi: number, juste: boolean, ressenti: Ressenti): Etendue {
  if (!juste) return e;
  const n = { ...e, graveObs: Math.min(e.graveObs, midi), aiguObs: Math.max(e.aiguObs, midi) };
  if (ressenti !== 'facile') return n;
  return sens === 'aigu' ? { ...n, aiguConf: Math.max(e.aiguConf, midi) } : { ...n, graveConf: Math.min(e.graveConf, midi) };
}
