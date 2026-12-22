import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AudioStocke, Chanson, Prise, Reglages, Seance } from './models';

interface Schema extends DBSchema {
  reglages: { key: string; value: Reglages };
  seances: { key: string; value: Seance; indexes: { parDate: string } };
  prises: { key: string; value: Prise; indexes: { parDate: string } };
  audios: { key: string; value: AudioStocke };
  chansons: { key: string; value: Chanson };
}

const NOM = 'vocal-coach';
// Incrémenter à chaque évolution du schéma et ajouter un bloc dans `upgrade`.
const VERSION = 2;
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
      if (ancienne < 2) {
        base.createObjectStore('prises', { keyPath: 'id' }).createIndex('parDate', 'date');
        base.createObjectStore('audios');
        base.createObjectStore('chansons', { keyPath: 'id' });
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
  const tx = base.transaction(['reglages', 'seances', 'prises', 'audios', 'chansons'], 'readwrite');
  for (const nom of tx.objectStoreNames) void tx.objectStore(nom).clear();
  await tx.done;
}

/**
 * Remplace réglages, séances et chansons en une seule transaction (tout ou rien).
 * Les prises audio ne sont pas touchées. `chansons` absent = on garde les chansons actuelles.
 */
export async function toutRemplacer(reglages: Reglages | null, seances: Seance[], chansons?: Chanson[]): Promise<void> {
  const base = await db();
  const tx = base.transaction(['reglages', 'seances', 'chansons'], 'readwrite');
  if (chansons) {
    const c = tx.objectStore('chansons');
    void c.clear();
    for (const chanson of chansons) void c.put(chanson);
  }
  const r = tx.objectStore('reglages');
  const s = tx.objectStore('seances');
  void r.clear();
  void s.clear();
  if (reglages) void r.put(reglages, CLE_REGLAGES);
  for (const seance of seances) void s.put(seance);
  await tx.done;
}

/** Enregistre la prise et son audio ensemble : jamais l'un sans l'autre. */
export async function ajouterPrise(p: Prise, audio: Blob): Promise<void> {
  const donnees = await audio.arrayBuffer(); // avant la transaction, qui se fermerait pendant l'attente
  const tx = (await db()).transaction(['prises', 'audios'], 'readwrite');
  void tx.objectStore('prises').put(p);
  void tx.objectStore('audios').put({ type: audio.type, donnees }, p.id);
  await tx.done;
}

export async function modifierPrise(p: Prise): Promise<void> {
  await (await db()).put('prises', p);
}

/** Prises de la plus récente à la plus ancienne. */
export async function listerPrises(): Promise<Prise[]> {
  return (await (await db()).getAllFromIndex('prises', 'parDate')).reverse();
}

export async function lireAudio(id: string): Promise<Blob | null> {
  const a = await (await db()).get('audios', id);
  return a ? new Blob([a.donnees], { type: a.type }) : null;
}

export async function supprimerPrise(id: string): Promise<void> {
  const tx = (await db()).transaction(['prises', 'audios'], 'readwrite');
  void tx.objectStore('prises').delete(id);
  void tx.objectStore('audios').delete(id);
  await tx.done;
}

export async function ecrireChanson(c: Chanson): Promise<void> {
  await (await db()).put('chansons', c);
}

export async function listerChansons(): Promise<Chanson[]> {
  return (await (await db()).getAll('chansons')).sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
}

/** Supprime la chanson. Ses prises sont conservées, simplement détachées. */
export async function supprimerChanson(id: string): Promise<void> {
  const tx = (await db()).transaction(['prises', 'chansons'], 'readwrite');
  const prises = tx.objectStore('prises');
  for (const p of await prises.getAll()) if (p.chansonId === id) void prises.put({ ...p, chansonId: null });
  void tx.objectStore('chansons').delete(id);
  await tx.done;
}
