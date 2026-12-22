// Progrès : courbes, notes maîtrisées et objectifs de la semaine.
// Tout est calculé à partir des séances enregistrées ; trop peu de mesures = aucune conclusion.
import { mediane } from '../audio/pitch/stats';
import type { Reglages, Seance } from '../data/models';
import { analyserParcours, besoinRepos, reglagesAvant } from './bilan';

export interface Indicateur {
  id: string;
  titre: string;
  explication: string;
  unite: string;
  points: { date: string; valeur: number }[];
  tendance: 'mieux' | 'moins' | 'stable' | 'attente';
  texte: string;
}

/** Il faut deux groupes de trois mesures qui ne se recouvrent pas. */
export const MESURES_TENDANCE = 6;

function indicateur(id: string, titre: string, explication: string, unite: string, points: Indicateur['points'], sens: 1 | -1, seuil: number): Indicateur {
  const base = { id, titre, explication, unite, points };
  const manque = MESURES_TENDANCE - points.length;
  if (manque > 0) return { ...base, tendance: 'attente', texte: `Encore ${manque} mesure${manque > 1 ? 's' : ''} avant de pouvoir parler d’évolution.` };
  const v = points.map((p) => p.valeur);
  const avant = mediane(v.slice(0, 3));
  const apres = mediane(v.slice(-3));
  const ecart = (apres - avant) * sens;
  const tendance = Math.abs(ecart) < seuil ? 'stable' : ecart > 0 ? 'mieux' : 'moins';
  const de = `de ${nombre(avant)} à ${nombre(apres)} ${unite}`;
  return {
    ...base, tendance,
    texte: tendance === 'stable' ? `Stable : ${de}, entre tes trois premières et tes trois dernières mesures.`
      : tendance === 'mieux' ? `En progrès : ${de}, entre tes trois premières et tes trois dernières mesures.`
        : `Moins bon en ce moment : ${de}. C’est normal avec la fatigue ou un niveau plus difficile.`,
  };
}

export const nombre = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');

const serieDe = (s: Seance[], valeur: (m: Seance['mesures']) => unknown) =>
  s.map((x) => ({ date: x.date, valeur: valeur(x.mesures) })).filter((p): p is { date: string; valeur: number } => typeof p.valeur === 'number' && Number.isFinite(p.valeur));

export function indicateurs(seances: Seance[]): Indicateur[] {
  const justesse = seances.filter((s) => s.espace === 'justesse');
  const souffles = seances.filter((s) => typeof s.mesures.expirationS === 'number');
  // Un « sss » et une voyelle ne se comparent pas : on suit le son le plus travaillé.
  const comptes = new Map<string, number>();
  for (const s of souffles) comptes.set(s.exercice, (comptes.get(s.exercice) ?? 0) + 1);
  const son = [...comptes].sort((a, b) => b[1] - a[1])[0]?.[0];
  const memeSon = souffles.filter((s) => s.exercice === son);
  const surSon = son ? ` sur « ${son.toLowerCase()} »` : '';
  return [
    indicateur('ecart', 'Justesse', 'Écart habituel avec la note demandée. Plus c’est bas, plus c’est juste.', 'cents', serieDe(justesse, (m) => m.ecartMedianCents), -1, 5),
    indicateur('stabilite', 'Stabilité des notes', 'Variation pendant la tenue. Plus c’est bas, plus la note est stable.', 'cents', serieDe(justesse, (m) => m.stabiliteMedianeCents), -1, 5),
    indicateur('duree', `Durée du souffle${surSon}`, 'Durée d’une expiration sonore. Ce n’est pas une mesure de ta capacité pulmonaire.', 's', serieDe(memeSon, (m) => m.expirationS), 1, 1.5),
    indicateur('regularite', `Régularité du souffle${surSon}`, 'Variation du volume. Plus c’est bas, plus ton souffle est régulier.', 'dB', serieDe(memeSon, (m) => m.variationDb), -1, 0.7),
    indicateur('zone', 'Zone confortable', 'Nombre de demi-tons entre ta note la plus grave et la plus aiguë chantées sans effort.', 'demi-tons',
      serieDe(seances, (m) => (typeof m.graveConf === 'number' && typeof m.aiguConf === 'number' ? m.aiguConf - m.graveConf : null)), 1, 1),
  ];
}

export interface NoteSuivie {
  midi: number;
  justes: number;
  essais: number;
  maitrisee: boolean;
}

/** Sur les 5 derniers passages de chaque note : maîtrisée si au moins 3 passages et 80 % de justes. */
export function notesSuivies(seances: Seance[]): NoteSuivie[] {
  const passages = new Map<number, boolean[]>();
  for (const s of seances) {
    if (s.espace !== 'justesse' && s.espace !== 'styles') continue;
    for (const n of String(s.mesures.detail ?? '').split(' ')) {
      const [midi, verdict] = n.split(':');
      if (!midi || !Number.isFinite(Number(midi)) || !verdict || verdict === 'insuffisant' || verdict === 'passee') continue;
      passages.set(Number(midi), [...(passages.get(Number(midi)) ?? []), verdict === 'juste'].slice(-5));
    }
  }
  return [...passages].sort((a, b) => a[0] - b[0]).map(([midi, p]) => {
    const justes = p.filter(Boolean).length;
    return { midi, justes, essais: p.length, maitrisee: p.length >= 3 && justes / p.length >= 0.8 };
  });
}

export const cleJour = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function debutSemaine(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}

export const joursPratiques = (s: Seance[]) => new Set(s.map((x) => cleJour(new Date(x.date)))).size;

export interface Objectif {
  id: string;
  texte: string;
  pourquoi: string;
  espace: string | null;
  fait: number;
  cible: number;
}

const TEXTES: Record<string, string> = {
  justesse: 'Travailler ta justesse', respiration: 'Travailler ton souffle', etendue: 'Repérer ta zone confortable', placement: 'Travailler tes voyelles et ton placement',
};

/**
 * Trois objectifs au plus, fixés sur les résultats d'avant lundi : ils ne bougent pas en cours de semaine.
 * Ils comptent des jours de pratique, jamais une performance à forcer. Liste vide = repos conseillé.
 */
export function objectifsSemaine(seances: Seance[], reglages: Reglages, maintenant = new Date()): Objectif[] {
  if (besoinRepos(seances, maintenant)) return [];
  const lundi = debutSemaine(maintenant);
  const avant = seances.filter((s) => new Date(s.date) < lundi);
  const semaine = seances.filter((s) => new Date(s.date) >= lundi);
  const lundiDernier = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() - 7);
  const passes = joursPratiques(avant.filter((s) => new Date(s.date) >= lundiDernier));
  // Tout début : on ne demande pas plus de jours qu'il n'en reste.
  const premier = avant.length ? lundi : semaine[0] ? new Date(semaine[0].date) : maintenant;
  const restants = 7 - ((premier.getDay() + 6) % 7);
  const borne = (n: number) => Math.min(n, restants);

  const objectifs: Objectif[] = [{
    id: 'regularite', texte: 'Pratiquer régulièrement', espace: null,
    pourquoi: passes ? `La semaine dernière : ${passes} jour${passes > 1 ? 's' : ''}.` : 'Des séances courtes et fréquentes valent mieux qu’une longue.',
    fait: joursPratiques(semaine), cible: borne(Math.max(3, Math.min(5, passes + 1))),
  }];
  const ajouter = (espace: string, pourquoi: string, cible: number) => {
    if (objectifs.length < 3 && !objectifs.some((o) => o.espace === espace)) {
      objectifs.push({ id: espace, texte: TEXTES[espace]!, pourquoi, espace, fait: joursPratiques(semaine.filter((s) => s.espace === espace)), cible: borne(cible) });
    }
  };
  for (const c of analyserParcours(avant, reglagesAvant(seances, reglages, lundi), lundi)) {
    if (c.id !== 'repos') ajouter(c.espace, `${c.titre}.`, c.id === 'etendue' ? 1 : 2);
  }
  ajouter('justesse', 'Pour entretenir tes acquis.', 2);
  ajouter('respiration', 'Pour entretenir tes acquis.', 2);
  return objectifs;
}
