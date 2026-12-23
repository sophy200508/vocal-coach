import { etatParcours, type EtatParcours } from '../coach/programme';
import { ecrireReglages, lireReglages, listerPrises, listerSeances } from './db';

/**
 * État du parcours, en retenant l'étape atteinte : elle reste acquise même si les prises
 * qui l'ont validée sont supprimées. À appeler aussi juste avant de retirer une prise.
 */
export async function lireParcours(): Promise<EtatParcours> {
  const [seances, prises, reglages] = await Promise.all([listerSeances(), listerPrises(), lireReglages()]);
  const etat = etatParcours(seances, prises, reglages.etapeAcquise);
  if (etat.etape > (reglages.etapeAcquise ?? 0)) await ecrireReglages({ ...(await lireReglages()), etapeAcquise: etat.etape });
  return etat;
}
