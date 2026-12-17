import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Reglages, Seance } from './models';

interface Schema extends DBSchema {
  reglages: { key: string; value: Reglages };
  seances: { key: string; value: Seance; indexes: { parDate: string } };
}

const NOM = 'vocal-coach';
// Incrémenter à chaque évolution du schéma et ajouter un bloc dans `upgrade`.
const VERSION = 1;
const CLE_REGLAGES = 'principal';

let promesse: Promise<IDBPDatabase<Schema>> | null = null;

export function db(): Promise<IDBPDatabase<Schema>> {
  promesse ??= openDB<Schema>(NOM, VERSION, {
    upgrade(base, ancienne) {
      if (ancienne < 1) {
        base.createObjectStore('reglages');
        const s = base.createObjectStore('seances', { keyPath: 'id' });
        s.createIndex('parDate', 'date');
      }
    },
  });
  return promesse;
}

export async function lireReglages(): Promise<Reglages> {
  const base = await db();
  const existants = await base.get('reglages', CLE_REGLAGES);
  if (existants) return existants;
  const neufs: Reglages = { prenom: '', creeLe: new Date().toISOString() };
  await base.put('reglages', neufs, CLE_REGLAGES);
  return neufs;
}

export async function ecrireReglages(r: Reglages): Promise<void> {
  await (await db()).put('reglages', r, CLE_REGLAGES);
}

export async function ajouterSeance(s: Seance): Promise<void> {
  await (await db()).put('seances', s);
}

export async function listerSeances(): Promise<Seance[]> {
  return (await db()).getAllFromIndex('seances', 'parDate');
}

export async function compterSeances(): Promise<number> {
  return (await db()).count('seances');
}

export async function toutEffacer(): Promise<void> {
  const base = await db();
  const tx = base.transaction(['reglages', 'seances'], 'readwrite');
  await Promise.all([tx.objectStore('reglages').clear(), tx.objectStore('seances').clear(), tx.done]);
}

/** Remplace tout le contenu en une seule transaction (tout ou rien). */
export async function toutRemplacer(reglages: Reglages | null, seances: Seance[]): Promise<void> {
  const base = await db();
  const tx = base.transaction(['reglages', 'seances'], 'readwrite');
  const r = tx.objectStore('reglages');
  const s = tx.objectStore('seances');
  void r.clear();
  void s.clear();
  if (reglages) void r.put(reglages, CLE_REGLAGES);
  for (const seance of seances) void s.put(seance);
  await tx.done;
}
