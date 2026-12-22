// Mesure d'une expiration sonore (SSS, ZZZ, voyelle) : durée et régularité du niveau capté.
// Ne mesure PAS la capacité pulmonaire ni le débit d'air.
import { mediane } from '../pitch/stats';
import type { Trame } from '../pitch/types';

export type EtatSouffle = 'calibrage' | 'attente' | 'souffle' | 'fini' | 'rien' | 'bruyant';

const CALIBRAGE_S = 1;
const ATTENTE_MAX_S = 10;
const DUREE_MAX_S = 40;
/** Un silence plus court que ça ne coupe pas l'expiration. */
const COUPURE_S = 0.4;
/** Un son plus court (inspiration, bruit) est ignoré : on continue d'attendre. */
const DUREE_MIN_S = 1;
const DEPART_TRAMES = 5;
const BRUIT_MAX_DB = -38;

/** Mesure d'abord le bruit de la pièce, puis repère le début et la fin du son. */
export class EcouteSouffle {
  bruitDb = -75;
  /** Trames entre le début et la fin du son, coupure finale exclue. */
  trames: Trame[] = [];
  private t0: number | null = null;
  private calme: number[] = [];
  private suite: Trame[] = [];
  private etat: EtatSouffle = 'calibrage';
  private debutAttente = 0;

  get dureeS(): number {
    const n = this.trames.length;
    return n ? this.trames[n - 1]!.t - this.trames[0]!.t : 0;
  }

  ajouter(t: Trame): EtatSouffle {
    this.t0 ??= t.t;
    if (this.etat === 'calibrage') {
      this.calme.push(t.rmsDb);
      if (t.t - this.t0 >= CALIBRAGE_S) {
        this.bruitDb = Math.max(-75, mediane(this.calme));
        this.debutAttente = t.t;
        this.etat = this.bruitDb > BRUIT_MAX_DB ? 'bruyant' : 'attente';
      }
    } else if (this.etat === 'attente') {
      this.suite = t.rmsDb >= this.bruitDb + 10 ? [...this.suite, t] : [];
      if (this.suite.length >= DEPART_TRAMES) {
        this.trames = this.suite;
        this.suite = [];
        this.etat = 'souffle';
      } else if (t.t - this.debutAttente >= ATTENTE_MAX_S) this.etat = 'rien';
    } else if (this.etat === 'souffle') {
      const derniere = this.trames[this.trames.length - 1]!;
      if (t.rmsDb >= this.bruitDb + 6) {
        this.trames.push(...this.suite, t);
        this.suite = [];
        if (this.dureeS >= DUREE_MAX_S) this.etat = 'fini';
      } else {
        this.suite.push(t);
        if (t.t - derniere.t >= COUPURE_S) {
          this.suite = [];
          if (this.dureeS >= DUREE_MIN_S) this.etat = 'fini';
          else {
            this.trames = [];
            this.etat = 'attente';
          }
        }
      }
    }
    return this.etat;
  }
}

export interface MesureSouffle {
  dureeS: number;
  /** Variation du niveau pendant le son, en dB. null si le signal est trop court ou trop faible. */
  variationDb: number | null;
  /** Niveau de la fin moins niveau du début, en dB. null comme ci-dessus. */
  penteDb: number | null;
  /** Part du son où une note est entendue (0 à 1) : distingue SSS de ZZZ et des voyelles. */
  partVoisee: number;
}

export function mesurerSouffle(trames: Trame[], bruitDb: number): MesureSouffle | null {
  if (trames.length < 2) return null;
  const debut = trames[0]!.t;
  const fin = trames[trames.length - 1]!.t;
  const partVoisee = trames.filter((t) => t.voiced).length / trames.length;
  const dureeS = fin - debut;
  // Attaque et extinction exclues : elles varient toujours.
  const coeur = trames.filter((t) => t.t >= debut + 0.3 && t.t <= fin - 0.3).map((t) => t.rmsDb);
  if (dureeS < 2 || mediane(coeur) - bruitDb < 12) return { dureeS, variationDb: null, penteDb: null, partVoisee };
  const moyenne = coeur.reduce((a, b) => a + b, 0) / coeur.length;
  const variationDb = Math.sqrt(coeur.reduce((a, b) => a + (b - moyenne) ** 2, 0) / coeur.length);
  const tiers = Math.floor(coeur.length / 3);
  return { dureeS, variationDb, penteDb: mediane(coeur.slice(-tiers)) - mediane(coeur.slice(0, tiers)), partVoisee };
}
