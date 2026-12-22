// Règles pédagogiques de l'exercice de justesse : séries, conseils, adaptation du niveau.
// Tout part des mesures de `evaluerNote` ; rien n'est affirmé sans mesure.
import type { ResultatNote, Verdict } from '../audio/pitch/tenue';

export interface Niveau {
  titre: string;
  /** Écarts en demi-tons par rapport à la note confortable. */
  ecarts: number[];
  melange: boolean;
  toleranceCents: number;
}

export const NIVEAUX: Niveau[] = [
  { titre: 'Autour de ta note', ecarts: [0, -2, 0, 2, 0], melange: false, toleranceCents: 35 },
  { titre: 'Petits pas', ecarts: [0, 2, 4, 2, 0], melange: false, toleranceCents: 35 },
  { titre: 'Notes mélangées', ecarts: [0, -3, 2, 4, -1], melange: true, toleranceCents: 30 },
  { titre: 'Écarts plus grands', ecarts: [-5, -3, 0, 3, 5], melange: true, toleranceCents: 25 },
];

/** Limites de la note confortable : laisse la place aux écarts sans aller dans des hauteurs extrêmes. */
export const BASE_MIN = 43;
export const BASE_MAX = 72;

export const borneNiveau = (n: number): number => Math.max(1, Math.min(NIVEAUX.length, Math.round(n)));

/** `zone` : zone confortable mesurée ; les notes qui en sortent sont ramenées à son bord (jamais au-delà de la note de base). */
export function notesSerie(niveau: number, base: number, alea: () => number = Math.random, zone?: { graveConf: number; aiguConf: number }): number[] {
  const n = NIVEAUX[borneNiveau(niveau) - 1]!;
  const e = [...n.ecarts];
  if (n.melange) {
    for (let i = e.length - 1; i > 0; i--) {
      const j = Math.floor(alea() * (i + 1));
      [e[i], e[j]] = [e[j]!, e[i]!];
    }
  }
  const bas = zone ? Math.min(base, zone.graveConf) : -Infinity;
  const haut = zone ? Math.max(base, zone.aiguConf) : Infinity;
  return e.map((x) => Math.max(bas, Math.min(haut, base + x)));
}

export interface Conseil {
  titre: string;
  constat: string;
  consigne: string;
}

const DERIVE_NOTABLE = 25;
const INSTABLE = 40;

export function conseiller(r: ResultatNote): Conseil {
  if (r.verdict === 'insuffisant' || r.cents === null) {
    return {
      titre: 'Pas assez de voix captée',
      constat: 'Je n’ai pas pu mesurer ta note, donc je ne te donne pas de résultat.',
      consigne: 'Rapproche-toi du téléphone et tiens un « ou » ou un « a » pendant trois secondes, sans t’arrêter.',
    };
  }
  const ecart = Math.abs(Math.round(r.cents));
  if (r.verdict === 'octave') {
    return {
      titre: r.octaves < 0 ? 'Bonne note, une octave plus bas' : 'Bonne note, une octave plus haut',
      constat: 'Tu as chanté la même note, mais pas à la même hauteur que le modèle.',
      consigne: 'Si c’est la hauteur la plus confortable pour toi, refais « Trouver ma note » : je placerai les exercices au bon endroit. Sinon, réécoute et recommence.',
    };
  }
  if (r.verdict === 'grave' || r.verdict === 'aigu') {
    const grave = r.verdict === 'grave';
    const loin = ecart >= 150;
    return {
      titre: grave ? 'Trop grave' : 'Trop aiguë',
      constat: `Tu es ${ecart} cents ${grave ? 'en dessous' : 'au-dessus'} de la note (100 cents = un demi-ton).`,
      consigne: loin
        ? 'Réécoute la note sans chanter, imagine-la dans ta tête, puis fredonne-la doucement bouche fermée avant d’ouvrir sur « ou ».'
        : grave
          ? 'Pars de ta note et glisse très doucement vers le haut jusqu’à ce que le point entre dans la zone verte. Sans chanter plus fort.'
          : 'Chante un peu plus doucement et laisse la note redescendre en glissant jusqu’à la zone verte.',
    };
  }
  const base = { titre: 'Juste !', constat: ecart <= 5 ? 'Tu es exactement sur la note.' : `Tu es à ${ecart} cents de la note, dans la zone juste.` };
  if (r.deriveCents !== null && Math.abs(r.deriveCents) >= DERIVE_NOTABLE) {
    const bas = r.deriveCents < 0;
    return {
      ...base,
      constat: `${base.constat} Elle ${bas ? 'descend' : 'monte'} de ${Math.abs(Math.round(r.deriveCents))} cents entre le début et la fin.`,
      consigne: bas ? 'Prends un souffle tranquille avant de partir et garde un filet d’air régulier jusqu’au bout.' : 'Garde la même force du début à la fin, sans pousser sur la fin de la note.',
    };
  }
  if (r.stabiliteCents !== null && r.stabiliteCents >= INSTABLE) {
    return { ...base, constat: `${base.constat} La hauteur bouge de ±${Math.round(r.stabiliteCents)} cents.`, consigne: 'Chante un peu moins fort, sur « ou », en cherchant une ligne bien droite.' };
  }
  return { ...base, consigne: 'Retiens la sensation et passe à la note suivante.' };
}

/** Une note de la série. `passee` = l'utilisatrice a choisi de ne pas la chanter. */
export interface NoteJouee {
  midi: number;
  verdict: Verdict | 'passee';
  cents: number | null;
  stabiliteCents: number | null;
  essais: number;
}

export function estJugee(n: NoteJouee): boolean {
  return n.verdict !== 'passee' && n.verdict !== 'insuffisant';
}

/** Monte ou descend d'un niveau selon les résultats. Il faut au moins 4 notes mesurées pour décider. */
export function niveauSuivant(niveau: number, notes: NoteJouee[]): number {
  const jugees = notes.filter(estJugee);
  if (jugees.length < 4) return borneNiveau(niveau);
  const justes = jugees.filter((n) => n.verdict === 'juste').length;
  if (justes >= 4) return borneNiveau(niveau + 1);
  if (justes <= 1) return borneNiveau(niveau - 1);
  return borneNiveau(niveau);
}
