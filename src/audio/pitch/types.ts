/** Une mesure du moteur de hauteur. Contrat unique entre le moteur, l'interface et le coach. */
export interface Trame {
  /** Temps en secondes depuis le début de la capture. */
  t: number;
  /** Fréquence fondamentale en Hz, ou null si aucune hauteur fiable. */
  f0: number | null;
  /** Clarté de la détection, de 0 (bruit) à 1 (son parfaitement périodique). */
  clarity: number;
  /** Niveau en dB pleine échelle (0 = maximum). Valeur relative, pas des décibels acoustiques. */
  rmsDb: number;
  /** true si le niveau et la clarté suffisent pour considérer f0 comme une note chantée. */
  voiced: boolean;
}

export interface OptionsMoteur {
  fMin: number;
  fMax: number;
  /** Seuil YIN (plus bas = plus strict). */
  seuil: number;
  /** Clarté minimale pour déclarer la trame voisée. */
  clarteMin: number;
  /** Niveau minimal en dB pleine échelle. */
  niveauMinDb: number;
  /** Intervalle entre deux mesures, en secondes. */
  pasS: number;
}

export const OPTIONS_DEFAUT: OptionsMoteur = { fMin: 65, fMax: 1100, seuil: 0.15, clarteMin: 0.8, niveauMinDb: -50, pasS: 0.02 };

/** Tout moteur de hauteur (YIN aujourd'hui, autre plus tard) respecte cette interface. */
export interface PitchEngine {
  /** Reçoit un bloc mono et renvoie les trames produites (souvent zéro ou une). */
  pousser(bloc: Float32Array): Trame[];
  reinitialiser(): void;
}
