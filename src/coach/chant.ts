// Chanter une chanson : tonalité adaptée à la voix, puis résultat note par note à partir de ce que le micro a mesuré.
import { etendueChant, ligneDe, type NoteChant, type Partition } from '../audio/partition';
import { hzVersMidi } from '../audio/pitch/notes';
import { LissageMedian, mediane } from '../audio/pitch/stats';
import type { Trame } from '../audio/pitch/types';
import type { Etendue, Seance } from '../data/models';

/**
 * Plus petit décalage (demi-tons) qui fait tenir la chanson dans la zone confortable.
 * Trop large : on cale l'aigu sur le haut de la zone, pour ne jamais faire forcer vers le haut.
 */
export function tonaliteChant(p: Partition, zone: Etendue): { demiTons: number; tient: boolean } {
  const { grave, aigu } = etendueChant(p);
  const haut = Math.floor(zone.aiguConf) - aigu;
  const bas = Math.ceil(zone.graveConf) - grave;
  if (bas > haut) return { demiTons: haut, tient: false };
  return { demiTons: Math.max(bas, Math.min(haut, 0)), tient: true };
}

export const TOLERANCE_CHANT = 50;
const PAS_S = 0.02;
/** En dessous, on ne note pas la chanson. */
const PART_ENTENDUE_MIN = 0.4;
/** Retard admis entre la partition et la voix : réaction au défilement, écouteurs sans fil, latence du micro. */
const RETARD_MIN = -0.1;
const RETARD_MAX = 0.5;

export type VerdictChant = 'juste' | 'grave' | 'aigu' | 'absente';
export interface NoteChantee {
  verdict: VerdictChant;
  cents: number | null;
}

export interface ResultatChant {
  notes: NoteChantee[];
  entendues: number;
  justes: number;
  /** Part des notes justes sur TOUTES les notes, en %. null = pas assez de voix pour noter. */
  score: number | null;
  /** Octaves d'écart avec le modèle sur l'ensemble du chant. */
  octaves: number;
  lignes: { justes: number; total: number }[];
  /** Part des départs de note à l'heure, en %. null si trop peu de départs mesurables. */
  rythme: number | null;
  /** Notes longues justes mais lâchées trop tôt. */
  coupees: number;
}

interface Point {
  t: number;
  midi: number;
}

function parNote(points: Point[], notes: NoteChant[], retard: number): Point[][] {
  const r: Point[][] = notes.map(() => []);
  let i = 0;
  for (const p of points) {
    const t = p.t - retard;
    while (i < notes.length && t >= notes[i]!.t + notes[i]!.d) i++;
    const n = notes[i];
    if (!n) break;
    if (t >= n.t + Math.min(0.08, n.d / 4)) r[i]!.push(p); // début de note : transition ignorée
  }
  return r;
}

/** Écart admis au départ d'une note, une fois le retard général retiré. */
const DEPART_S = 0.2;
const DEPARTS_MIN = 5;
/** Note longue : on vérifie aussi qu'elle est tenue. */
export const NOTE_LONGUE_S = 1.2;

/**
 * Départs et tenues, mesurés sur les notes justes seulement. Deux notes répétées à la même hauteur
 * ne se distinguent pas avec la hauteur seule : leur départ n'est pas noté.
 */
function rythme(points: Point[], p: Partition, retard: number, octaves: number, notes: NoteChantee[]): { rythme: number | null; coupees: number } {
  let mesures = 0;
  let bons = 0;
  let coupees = 0;
  let debut = 0;
  p.notes.forEach((n, i) => {
    if (notes[i]!.verdict !== 'juste') return;
    while (debut < points.length && points[debut]!.t - retard < n.t - 0.4) debut++;
    const dessus: number[] = [];
    for (let k = debut; k < points.length && points[k]!.t - retard < n.t + n.d; k++) if (Math.abs(points[k]!.midi - 12 * octaves - n.midi) <= 0.5) dessus.push(points[k]!.t - retard);
    if (dessus.length === 0) return;
    const avant = p.notes[i - 1];
    if (avant && avant.midi !== n.midi) {
      // Premier instant où la note s'installe (4 mesures de suite), pour ignorer un passage en glissant.
      const k = dessus.findIndex((t, j) => dessus[j + 3] !== undefined && dessus[j + 3]! - t < 0.12);
      if (k >= 0) {
        mesures++;
        if (Math.abs(dessus[k]! - n.t) <= DEPART_S) bons++;
      }
    }
    if (n.d >= NOTE_LONGUE_S && dessus.at(-1)! < n.t + n.d * 0.65) coupees++;
  });
  return { rythme: mesures >= DEPARTS_MIN ? Math.round((bons / mesures) * 100) : null, coupees };
}

/** `trames` : temps compté depuis le début de la partition. */
export function evaluerChant(trames: Trame[], p: Partition): ResultatChant {
  const lissage = new LissageMedian(5);
  const points: Point[] = [];
  for (const t of trames) {
    const hz = lissage.ajouter(t);
    if (hz !== null) points.push({ t: t.t, midi: hzVersMidi(hz) });
  }
  // Un seul retard pour toute la chanson : celui qui aligne le mieux la voix sur la partition.
  let meilleur = { n: -1, retard: 0 };
  for (let k = 0; RETARD_MIN + k * PAS_S <= RETARD_MAX + 1e-9; k++) {
    const retard = RETARD_MIN + k * PAS_S;
    let n = 0;
    parNote(points, p.notes, retard).forEach((x, i) => {
      for (const q of x) {
        const e = q.midi - p.notes[i]!.midi;
        if (Math.abs(e - 12 * Math.round(e / 12)) * 100 <= TOLERANCE_CHANT) n++;
      }
    });
    if (n > meilleur.n || (n === meilleur.n && Math.abs(retard) < Math.abs(meilleur.retard))) meilleur = { n, retard };
  }
  const groupes = parNote(points, p.notes, meilleur.retard);
  const ecarts = groupes.flatMap((x, i) => x.map((q) => q.midi - p.notes[i]!.midi));
  const octaves = ecarts.length ? Math.round(mediane(ecarts) / 12) || 0 : 0;
  const notes = groupes.map((x, i): NoteChantee => {
    const n = p.notes[i]!;
    if (x.length < Math.max(4, ((n.d * 0.75) / PAS_S) * 0.35)) return { verdict: 'absente', cents: null };
    const cents = (mediane(x.map((q) => q.midi)) - n.midi - 12 * octaves) * 100;
    return { verdict: Math.abs(cents) <= TOLERANCE_CHANT ? 'juste' : cents < 0 ? 'grave' : 'aigu', cents };
  });
  const justes = notes.filter((n) => n.verdict === 'juste').length;
  const entendues = notes.filter((n) => n.verdict !== 'absente').length;
  const lignes = p.lignes.map(() => ({ justes: 0, total: 0 }));
  notes.forEach((n, i) => {
    const l = lignes[ligneDe(p, i)]!;
    l.total++;
    if (n.verdict === 'juste') l.justes++;
  });
  return { notes, entendues, justes, octaves, lignes, ...rythme(points, p, meilleur.retard, octaves, notes), score: entendues / notes.length < PART_ENTENDUE_MIN ? null : Math.round((justes / notes.length) * 100) };
}

/** Repères du score mesuré, pas un avis artistique. */
export const etoiles = (score: number): number => (score >= 90 ? 3 : score >= 70 ? 2 : score >= 50 ? 1 : 0);

export function commenterChant(r: ResultatChant): string {
  if (r.score === null) return 'Je n’ai pas entendu assez de notes pour te donner un résultat. Rapproche-toi du téléphone, ou choisis une vitesse plus lente.';
  const octave = r.octaves === 0 ? '' : ` Tu as chanté ${Math.abs(r.octaves) > 1 ? `${Math.abs(r.octaves)} octaves` : 'une octave'} plus ${r.octaves < 0 ? 'bas' : 'haut'} que le modèle : c’est le même air, je l’accepte.`;
  const absentes = r.notes.length - r.entendues;
  if (absentes > r.notes.length / 4) return `${absentes} notes sur ${r.notes.length} n’ont pas été entendues : elles comptent comme non réussies.${octave}`;
  const faux = r.notes.filter((n) => n.verdict === 'grave' || n.verdict === 'aigu');
  const graves = faux.filter((n) => n.verdict === 'grave').length;
  if (faux.length >= 4 && graves >= faux.length * 0.75) return `Tes notes à côté sont surtout trop basses. Réécoute la chanson, puis imagine chaque début de phrase avant de chanter.${octave}`;
  if (faux.length >= 4 && graves <= faux.length * 0.25) return `Tes notes à côté sont surtout trop hautes. Chante un peu moins fort et laisse la voix se poser.${octave}`;
  if (r.coupees >= 2) return `${r.coupees} notes longues s’arrêtent trop tôt. Respire au repère « respire », avant la phrase, et garde de l’air pour la fin.${octave}`;
  if (r.rythme !== null && r.rythme < 70) return `Les hauteurs sont là, mais ${100 - r.rythme} % des départs sont décalés. Chante plus lentement, puis reviens à la vitesse normale.${octave}`;
  return `${r.score >= 90 ? 'Très précis. Tu peux passer à une autre chanson.' : 'Travaille la phrase la moins réussie seule, puis reprends la chanson entière.'}${octave}`;
}

/** Meilleur score mesuré par chanson, chansons entières seulement. */
export function meilleursScores(seances: Seance[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of seances) {
    const { chanson, score, entiere } = s.mesures;
    if (s.espace === 'chanter' && entiere === 1 && typeof chanson === 'string' && typeof score === 'number') m.set(chanson, Math.max(score, m.get(chanson) ?? 0));
  }
  return m;
}

/** Score à partir duquel une chanson ou une phrase est considérée comme acquise. */
export const ACQUIS = 70;

/** Points d'expérience, recalculés depuis les résultats enregistrés : rien ne s'ajoute sans mesure ou pratique réelle. */
export function points(seances: Seance[]): number {
  return seances.reduce((total, s) => {
    const { score, rythme: r, entiere } = s.mesures;
    if (s.espace === 'chanter' && typeof score === 'number') return total + Math.round((typeof r === 'number' ? score * 0.7 + r * 0.3 : score) / (entiere === 1 ? 1 : 5));
    return total + (s.espace === 'echauffement' ? 20 : 0);
  }, 0);
}

export interface Passage {
  niveau: 2 | 3;
  lecon: string[];
  criteres: { texte: string; href: string; atteint: boolean }[];
}

/** Niveau ouvert (1 à 3) et, s'il en reste un, ce qu'il faut pour passer au suivant. */
export function niveauChant(seances: Seance[], morceaux: { id: string; niveau: number }[]): { ouvert: number; suivant: Passage | null } {
  const scores = meilleursScores(seances);
  const acquises = (n: number) => morceaux.filter((m) => m.niveau === n && (scores.get(m.id) ?? 0) >= ACQUIS).length;
  const passages: Passage[] = [
    {
      niveau: 2,
      lecon: ['Imagine la première note avant d’ouvrir la bouche.', 'Respire au repère « respire », jamais au milieu d’un mot.', 'Relie les notes d’un même mot, sans redonner un coup de voix.'],
      criteres: [
        { texte: `2 chansons faciles à ${ACQUIS} % (${Math.min(2, acquises(1))}/2)`, href: '#/espace/chanter', atteint: acquises(1) >= 2 },
        { texte: 'Une vocalise avec 2 paliers réussis', href: '#/espace/vocalises', atteint: seances.some((s) => s.espace === 'vocalises' && Number(s.mesures.paliersReussis) >= 2) },
      ],
    },
    {
      niveau: 3,
      lecon: ['Pour un grand saut, pense la note d’arrivée, pas le chemin.', 'Dans l’aigu, allège le son au lieu de pousser. Arrête-toi si ça serre.', 'Garde de l’air pour la dernière note de la phrase.'],
      criteres: [
        { texte: `2 chansons moyennes à ${ACQUIS} % (${Math.min(2, acquises(2))}/2)`, href: '#/espace/chanter', atteint: acquises(2) >= 2 },
        { texte: 'Oreille : une série « Un ton » réussie (9 sur 10)', href: '#/espace/oreille', atteint: seances.some((s) => s.espace === 'oreille' && Number(s.mesures.niveau) >= 2 && Number(s.mesures.bonnesReponses) >= 9) },
      ],
    },
  ];
  const i = passages.findIndex((p) => !p.criteres.every((c) => c.atteint));
  return i < 0 ? { ouvert: 3, suivant: null } : { ouvert: i + 1, suivant: passages[i]! };
}
