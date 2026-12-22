import type { MesureSouffle } from '../audio/breath/souffle';
import { mediane } from '../audio/pitch/stats';
import type { Seance } from '../data/models';
import type { Conseil } from './justesse';

export type Son = 'SSS' | 'ZZZ' | 'Voyelle';
export const SONS: Record<Son, { titre: string; consigne: string }> = {
  SSS: { titre: 'SSS', consigne: 'Un « sss » fin et continu, sans voix.' },
  ZZZ: { titre: 'ZZZ', consigne: 'Un « zzz » qui vibre, à une hauteur confortable.' },
  Voyelle: { titre: 'Voyelle', consigne: 'Un « a » ou un « ou » tenu, à une hauteur confortable, sans chanter fort.' },
};

/** Au-delà, tenir plus longtemps n'apporte rien à une débutante et pousse à se crisper. */
const OBJECTIF_MAX_S = 25;

/** Objectif = 10 % de plus que ta durée habituelle (médiane des 5 dernières mesures). null au premier essai. */
export function objectif(son: Son, seances: Seance[]): number | null {
  const d = seances
    .filter((s) => s.espace === 'respiration' && s.exercice === son && typeof s.mesures.expirationS === 'number')
    .slice(-5)
    .map((s) => s.mesures.expirationS as number);
  return d.length ? Math.min(OBJECTIF_MAX_S, Math.max(3, Math.round(mediane(d) * 1.1))) : null;
}

/** Le son entendu correspond-il à celui demandé ? Une mesure du mauvais son n'est pas enregistrée. */
export function bonSon(son: Son, m: MesureSouffle): boolean {
  return son === 'SSS' ? m.partVoisee < 0.5 : m.partVoisee >= 0.4;
}

export function conseillerSouffle(son: Son, m: MesureSouffle, cible: number | null): Conseil {
  const duree = `${m.dureeS.toFixed(1).replace('.', ',')} s`;
  if (!bonSon(son, m)) {
    return {
      titre: 'Ce n’est pas le son attendu',
      constat: son === 'SSS' ? 'J’entends une note alors que le « sss » se fait sans voix.' : 'Je n’entends pas assez ta voix vibrer dans ce son.',
      consigne: `${SONS[son].consigne} Cet essai n’est pas enregistré.`,
    };
  }
  const titre = cible === null ? `Première mesure : ${duree}` : m.dureeS >= cible ? `Objectif atteint : ${duree}` : `${duree} sur ${cible} s visées`;
  if (m.variationDb === null || m.penteDb === null) {
    return { titre, constat: 'Le son était trop court ou trop faible pour mesurer sa régularité.', consigne: 'Rapproche un peu le téléphone et recommence tranquillement.' };
  }
  if (m.penteDb <= -5) {
    return { titre, constat: `Le son faiblit de ${Math.round(-m.penteDb)} dB entre le début et la fin.`, consigne: 'Pars plus doucement, pour garder le même filet d’air jusqu’au bout.' };
  }
  if (m.variationDb > 3) {
    return { titre, constat: `Le volume varie de ±${m.variationDb.toFixed(1).replace('.', ',')} dB.`, consigne: 'Cherche un son bien égal, comme une ligne droite. La régularité compte plus que la durée.' };
  }
  return {
    titre,
    constat: `Volume régulier (±${m.variationDb.toFixed(1).replace('.', ',')} dB).`,
    consigne: cible !== null && m.dureeS < cible ? 'Continue comme ça : la durée viendra avec la régularité.' : 'Garde cette sensation, puis repose-toi quelques respirations.',
  };
}
