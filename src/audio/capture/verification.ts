import { ecartCents } from '../pitch/notes';
import { mediane } from '../pitch/stats';
import type { Trame } from '../pitch/types';

/** Résultat de l'écoute d'un son de référence joué par le haut-parleur et capté par le micro. */
export interface ResultatTon {
  cibleHz: number;
  /** Nombre de trames reçues pendant l'écoute. */
  trames: number;
  /** Part des trames où une note a été détectée (0 à 1). */
  partVoisee: number;
  /** Fréquence médiane mesurée, null si le son n'a pas été capté. */
  mesureHz: number | null;
  ecartCents: number | null;
  niveauMedianDb: number | null;
  verdict: 'ok' | 'ecart' | 'non-capte';
}

export const TONS_VERIFICATION = [330, 440, 660];
export const TOLERANCE_VERIFICATION_CENTS = 10;

/** Évalue les trames reçues pendant qu'un son de fréquence connue était joué. */
export function evaluerTon(trames: Trame[], cibleHz: number): ResultatTon {
  const voisees = trames.filter((t) => t.voiced && t.f0 !== null);
  const partVoisee = trames.length ? voisees.length / trames.length : 0;
  const niveauMedianDb = trames.length ? mediane(trames.map((t) => t.rmsDb)) : null;
  if (voisees.length < 10 || partVoisee < 0.5) {
    return { cibleHz, trames: trames.length, partVoisee, mesureHz: null, ecartCents: null, niveauMedianDb, verdict: 'non-capte' };
  }
  const mesureHz = mediane(voisees.map((t) => t.f0!));
  const ecart = ecartCents(mesureHz, cibleHz);
  return {
    cibleHz,
    trames: trames.length,
    partVoisee,
    mesureHz,
    ecartCents: ecart,
    niveauMedianDb,
    verdict: Math.abs(ecart) <= TOLERANCE_VERIFICATION_CENTS ? 'ok' : 'ecart',
  };
}
