import { partitionValide } from '../audio/partition';
import { lireReglages, listerChansons, listerSeances, toutRemplacer } from './db';
import { lireParcours } from './parcours';
import type { Chanson, Reglages, Sauvegarde, Seance } from './models';

export async function exporter(): Promise<Sauvegarde> {
  await lireParcours(); // les prises ne sont pas dans le fichier : l'étape qu'elles valident doit l'être
  return {
    format: 'vocal-coach-sauvegarde',
    version: 1,
    exporteLe: new Date().toISOString(),
    reglages: await lireReglages(),
    seances: await listerSeances(),
    chansons: await listerChansons(),
  };
}

function estObjet(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function seanceValide(v: unknown): v is Seance {
  return (
    estObjet(v) &&
    typeof v.id === 'string' &&
    typeof v.date === 'string' &&
    !Number.isNaN(Date.parse(v.date)) &&
    typeof v.espace === 'string' &&
    typeof v.exercice === 'string' &&
    typeof v.dureeS === 'number' &&
    Number.isFinite(v.dureeS) &&
    estObjet(v.mesures)
  );
}

function reglagesValides(v: unknown): v is Reglages {
  if (!estObjet(v) || typeof v.prenom !== 'string' || typeof v.creeLe !== 'string') return false;
  if (v.voix !== undefined && typeof v.voix !== 'boolean') return false;
  if (v.etapeAcquise !== undefined && !(Number.isInteger(v.etapeAcquise) && Number(v.etapeAcquise) >= 0)) return false;
  if (v.listes !== undefined && !(Array.isArray(v.listes) && v.listes.every((l) => estObjet(l) && typeof l.nom === 'string' && Array.isArray(l.chansons) && l.chansons.every((c) => typeof c === 'string')))) return false;
  const j = v.justesse;
  if (j !== undefined && !(estObjet(j) && Number.isFinite(j.base) && Number.isFinite(j.niveau))) return false;
  const e = v.etendue;
  return e === undefined || (estObjet(e) && [e.graveObs, e.aiguObs, e.graveConf, e.aiguConf].every(Number.isFinite));
}

function chansonValide(v: unknown): v is Chanson {
  return estObjet(v) && [v.id, v.creeLe, v.titre, v.paroles, v.notes].every((x) => typeof x === 'string') && (v.partition === undefined || partitionValide(v.partition));
}

/** Vérifie un texte de sauvegarde. Lève une erreur lisible si le fichier n'est pas utilisable. */
export function analyser(texte: string): Sauvegarde {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde Vocal Coach (JSON illisible).");
  }
  if (!estObjet(brut) || brut.format !== 'vocal-coach-sauvegarde') {
    throw new Error("Ce fichier n'est pas une sauvegarde Vocal Coach.");
  }
  if (brut.version !== 1) {
    throw new Error('Cette sauvegarde vient d’une version plus récente de l’application.');
  }
  if (brut.reglages !== null && !reglagesValides(brut.reglages)) {
    throw new Error('Sauvegarde abîmée : réglages invalides.');
  }
  if (!Array.isArray(brut.seances) || !brut.seances.every(seanceValide)) {
    throw new Error('Sauvegarde abîmée : séances invalides.');
  }
  if (brut.chansons !== undefined && !(Array.isArray(brut.chansons) && brut.chansons.every(chansonValide))) {
    throw new Error('Sauvegarde abîmée : chansons invalides.');
  }
  return brut as unknown as Sauvegarde;
}

/** Remplace les données locales par celles de la sauvegarde. Renvoie le nombre de séances restaurées. */
export async function importer(texte: string): Promise<number> {
  const s = analyser(texte);
  await toutRemplacer(s.reglages, s.seances, s.chansons);
  return s.seances.length;
}
