// Parcours pédagogique de huit semaines. On passe d'une étape à la suivante quand les critères
// mesurés sont remplis, pas quand le calendrier avance.
import { mediane } from '../audio/pitch/stats';
import type { Prise, Seance } from '../data/models';

export interface Critere {
  texte: string;
  espace: string;
  atteint: (s: Seance[], prises: Prise[]) => boolean;
}

export interface Bloc {
  semaines: string;
  titre: string;
  objectifs: string[];
  criteres: Critere[];
}

const jours = (s: Seance[]) => new Set(s.map((x) => new Date(x.date).toDateString())).size;
const pratique = (n: number): Critere => ({ texte: `${n} jours de pratique au total`, espace: 'echauffement', atteint: (s) => jours(s) >= n });

const seriesReussies = (s: Seance[], niveauMin: number) =>
  s.filter((x) => x.espace === 'justesse' && Number(x.mesures.niveau ?? 1) >= niveauMin && Number(x.mesures.notesMesurees) >= 4 && Number(x.mesures.notesJustes) / Number(x.mesures.notesMesurees) >= 0.8).length;
const justesse = (niveau: number): Critere => ({
  texte: niveau === 1 ? '2 séries de justesse réussies à 80 %' : `2 séries de justesse réussies à 80 %, au niveau ${niveau} ou plus`, espace: 'justesse', atteint: (s) => seriesReussies(s, niveau) >= 2,
});

/** 3 essais réguliers (±3 dB au plus) parmi les 5 derniers d'au moins `dureeS` secondes. */
const souffle = (dureeS: number): Critere => ({
  texte: `3 souffles réguliers d’au moins ${dureeS} secondes`, espace: 'respiration',
  atteint: (s) => s.filter((x) => Number(x.mesures.expirationS) >= dureeS).slice(-5).filter((x) => typeof x.mesures.variationDb === 'number' && x.mesures.variationDb <= 3).length >= 3,
});

const exercices = (s: Seance[], espace: string) => new Set(s.filter((x) => x.espace === espace).map((x) => x.exercice));

export const PROGRAMME: Bloc[] = [
  {
    semaines: 'Semaines 1–2',
    titre: 'Fondations',
    objectifs: ['Respirer bas et expirer régulièrement', 'Tenir une note confortable', 'Reproduire une note entendue'],
    criteres: [pratique(4), souffle(5), justesse(1)],
  },
  {
    semaines: 'Semaines 3–4',
    titre: 'Placement et stabilité',
    objectifs: ['Explorer la résonance sur les voyelles', 'Stabiliser la hauteur sur la durée', 'Articuler sans crisper'],
    criteres: [
      pratique(8), justesse(2),
      { texte: 'Les 3 exercices guidés de placement essayés', espace: 'placement', atteint: (s) => exercices(s.filter((x) => typeof x.mesures.autoEvaluation === 'string'), 'placement').size >= 3 },
      { texte: 'Voyelles tenues stables (±25 cents) sur tes 3 derniers essais', espace: 'placement', atteint: (s) => {
        const v = s.filter((x) => x.exercice === 'Voyelles tenues' && typeof x.mesures.stabiliteCents === 'number').slice(-3).map((x) => Number(x.mesures.stabiliteCents));
        return v.length === 3 && mediane(v) <= 25;
      } },
    ],
  },
  {
    semaines: 'Semaines 5–6',
    titre: 'Étendue et puissance maîtrisée',
    objectifs: ['Glisser en douceur vers les aigus', 'Élargir la zone confortable', 'Gagner en volume sans forcer'],
    criteres: [
      pratique(12), justesse(3), souffle(8),
      { texte: '2 crescendos doux maîtrisés, sans pousser', espace: 'placement', atteint: (s) => s.filter((x) => x.exercice === 'Crescendo doux' && x.mesures.reussi === 1).length >= 2 },
      { texte: 'Zone confortable d’au moins une octave, sans effort', espace: 'etendue', atteint: (s) => s.some((x) => Number(x.mesures.aiguConf) - Number(x.mesures.graveConf) >= 12) },
    ],
  },
  {
    semaines: 'Semaines 7–8',
    titre: 'Interprétation et enregistrement',
    objectifs: ['Travailler des phrases chantées', 'Comparer plusieurs prises', 'Préparer ses propres chansons'],
    criteres: [
      pratique(16),
      { texte: '3 styles différents réussis (4 notes justes sur 5)', espace: 'styles', atteint: (s) => exercices(s.filter((x) => Number(x.mesures.notesJustes) >= 4), 'styles').size >= 3 },
      { texte: '2 prises d’une même chanson', espace: 'chansons', atteint: (_, prises) => {
        const n = new Map<string, number>();
        for (const p of prises) if (p.chansonId) n.set(p.chansonId, (n.get(p.chansonId) ?? 0) + 1);
        return [...n.values()].some((x) => x >= 2);
      } },
    ],
  },
];

export interface EtatParcours {
  /** Rang de l'étape en cours ; PROGRAMME.length si tout est acquis. */
  etape: number;
  criteres: { texte: string; espace: string; atteint: boolean }[];
}

/**
 * Rejoue les séances dans l'ordre : une étape acquise le reste, même après une mauvaise journée.
 * `acquise` = étape déjà retenue (les prises peuvent avoir été supprimées depuis).
 */
export function etatParcours(seances: Seance[], prises: Prise[], acquise = 0): EtatParcours {
  let etape = Math.min(acquise, PROGRAMME.length);
  const jour = seances.map((s) => new Date(s.date).toDateString());
  for (let i = 1; i <= seances.length; i++) {
    if (jour[i] === jour[i - 1]) continue; // un bilan par jour suffit, et reste rapide sur un long historique
    const passe = seances.slice(0, i);
    while (etape < PROGRAMME.length && PROGRAMME[etape]!.criteres.every((c) => c.atteint(passe, prises))) etape++;
  }
  return { etape, criteres: (PROGRAMME[etape]?.criteres ?? []).map((c) => ({ texte: c.texte, espace: c.espace, atteint: c.atteint(seances, prises) })) };
}
