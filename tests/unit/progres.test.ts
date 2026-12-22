import { describe, expect, it } from 'vitest';
import { seanceDuJour } from '../../src/coach/bilan';
import { etatParcours, PROGRAMME } from '../../src/coach/programme';
import { debutSemaine, indicateurs, notesSuivies, objectifsSemaine } from '../../src/coach/progres';
import type { Prise, Reglages, Seance } from '../../src/data/models';

const R: Reglages = { prenom: '', creeLe: '' };
const ZONE = { graveObs: 48, aiguObs: 66, graveConf: 50, aiguConf: 64 };
const MARDI = new Date(2026, 11, 22, 18);
let n = 0;
/** Séance un jour donné de décembre 2026. */
const s = (jour: number, espace: string, mesures: Seance['mesures'], exercice = 'SSS'): Seance => ({ id: `${n++}`, date: new Date(2026, 11, jour, 10).toISOString(), espace, exercice, dureeS: 30, mesures });
const serie = (jour: number, justes = 5, niveau = 1, ecart = 10) => s(jour, 'justesse', { niveau, notesJustes: justes, notesMesurees: 5, ecartMedianCents: ecart, detail: '57:juste:2' }, `Niveau ${niveau}`);
const souffle = (jour: number, d = 6, v = 2, son = 'SSS') => s(jour, 'respiration', { expirationS: d, variationDb: v, penteDb: 0 }, son);
const par = (x: Seance[], id: string) => indicateurs(x).find((i) => i.id === id)!;

describe('évolution', () => {
  it('moins de 6 mesures : aucune conclusion', () => {
    expect(par([1, 2, 3, 4, 5].map((j) => serie(j, 5, 1, 50 - j * 8)), 'ecart')).toMatchObject({ tendance: 'attente', texte: expect.stringMatching(/Encore 1 mesure /) });
    expect(par([], 'ecart').points).toEqual([]);
  });
  it('mieux, moins bien, stable', () => {
    const t = (v: number[]) => par(v.map((e, j) => serie(j + 1, 5, 1, e)), 'ecart').tendance;
    expect(t([40, 42, 38, 20, 18, 22])).toBe('mieux');
    expect(t([20, 18, 22, 40, 42, 38])).toBe('moins');
    expect(t([20, 22, 21, 19, 18, 20])).toBe('stable');
  });
  it('souffle : ne mélange pas les sons', () => {
    const i = par([souffle(1, 6), souffle(2, 20, 2, 'OU'), souffle(3, 7)], 'duree');
    expect(i.points.map((p) => p.valeur)).toEqual([6, 7]);
    expect(i.titre).toMatch(/sss/);
  });
});

it('notes maîtrisées : 5 derniers passages, 3 au minimum, non mesurées ignorées', () => {
  const d = (detail: string) => s(1, 'justesse', { detail });
  const r = notesSuivies([d('57:grave:-60 57:juste:1 57:juste:1'), d('57:juste:1 57:juste:1 57:juste:1 59:juste:1 59:juste:0'), d('60:insuffisant 60:passee 62:octave:3')]);
  expect(r).toEqual([
    { midi: 57, justes: 5, essais: 5, maitrisee: true },
    { midi: 59, justes: 2, essais: 2, maitrisee: false },
    { midi: 62, justes: 0, essais: 1, maitrisee: false },
  ]);
});

describe('objectifs de la semaine', () => {
  it('semaine du lundi, y compris le dimanche', () => {
    expect(debutSemaine(new Date(2026, 11, 27, 23)).getDate()).toBe(21);
    expect(debutSemaine(new Date(2026, 11, 21, 0)).getDate()).toBe(21);
  });
  it('stables pendant la semaine, seul l’avancement change', () => {
    const avant = [serie(15, 2), souffle(16)];
    const o1 = objectifsSemaine(avant, R, MARDI);
    const o2 = objectifsSemaine([...avant, serie(21), serie(21), serie(22), s(22, 'etendue', { graveConf: 50, aiguConf: 64 })], { ...R, etendue: ZONE }, MARDI);
    expect(o2.map((o) => [o.id, o.cible])).toEqual(o1.map((o) => [o.id, o.cible]));
    expect(o1.map((o) => o.id)).toEqual(['regularite', 'justesse', 'etendue']);
    expect(o2.map((o) => o.fait)).toEqual([2, 2, 1]);
  });
  it('régularité : un jour de plus que la semaine passée, entre 3 et 5', () => {
    const c = (j: number[]) => objectifsSemaine(j.map((x) => souffle(x)), R, MARDI)[0]!.cible;
    expect([c([15]), c([14, 15, 16]), c([14, 15, 16, 17, 18, 19])]).toEqual([3, 4, 5]);
  });
  it('premier jour un dimanche : objectif d’un seul jour', () => {
    expect(objectifsSemaine([], R, new Date(2026, 11, 27, 12)).every((o) => o.cible === 1)).toBe(true);
  });
  it('gêne récente : aucun objectif', () => {
    expect(objectifsSemaine([s(22, 'etendue', { ressenti: 'gene' })], R, MARDI)).toEqual([]);
  });
});

describe('parcours', () => {
  const bloc1 = [1, 2, 3, 4].flatMap((j) => [serie(j), souffle(j)]);
  it('n’avance pas sans résultats, ni avec le seul calendrier', () => {
    expect(etatParcours([], []).etape).toBe(0);
    expect(etatParcours([1, 5, 9, 13, 17].map((j) => serie(j, 1)), []).etape).toBe(0);
    expect(etatParcours(bloc1.slice(0, 6), []).etape).toBe(0); // 3 jours seulement
  });
  it('étape 1 acquise, puis gardée après de mauvais souffles', () => {
    expect(etatParcours(bloc1, []).etape).toBe(1);
    expect(etatParcours([...bloc1, ...[5, 6, 7, 8, 9].map((j) => souffle(j, 6, 9))], []).etape).toBe(1);
  });
  it('parcours complet atteignable', () => {
    const suite = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].flatMap((j) => [serie(j, 5, 3), souffle(j, 9)]);
    const placement = ['Résonance « mmm »', 'Test du nez pincé', 'Articulation'].map((e) => s(16, 'placement', { autoEvaluation: 'ok' }, e));
    const voyelles = [1, 2, 3].map(() => s(16, 'placement', { stabiliteCents: 12 }, 'Voyelles tenues'));
    const cres = [1, 2].map(() => s(16, 'placement', { gainDb: 8, reussi: 1 }, 'Crescendo doux'));
    const styles = ['Pop', 'Jazz', 'Rock'].map((e) => s(16, 'styles', { notesJustes: 5, notesMesurees: 5 }, e));
    const tout = [...bloc1, ...suite, ...placement, ...voyelles, ...cres, s(16, 'etendue', { graveConf: 50, aiguConf: 62 }), ...styles];
    expect(etatParcours(tout, []).etape).toBe(3);
    const p = { chansonId: 'c' } as Prise;
    expect(etatParcours(tout, [p, p])).toEqual({ etape: PROGRAMME.length, criteres: [] });
  });
  it('la séance du jour suit l’étape en cours et ne change pas après une première mesure d’étendue', () => {
    const p = seanceDuJour(bloc1, { ...R, etendue: ZONE }, MARDI);
    expect(p.find((e) => e.espace === 'placement')!.pourquoi).toMatch(/^Pour ton parcours/);
    const avant = seanceDuJour(bloc1, R, MARDI).map((e) => e.espace);
    expect(seanceDuJour([...bloc1, s(22, 'etendue', { graveConf: 50, aiguConf: 64 })], { ...R, etendue: ZONE }, MARDI).map((e) => e.espace)).toEqual(avant);
  });
});
