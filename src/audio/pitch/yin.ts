// Algorithme YIN (de Cheveigné & Kawahara, 2002) : différence, différence normalisée
// cumulée (CMNDF), seuil absolu, interpolation parabolique. Code pur, sans DOM,
// utilisable dans un AudioWorklet, un test Node ou une analyse hors ligne.

export interface ResultatYin {
  f0: number | null;
  clarity: number;
}

export class Yin {
  private readonly tauMin: number;
  private readonly tauMax: number;
  private readonly largeur: number;
  private readonly cmndf: Float32Array;

  /**
   * @param taille nombre d'échantillons analysés à chaque appel
   */
  constructor(private readonly sampleRate: number, readonly taille: number, fMin: number, fMax: number, private readonly seuil: number) {
    this.tauMin = Math.max(2, Math.floor(sampleRate / fMax));
    this.tauMax = Math.min(Math.ceil(sampleRate / fMin), Math.floor(taille / 2));
    this.largeur = taille - this.tauMax;
    this.cmndf = new Float32Array(this.tauMax + 2);
  }

  /** Analyse `x[debut .. debut + taille)`. */
  analyser(x: Float32Array, debut = 0): ResultatYin {
    const { tauMin, tauMax, largeur, cmndf, seuil } = this;
    const borne = tauMax + 1;
    cmndf[0] = 1;
    let cumul = 0;
    for (let tau = 1; tau <= borne; tau++) {
      let somme = 0;
      for (let j = debut, fin = debut + largeur; j < fin; j++) {
        const d = x[j]! - x[j + tau]!;
        somme += d * d;
      }
      cumul += somme;
      cmndf[tau] = cumul > 0 ? (somme * tau) / cumul : 1;
    }

    // Premier creux sous le seuil ; à défaut, minimum global.
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (cmndf[t]! < seuil) {
        while (t + 1 <= tauMax && cmndf[t + 1]! < cmndf[t]!) t++;
        tau = t;
        break;
      }
    }
    if (tau < 0) {
      let min = Infinity;
      for (let t = tauMin; t <= tauMax; t++) {
        if (cmndf[t]! < min) {
          min = cmndf[t]!;
          tau = t;
        }
      }
    }
    const valeur = cmndf[tau]!;
    const clarity = Math.max(0, Math.min(1, 1 - valeur));
    // Un minimum collé au bord de la plage n'est pas une période fiable.
    if (tau <= tauMin || tau >= tauMax) return { f0: null, clarity };

    const a = cmndf[tau - 1]!;
    const c = cmndf[tau + 1]!;
    const denom = a - 2 * valeur + c;
    const decalage = denom > 0 ? Math.max(-1, Math.min(1, (0.5 * (a - c)) / denom)) : 0;
    return { f0: this.sampleRate / (tau + decalage), clarity };
  }
}
