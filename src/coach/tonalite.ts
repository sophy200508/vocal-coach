// Tonalité : de combien de demi-tons décaler un passage pour qu'il tienne dans la zone confortable mesurée.
import type { AnalysePrise } from '../audio/pitch/analyse';
import type { Etendue } from '../data/models';

/** En dessous, l'étendue d'une prise ne dit pas grand-chose de la chanson. */
const NOTES_MIN = 5;

export type Tonalite =
  | { cas: 'insuffisant' | 'sans-zone' }
  | { cas: 'dedans' | 'decaler' | 'trop-large'; grave: number; aigu: number; /** Décalage conseillé en demi-tons ; négatif = plus grave. */ demiTons: number };

export function tonalite(a: AnalysePrise, zone?: Etendue): Tonalite {
  if (a.grave === null || a.aigu === null || a.notesTenues < NOTES_MIN) return { cas: 'insuffisant' };
  if (!zone) return { cas: 'sans-zone' };
  const grave = Math.round(a.grave);
  const aigu = Math.round(a.aigu);
  if (aigu - grave > zone.aiguConf - zone.graveConf) return { cas: 'trop-large', grave, aigu, demiTons: 0 };
  const demiTons = aigu > zone.aiguConf ? zone.aiguConf - aigu : grave < zone.graveConf ? zone.graveConf - grave : 0;
  return { cas: demiTons === 0 ? 'dedans' : 'decaler', grave, aigu, demiTons };
}
