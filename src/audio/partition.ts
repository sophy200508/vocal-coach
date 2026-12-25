// Partition chantable : mélodie, paroles et accompagnement, en secondes. Aucun son, aucun DOM.

export interface NoteChant {
  t: number;
  d: number;
  midi: number;
  /** Syllabe ; un tiret final signifie que le mot continue, vide = la syllabe précédente se prolonge. */
  syl: string;
}

export interface NoteAccomp {
  t: number;
  d: number;
  midi: number;
}

export interface Partition {
  notes: NoteChant[];
  /** Rang de la première note de chaque ligne ; commence toujours par 0. */
  lignes: number[];
  accomp: NoteAccomp[];
}

export const dureePartition = (p: Partition): number => p.notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);

export function etendueChant(p: Partition): { grave: number; aigu: number } {
  return { grave: p.notes.reduce((m, n) => Math.min(m, n.midi), Infinity), aigu: p.notes.reduce((m, n) => Math.max(m, n.midi), -Infinity) };
}

/** Rang de la ligne qui contient la note `i`. */
export function ligneDe(p: Partition, i: number): number {
  let l = 0;
  while (l + 1 < p.lignes.length && p.lignes[l + 1]! <= i) l++;
  return l;
}

export function texteLigne(p: Partition, l: number): string {
  return p.notes.slice(p.lignes[l], p.lignes[l + 1]).map((n) => (n.syl.endsWith('-') ? n.syl.slice(0, -1) : n.syl && `${n.syl} `)).join('').trim();
}

/** Change la hauteur et la vitesse (0,8 = plus lent). L'accompagnement reste dans l'octave la plus proche de l'original. */
export function adapter(p: Partition, demiTons: number, vitesse = 1): Partition {
  const accompagnement = demiTons - 12 * Math.round(demiTons / 12);
  return {
    lignes: p.lignes,
    notes: p.notes.map((n) => ({ ...n, t: n.t / vitesse, d: n.d / vitesse, midi: n.midi + demiTons })),
    accomp: p.accomp.map((n) => ({ t: n.t / vitesse, d: n.d / vitesse, midi: n.midi + accompagnement })),
  };
}

/** Une seule ligne, ramenée à l'instant 0. */
export function extraireLigne(p: Partition, l: number): Partition {
  const notes = p.notes.slice(p.lignes[l], p.lignes[l + 1]);
  const t0 = notes[0]!.t;
  const fin = Math.max(...notes.map((n) => n.t + n.d));
  return {
    lignes: [0],
    notes: notes.map((n) => ({ ...n, t: n.t - t0 })),
    accomp: p.accomp.filter((n) => n.t < fin - 0.01 && n.t + n.d > t0 + 0.01).map((n) => {
      const t = Math.max(n.t, t0);
      return { midi: n.midi, t: t - t0, d: Math.min(n.t + n.d, fin) - t };
    }),
  };
}

/** Vérifie une partition lue dans une sauvegarde. */
export function partitionValide(v: unknown): v is Partition {
  const p = v as Partition | null;
  const son = (n: NoteAccomp) => !!n && [n.t, n.d, n.midi].every(Number.isFinite) && n.t >= 0 && n.d > 0 && n.midi >= 0 && n.midi <= 127;
  return !!p && typeof p === 'object' && Array.isArray(p.notes) && p.notes.length > 0 && p.notes.every((n) => son(n) && typeof n.syl === 'string')
    && Array.isArray(p.accomp) && p.accomp.every(son)
    && Array.isArray(p.lignes) && p.lignes[0] === 0 && p.lignes.every((x, i) => Number.isInteger(x) && x < p.notes.length && (i === 0 || x > p.lignes[i - 1]!));
}
