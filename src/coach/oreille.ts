// Entraînement de l'oreille : deux notes, la seconde est-elle plus haute ou plus basse ? Aucun micro.
import type { Seance } from '../data/models';

export interface NiveauOreille {
  titre: string;
  ecartCents: number;
}

export const NIVEAUX_OREILLE: NiveauOreille[] = [
  { titre: 'Deux tons', ecartCents: 400 },
  { titre: 'Un ton', ecartCents: 200 },
  { titre: 'Un demi-ton', ecartCents: 100 },
  { titre: 'Un quart de ton', ecartCents: 50 },
  { titre: 'Un huitième de ton', ecartCents: 25 },
];

export const QUESTIONS = 10;
/** Au hasard, on a environ 1 % de chances d'atteindre 9 sur 10 : c'est le seuil pour conclure et monter. */
const REUSSITE = 9;
/** À 6 ou moins, on ne se distingue pas du hasard : on redescend. */
const ECHEC = 6;
const BASE_DEFAUT = 60;

export type Reponse = 'haute' | 'basse';

export interface Paire {
  /** Notes MIDI, fractionnaires pour les petits écarts. */
  premiere: number;
  seconde: number;
  attendue: Reponse;
}

const borne = (n: number) => Math.max(1, Math.min(NIVEAUX_OREILLE.length, Math.round(n)));

export function tirerPaire(niveau: number, base = BASE_DEFAUT, alea: () => number = Math.random): Paire {
  const premiere = base - 4 + Math.floor(alea() * 9);
  const attendue: Reponse = alea() < 0.5 ? 'haute' : 'basse';
  const ecart = NIVEAUX_OREILLE[borne(niveau) - 1]!.ecartCents / 100;
  return { premiere, seconde: premiere + (attendue === 'haute' ? ecart : -ecart), attendue };
}

export function niveauOreilleSuivant(niveau: number, bonnes: number): number {
  return borne(bonnes >= REUSSITE ? niveau + 1 : bonnes <= ECHEC ? niveau - 1 : niveau);
}

/** Niveau retenu à la fin de la dernière série ; 1 pour débuter. */
export function niveauOreille(seances: Seance[]): number {
  const n = seances.filter((s) => s.espace === 'oreille').at(-1)?.mesures.niveauSuivant;
  return typeof n === 'number' && Number.isFinite(n) ? borne(n) : 1;
}

export function commenterOreille(niveau: number, bonnes: number): string {
  const n = NIVEAUX_OREILLE[borne(niveau) - 1]!;
  const ecart = `${n.titre.toLowerCase()} (${n.ecartCents} cents)`;
  if (bonnes >= REUSSITE) {
    return `Sur cette série, tu entends nettement cet écart : ${ecart}.${niveau < NIVEAUX_OREILLE.length ? ' La prochaine série sera plus fine.' : ' C’est le niveau le plus fin.'}`;
  }
  if (bonnes <= ECHEC) {
    return `En répondant au hasard, on obtient environ 5 sur 10 : cette série ne permet pas de dire que tu entends cet écart. Avant de répondre, refais les deux notes dans ta tête.${niveau > 1 ? ' La prochaine série aura un écart plus grand.' : ''}`;
  }
  return 'Tu entends souvent cet écart, mais pas encore à coup sûr. Refais une série au même niveau, en réécoutant dès que tu hésites.';
}
