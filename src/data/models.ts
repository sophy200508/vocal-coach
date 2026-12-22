// Modèles de données stockés localement (IndexedDB). Rien ne quitte l'appareil.

/** Étendue en notes MIDI. « Obs » = réellement détecté, « Conf » = mesuré et ressenti comme facile. */
export interface Etendue {
  graveObs: number;
  aiguObs: number;
  graveConf: number;
  aiguConf: number;
}

export interface Reglages {
  prenom: string;
  /** Date ISO de première ouverture. */
  creeLe: string;
  /** Exercice de justesse : note confortable mesurée (MIDI) et niveau atteint. */
  justesse?: { base: number; niveau: number };
  etendue?: Etendue;
}

/** Une séance d'exercice. Les mesures viennent uniquement du moteur audio (phase 3+). */
export interface Seance {
  id: string;
  date: string; // ISO
  espace: string; // identifiant d'espace (voir ui/espaces.ts)
  exercice: string;
  dureeS: number;
  /** Mesures réelles, format libre par exercice. Jamais de valeur inventée. */
  mesures: Record<string, number | string | null>;
}

export interface Sauvegarde {
  format: 'vocal-coach-sauvegarde';
  version: 1;
  exporteLe: string;
  reglages: Reglages | null;
  seances: Seance[];
}
