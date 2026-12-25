// Modèles de données stockés localement (IndexedDB). Rien ne quitte l'appareil.
import type { Partition } from '../audio/partition';
import type { AnalysePrise } from '../audio/pitch/analyse';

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
  /** Nombre d'étapes du parcours acquises : ne redescend jamais, même si des prises sont supprimées. */
  etapeAcquise?: number;
  /** Listes de chansons à chanter, créées par l'utilisatrice. */
  listes?: { nom: string; chansons: string[] }[];
  /** Voix automatique du coach. Absent = activée. */
  voix?: boolean;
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

/** Une prise enregistrée ou importée. L'audio est stocké à part, sous le même identifiant. */
export interface Prise {
  id: string;
  date: string;
  titre: string;
  source: 'micro' | 'import';
  dureeS: number;
  chansonId: string | null;
  analyse: AnalysePrise;
}

export interface AudioStocke {
  type: string;
  /** ArrayBuffer plutôt que Blob : plus fiable dans IndexedDB sur Safari. */
  donnees: ArrayBuffer;
}

export interface Chanson {
  id: string;
  creeLe: string;
  titre: string;
  paroles: string;
  notes: string;
  /** Mélodie importée d'un fichier MIDI ou KAR, pour chanter avec le défilement. */
  partition?: Partition;
}

export interface Sauvegarde {
  format: 'vocal-coach-sauvegarde';
  version: 1;
  exporteLe: string;
  reglages: Reglages | null;
  seances: Seance[];
  /** Absent des sauvegardes créées avant la version 0.6. */
  chansons?: Chanson[];
}
