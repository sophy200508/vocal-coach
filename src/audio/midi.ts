// Lecture d'un fichier MIDI ou KAR choisi par l'utilisatrice. Tout reste sur l'appareil.
import type { NoteAccomp, NoteChant, Partition } from './partition';

interface Voie {
  canal: number;
  piste: number;
  nom: string;
  notes: NoteAccomp[];
}

export interface FichierMidi {
  voies: Voie[];
  paroles: { t: number; texte: string }[];
}

export const TAILLE_MIDI_MAX = 2 * 1024 * 1024;
const NOTES_MAX = 20000;
const PERCUSSIONS = 9;

function decoder(o: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(o);
  } catch {
    return new TextDecoder('windows-1252').decode(o);
  }
}

export function lireMidi(donnees: ArrayBuffer): FichierMidi {
  const o = new Uint8Array(donnees);
  const v = new DataView(donnees);
  const illisible = () => new Error('Ce fichier n’est pas un fichier MIDI ou KAR lisible.');
  try {
    if (o.length < 14 || v.getUint32(0) !== 0x4d546864) throw illisible();
    const division = v.getUint16(12);
    if (division & 0x8000 || division === 0) throw illisible(); // minutage SMPTE : jamais utilisé pour des chansons
    const tempos: { tick: number; us: number }[] = [];
    const brutes: { piste: number; canal: number; midi: number; a: number; b: number }[] = [];
    const textes: { tick: number; texte: string; type: number; piste: number }[] = [];
    const noms = new Map<number, string>();
    let i = 8 + v.getUint32(4);
    for (let piste = 0; i + 8 <= o.length; piste++) {
      const estPiste = v.getUint32(i) === 0x4d54726b;
      const fin = Math.min(o.length, i + 8 + v.getUint32(i + 4));
      i += 8;
      if (!estPiste) { i = fin; continue; }
      const nombre = () => {
        let n = 0;
        for (let k = 0; k < 4; k++) {
          if (i >= fin) throw illisible();
          const x = o[i++]!;
          n = n * 128 + (x & 127);
          if (!(x & 128)) break;
        }
        return n;
      };
      const ouvertes = new Map<number, number>();
      let tick = 0;
      let statut = 0;
      while (i < fin) {
        tick += nombre();
        if (o[i]! & 0x80) statut = o[i++]!;
        if (statut === 0xff) {
          const type = o[i++]!;
          const n = nombre();
          const d = o.subarray(i, i + n);
          i += n;
          if (type === 0x51 && n === 3) tempos.push({ tick, us: d[0]! * 65536 + d[1]! * 256 + d[2]! });
          else if (type === 3) noms.set(piste, decoder(d).trim());
          else if (type === 1 || type === 5) textes.push({ tick, texte: decoder(d), type, piste });
          else if (type === 0x2f) break;
          statut = 0;
        } else if (statut === 0xf0 || statut === 0xf7) {
          i += nombre();
          statut = 0;
        } else if (statut >= 0x80) {
          const genre = statut >> 4;
          const a = o[i++]!;
          const b = genre === 0xc || genre === 0xd ? 0 : o[i++]!;
          if (genre !== 8 && genre !== 9) continue;
          const canal = statut & 15;
          const cle = canal * 128 + a;
          const debut = ouvertes.get(cle);
          if (debut !== undefined) {
            if (tick > debut) brutes.push({ piste, canal, midi: a, a: debut, b: tick });
            ouvertes.delete(cle);
          }
          if (genre === 9 && b > 0) ouvertes.set(cle, tick);
          if (brutes.length > NOTES_MAX) throw new Error('Ce fichier contient trop de notes pour être chanté ici.');
        } else throw illisible();
      }
      i = fin;
    }

    tempos.sort((x, y) => x.tick - y.tick);
    const paliers = [{ tick: 0, s: 0, us: 500000 }];
    for (const x of tempos) {
      const p = paliers.at(-1)!;
      paliers.push({ tick: x.tick, s: p.s + ((x.tick - p.tick) * p.us) / division / 1e6, us: x.us });
    }
    const secondes = (tick: number) => {
      let k = paliers.length - 1;
      while (k > 0 && paliers[k]!.tick > tick) k--;
      const p = paliers[k]!;
      return p.s + ((tick - p.tick) * p.us) / division / 1e6;
    };

    const voies = new Map<string, Voie>();
    for (const n of brutes) {
      if (n.canal === PERCUSSIONS) continue;
      const cle = `${n.piste}/${n.canal}`;
      if (!voies.has(cle)) voies.set(cle, { canal: n.canal, piste: n.piste, nom: noms.get(n.piste) ?? '', notes: [] });
      const t = secondes(n.a);
      voies.get(cle)!.notes.push({ t, d: secondes(n.b) - t, midi: n.midi });
    }
    const liste = [...voies.values()].filter((x) => x.notes.length >= 4);
    for (const x of liste) x.notes.sort((a, b) => a.t - b.t || b.midi - a.midi);
    if (liste.length === 0) throw new Error('Aucune mélodie trouvée dans ce fichier.');

    // Paroles : événements dédiés, sinon textes d'une seule piste (format KAR).
    let mots = textes.filter((x) => x.type === 5);
    if (mots.length < 4) {
      const parPiste = new Map<number, typeof textes>();
      for (const x of textes) if (x.type === 1 && x.tick > 0 && !x.texte.startsWith('@')) parPiste.set(x.piste, [...(parPiste.get(x.piste) ?? []), x]);
      mots = [...parPiste.values()].sort((a, b) => b.length - a.length)[0] ?? [];
      if (mots.length < 4) mots = [];
    }
    return { voies: liste, paroles: mots.map((x) => ({ t: secondes(x.tick), texte: x.texte })).sort((a, b) => a.t - b.t) };
  } catch (e) {
    if (e instanceof RangeError) throw illisible();
    throw e;
  }
}

/** Une seule note à la fois : la plus aiguë quand plusieurs commencent ensemble. */
function monophonie(notes: NoteAccomp[]): NoteAccomp[] {
  const r: NoteAccomp[] = [];
  for (const n of notes) {
    const avant = r.at(-1);
    if (avant && n.t - avant.t < 0.03) continue;
    if (avant && avant.t + avant.d > n.t) avant.d = n.t - avant.t;
    r.push({ ...n });
  }
  return r.filter((n) => n.d >= 0.05);
}

const PROCHE_S = 0.12;

/** Voie la plus probable pour le chant : celle dont les débuts de notes collent aux paroles, sinon son nom. */
export function voieConseillee(f: FichierMidi): number {
  const points: number[] = f.voies.map((v) => (/m[ée]lod|vocal|voice|lead|chant|voix/i.test(v.nom) ? 0.5 : 0));
  if (f.paroles.length) {
    f.voies.forEach((v, i) => {
      const notes = monophonie(v.notes);
      const calees = f.paroles.filter((p) => notes.some((n) => Math.abs(n.t - p.t) < 0.05)).length;
      points[i]! += (2 * calees) / Math.max(f.paroles.length, notes.length);
    });
  }
  return points.indexOf(Math.max(...points));
}

export function versPartition(f: FichierMidi, voie: number): Partition {
  const melodie = monophonie(f.voies[voie]!.notes);
  const notes: NoteChant[] = melodie.map((n) => ({ ...n, syl: '' }));
  const ruptures = new Set<number>([0]);
  let k = 0;
  let coupe = false;
  for (const p of f.paroles) {
    if (/^[\\/\r\n]/.test(p.texte)) coupe = true;
    const texte = p.texte.replace(/[\\/\r\n]/g, '');
    if (texte.trim()) {
      while (k + 1 < notes.length && Math.abs(notes[k + 1]!.t - p.t) <= Math.abs(notes[k]!.t - p.t)) k++;
      const n = notes[k];
      if (n && Math.abs(n.t - p.t) <= PROCHE_S) {
        if (coupe) ruptures.add(k);
        // Dans ces fichiers, un mot commence par une espace ou finit par une espace.
        if ((coupe || /^\s/.test(texte)) && k > 0) {
          const avant = notes.slice(0, k).reverse().find((x) => x.syl);
          if (avant?.syl.endsWith('-')) avant.syl = avant.syl.slice(0, -1);
        }
        n.syl = /\s$/.test(texte) ? texte.trim() : `${texte.trim().replace(/-$/, '')}-`;
        coupe = false;
      }
    }
    if (/[\r\n]$/.test(p.texte)) coupe = true;
  }
  const dernier = [...notes].reverse().find((x) => x.syl);
  if (dernier?.syl.endsWith('-')) dernier.syl = dernier.syl.slice(0, -1);
  // Sans retours à la ligne utilisables : une ligne par respiration, ou toutes les 12 notes.
  const lignes: number[] = [];
  notes.forEach((n, i) => {
    const avant = notes[i - 1];
    const depuis = i - (lignes.at(-1) ?? 0);
    if (ruptures.has(i) || (avant && n.t - avant.t - avant.d > 1.5) || (ruptures.size < 2 && avant && depuis >= 4 && n.t - avant.t - avant.d > 0.4) || (depuis >= 12 && ruptures.size < 2)) lignes.push(i);
  });
  const accomp = f.voies.filter((_, i) => i !== voie).flatMap((v) => v.notes).filter((n) => n.d >= 0.03).sort((a, b) => a.t - b.t);
  // On saute une longue introduction : deux secondes de musique suffisent avant la voix.
  const saut = Math.max(0, (notes[0]?.t ?? 0) - 2);
  const caler = <T extends NoteAccomp>(x: T): T => ({ ...x, t: x.t - saut });
  return { notes: notes.map(caler), lignes, accomp: accomp.filter((n) => n.t >= saut).map(caler) };
}
