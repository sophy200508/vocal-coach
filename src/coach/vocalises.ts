// Vocalises : un motif répété demi-ton par demi-ton, du bas vers le haut, sans jamais sortir de la zone confortable mesurée.
import type { NoteMotif } from '../audio/pitch/motif';
import { nomNote } from '../audio/pitch/notes';
import { mediane } from '../audio/pitch/stats';
import type { Etendue } from '../data/models';

export interface Vocalise {
  id: string;
  titre: string;
  conseil: string;
  /** Demi-tons à partir de la note de départ. */
  motif: number[];
  noteS: number;
}

export const VOCALISES: Vocalise[] = [
  { id: 'trois', titre: 'Trois notes', conseil: 'Pour commencer : monter deux marches et redescendre.', motif: [0, 2, 4, 2, 0], noteS: 0.9 },
  { id: 'arpege', titre: 'Arpège', conseil: 'De plus grands sauts : imagine la note avant d’y aller.', motif: [0, 4, 7, 4, 0], noteS: 0.9 },
  { id: 'cinq', titre: 'Cinq notes', conseil: 'La petite gamme, neuf notes sur un seul souffle.', motif: [0, 2, 4, 5, 7, 5, 4, 2, 0], noteS: 0.75 },
];

/** Même tolérance que les motifs de style : les notes sont courtes. */
export const TOLERANCE_VOCALISE = 50;
/** Au-delà, la séance devient longue pour une voix débutante. */
export const PALIERS_MAX = 8;

/**
 * Notes de départ, de la plus grave à la plus aiguë. Vide si la zone est trop étroite pour le motif.
 * S'il y a trop de paliers possibles, on garde ceux qui entourent la note confortable.
 */
export function departs(motif: number[], zone: Etendue, base = (zone.graveConf + zone.aiguConf) / 2): number[] {
  const min = Math.min(...motif);
  const max = Math.max(...motif);
  const premier = Math.ceil(zone.graveConf - min);
  const dernier = Math.floor(zone.aiguConf - max);
  const nombre = Math.min(PALIERS_MAX, dernier - premier + 1);
  if (nombre <= 0) return [];
  const centre = Math.round(base - (min + max) / 2 - (nombre - 1) / 2);
  const debut = Math.max(premier, Math.min(dernier - nombre + 1, centre));
  return Array.from({ length: nombre }, (_, i) => debut + i);
}

const mesurees = (notes: NoteMotif[]) => notes.filter((n) => n.verdict !== 'insuffisant');
const justes = (notes: NoteMotif[]) => notes.filter((n) => n.verdict === 'juste').length;

/** Assez de notes entendues (60 %) pour donner un résultat sur le palier. */
export const palierMesure = (notes: NoteMotif[]): boolean => mesurees(notes).length >= notes.length * 0.6;
/** Réussi : au moins 80 % des notes du motif sont justes. */
export const palierReussi = (notes: NoteMotif[]): boolean => justes(notes) >= notes.length * 0.8;

export interface Retour {
  titre: string;
  texte: string;
}

export function commenterPalier(notes: NoteMotif[]): Retour {
  if (!palierMesure(notes)) {
    return { titre: 'Pas assez de voix captée', texte: 'Je n’ai pas entendu assez de notes pour donner un résultat. Rapproche-toi du téléphone et suis les notes éclairées sans t’arrêter.' };
  }
  const m = mesurees(notes);
  const score = `${justes(notes)} ${justes(notes) > 1 ? 'notes justes' : 'note juste'} sur ${notes.length}`;
  if (palierReussi(notes)) return { titre: 'Palier réussi', texte: `${score}. Garde la même douceur au palier suivant.` };
  if (m.filter((n) => n.verdict === 'octave').length > m.length / 2) {
    return { titre: 'Bon air, autre octave', texte: 'Tu chantes les bonnes notes, mais pas à la hauteur du modèle. Réécoute la première note et pars de là.' };
  }
  const ecarts = m.filter((n) => n.verdict !== 'octave').map((n) => n.cents!);
  const milieu = mediane(ecarts);
  // Tout est décalé du même côté : les intervalles sont bons, c'est le départ qui ne l'est pas.
  if (Math.abs(milieu) > TOLERANCE_VOCALISE && ecarts.every((e) => Math.abs(e - milieu) <= TOLERANCE_VOCALISE)) {
    const grave = milieu < 0;
    return {
      titre: grave ? 'Tout l’air est trop bas' : 'Tout l’air est trop haut',
      texte: `${score}. Les écarts entre les notes sont bons, mais l’ensemble est ${grave ? 'en dessous' : 'au-dessus'} d’environ ${Math.abs(Math.round(milieu))} cents. Soigne surtout la première note : imagine-la avant de partir.`,
    };
  }
  const rate = m.filter((n) => n.verdict === 'grave' || n.verdict === 'aigu').sort((a, b) => Math.abs(b.cents!) - Math.abs(a.cents!))[0];
  if (!rate) return { titre: 'Palier incomplet', texte: `${score}. Les autres notes n’ont pas pu être mesurées ou sont à une autre octave.` };
  return {
    titre: 'Palier à reprendre',
    texte: `${score}. La plus éloignée est la note ${notes.indexOf(rate) + 1}, ${nomNote(rate.midi)} : trop ${rate.verdict === 'grave' ? 'grave' : 'aiguë'} de ${Math.abs(Math.round(rate.cents!))} cents.`,
  };
}

/** Bilan d'une séance : uniquement les paliers mesurés, dans l'ordre chanté. */
export function commenterVocalise(paliers: NoteMotif[][]): string {
  if (paliers.length === 0) return 'Aucun palier n’a pu être mesuré, donc je ne donne pas de résultat.';
  const rates = paliers.filter((p) => !palierReussi(p));
  if (rates.length === 0) return `${paliers.length > 1 ? 'Tous les paliers mesurés sont réussis.' : 'Le palier mesuré est réussi.'} Une prochaine fois, essaie une vocalise plus longue ou garde celle-ci pour t’échauffer.`;
  if (rates.length === paliers.length) return 'Aucun palier n’est encore réussi. Reprends une vocalise plus courte, ou travaille d’abord les notes une par une dans « Justesse ».';
  const premier = paliers.indexOf(rates[0]!);
  // Une limite n'est annoncée que si tout est réussi avant et rien après.
  if (premier > 0 && premier + rates.length === paliers.length) {
    return `C’est juste jusqu’au départ sur ${nomNote(paliers[premier - 1]![0]!.midi)}, puis moins au-dessus. La prochaine fois, chante les paliers du haut plus doucement, et arrête-toi si ça serre.`;
  }
  return `À revoir : ${rates.length > 1 ? 'les paliers qui partent' : 'le palier qui part'} de ${rates.map((p) => nomNote(p[0]!.midi)).join(', ')}. Prends le temps de bien écouter le modèle avant de les refaire.`;
}
