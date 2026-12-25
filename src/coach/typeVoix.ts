// Type de voix indicatif : comparaison des notes détectées avec les étendues habituelles des pupitres de chœur.
import type { Etendue } from '../data/models';

const PUPITRES = [
  { nom: 'basse', grave: 40, aigu: 62 },
  { nom: 'ténor', grave: 48, aigu: 69 },
  { nom: 'alto', grave: 53, aigu: 74 },
  { nom: 'soprano', grave: 60, aigu: 81 },
];
/** Sous une octave observée, la comparaison ne veut rien dire. */
const LARGEUR_MIN = 12;
const PROCHE = 0.08;

/** Un ou deux pupitres les plus proches ; null si l'étendue mesurée est trop courte. */
export function typeVoix(e: Etendue): string[] | null {
  if (e.aiguObs - e.graveObs < LARGEUR_MIN) return null;
  // Part commune : notes partagées, rapportées à l'ensemble des notes des deux étendues.
  const parts = PUPITRES.map((p) => ({ nom: p.nom, part: Math.max(0, Math.min(e.aiguObs, p.aigu) - Math.max(e.graveObs, p.grave)) / (Math.max(e.aiguObs, p.aigu) - Math.min(e.graveObs, p.grave)) })).sort((a, b) => b.part - a.part);
  return parts.filter((p) => parts[0]!.part - p.part < PROCHE).slice(0, 2).map((p) => p.nom);
}
