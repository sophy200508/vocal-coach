// « Crescendo doux » : passer d'un son léger à un son plus plein sans que la note bouge.
// Le volume est relatif (début contre fin de la note) : un téléphone ne mesure pas une puissance absolue.
import { evaluerNote } from '../audio/pitch/tenue';
import { mediane } from '../audio/pitch/stats';
import type { Trame } from '../audio/pitch/types';
import type { Conseil } from './justesse';

export const CRESCENDO_S = 5;
const GAIN_MIN = 4;
/** Au-delà, la montée est trop brusque pour un exercice « sans forcer ». */
const GAIN_MAX = 18;
const DERIVE_MAX = 35;

export interface MesureCrescendo {
  gainDb: number;
  deriveCents: number;
  reussi: boolean;
}

/** null si la voix n'a pas été assez captée. */
export function mesurerCrescendo(trames: Trame[], cibleHz: number): MesureCrescendo | null {
  const r = evaluerNote(trames, cibleHz, 50);
  if (r.verdict === 'insuffisant' || r.deriveCents === null) return null;
  const voisees = trames.filter((t) => t.voiced);
  const t0 = trames[0]!.t;
  const fin = trames[trames.length - 1]!.t;
  const debut = voisees.filter((t) => t.t >= t0 + 0.3 && t.t <= t0 + 1.3).map((t) => t.rmsDb);
  const bout = voisees.filter((t) => t.t >= fin - 1).map((t) => t.rmsDb);
  if (debut.length < 10 || bout.length < 10) return null;
  const gainDb = mediane(bout) - mediane(debut);
  return { gainDb, deriveCents: r.deriveCents, reussi: gainDb >= GAIN_MIN && gainDb <= GAIN_MAX && Math.abs(r.deriveCents) <= DERIVE_MAX };
}

export function conseillerCrescendo(m: MesureCrescendo | null): Conseil {
  if (!m) return { titre: 'Pas assez de voix captée', constat: 'Je n’ai pas entendu la note du début à la fin, donc je ne donne pas de résultat.', consigne: 'Rapproche-toi un peu du téléphone et tiens le son pendant cinq secondes.' };
  const g = Math.round(m.gainDb);
  const constat = `Entre le début et la fin, le volume ${g >= 0 ? 'monte' : 'baisse'} de ${Math.abs(g)} dB et la note bouge de ${Math.abs(Math.round(m.deriveCents))} cents.`;
  if (m.gainDb > GAIN_MAX) return { titre: 'Trop fort, trop vite', constat, consigne: 'Arrête la montée bien avant ta limite. Tu dois pouvoir continuer à respirer et à articuler sans effort.' };
  if (m.gainDb < GAIN_MIN) return { titre: 'Le volume change peu', constat, consigne: 'Commence plus doucement, presque en parlant, puis ouvre la bouche et laisse passer plus d’air. N’essaie pas de pousser.' };
  if (!m.reussi) return { titre: m.deriveCents > 0 ? 'La note monte avec le volume' : 'La note baisse avec le volume', constat, consigne: 'Monte moins fort, en gardant la note du début dans l’oreille.' };
  return { titre: 'Crescendo maîtrisé', constat, consigne: 'Garde cette sensation facile. Le volume vient de l’air et de l’ouverture, pas de la gorge.' };
}
