import { describe, expect, it } from 'vitest';
import { MoteurYin } from '../../src/audio/pitch/moteur';
import { evaluerMotif } from '../../src/audio/pitch/motif';
import { midiVersHz } from '../../src/audio/pitch/notes';
import { analyserParcours, ecartsSignes, seanceDuJour } from '../../src/coach/bilan';
import { placerMotif, STYLES } from '../../src/coach/styles';
import { pourOral } from '../../src/coach/voix';
import type { Reglages, Seance } from '../../src/data/models';
import { signal } from './signaux';

const MAINTENANT = new Date('2026-12-22T18:00:00');
const R: Reglages = { prenom: '', creeLe: '', etendue: { graveObs: 48, aiguObs: 66, graveConf: 50, aiguConf: 64 } };
let n = 0;
const s = (espace: string, mesures: Seance['mesures'], date = '2026-12-20T10:00:00'): Seance => ({ id: `${n++}`, date, espace, exercice: 'SSS', dureeS: 30, mesures });
const serie = (detail: string, justes: number, stab = 8, date?: string) => s('justesse', { notesJustes: justes, notesMesurees: 5, stabiliteMedianeCents: stab, detail }, date);
const souffle = (variationDb: number, penteDb: number) => s('respiration', { expirationS: 8, variationDb, penteDb });
const ids = (x: Seance[], r = R) => analyserParcours(x, r, MAINTENANT).map((c) => c.id);

describe('constats du coach', () => {
  it('sans donnée : propose de mesurer, n’affirme rien', () => {
    expect(ids([], { prenom: '', creeLe: '' })).toEqual(['justesse', 'souffle', 'etendue']);
    expect(analyserParcours([], R, MAINTENANT)[0]!.constat).toMatch(/aucune série/);
  });
  it('tendance trop grave ou trop aiguë, avec l’écart mesuré', () => {
    const c = analyserParcours([serie('57:grave:-40 55:grave:-38 57:juste:-20 59:grave:-50 57:juste:-30', 2)], R, MAINTENANT)[0]!;
    expect(c.id).toBe('tendance');
    expect(c.constat).toMatch(/2 notes justes sur 5.*38 cents en dessous/);
    expect(analyserParcours([serie('57:aigu:40 55:aigu:38 57:juste:20 59:aigu:50 57:juste:30', 2)], R, MAINTENANT)[0]!.titre).toMatch(/trop haut/);
  });
  it('octaves et notes non mesurées exclues de la tendance', () => {
    expect(ecartsSignes(serie('57:octave:-3 55:insuffisant 57:passee 59:grave:-60', 0))).toEqual([-60]);
  });
  it('souffle qui faiblit, irrégulier ou correct', () => {
    const j = serie('57:juste:2 57:juste:-3 57:juste:1 57:juste:0 57:juste:4', 5);
    expect(analyserParcours([j, souffle(2, -7)], R, MAINTENANT).map((c) => c.titre)).toEqual(['Ton souffle faiblit en route']);
    expect(analyserParcours([j, souffle(4.2, 0)], R, MAINTENANT)[0]!.constat).toMatch(/4,2 dB/);
    expect(ids([j, souffle(1, 0)])).toEqual([]);
  });
  it('notes instables : renvoie vers les voyelles', () => {
    expect(ids([serie('57:juste:2', 5, 32), souffle(1, 0)])).toEqual(['stabilite']);
  });
  it('gêne récente : repos seulement ; ancienne : ignorée', () => {
    const gene = (d: string) => s('etendue', { ressenti: 'gene' }, d);
    expect(ids([gene('2026-12-22T09:00:00')])).toEqual(['repos']);
    expect(seanceDuJour([gene('2026-12-22T09:00:00')], R, MAINTENANT).map((e) => e.espace)).toEqual(['respiration']);
    expect(ids([gene('2026-12-15T09:00:00')])).not.toContain('repos');
  });
});

describe('séance du jour', () => {
  it('échauffement d’abord, 4 étapes différentes', () => {
    const p = seanceDuJour([], { prenom: '', creeLe: '' }, MAINTENANT).map((e) => e.espace);
    expect(p[0]).toBe('echauffement');
    expect(new Set(p).size).toBe(4);
  });
  it('coche ce qui est fait aujourd’hui sans changer le plan', () => {
    const avant = seanceDuJour([], R, MAINTENANT);
    const apres = seanceDuJour([serie('57:juste:2', 5, 8, '2026-12-22T10:00:00')], R, MAINTENANT);
    expect(apres.map((e) => e.espace)).toEqual(avant.map((e) => e.espace));
    expect(apres.filter((e) => e.faite).map((e) => e.espace)).toEqual(['justesse']);
  });
});

describe('motifs de style', () => {
  it('toujours dans la zone confortable, ou refusés', () => {
    for (const st of STYLES) {
      const m = placerMotif(st.motif, 57, R.etendue)!;
      expect(Math.min(...m)).toBeGreaterThanOrEqual(50);
      expect(Math.max(...m)).toBeLessThanOrEqual(64);
      expect(m.map((x) => x - m[0]!)).toEqual(st.motif);
      expect(placerMotif(st.motif, 57)).not.toBeNull();
    }
    expect(placerMotif([0, 10], 57, { ...R.etendue!, graveConf: 55, aiguConf: 60 })).toBeNull();
  });
  it('note par note : justes, fausse note repérée, silence non noté', () => {
    const midis = [57, 61, 64, 61, 59];
    const chante = (x: number[]) => new MoteurYin(48000).pousser(signal({ sampleRate: 48000, dureeS: 5, f: (t) => midiVersHz(x[Math.min(4, Math.floor(t))]!), harmoniques: [1, 0.5] }));
    expect(evaluerMotif(chante(midis), midis, 1, 50).map((x) => x.verdict)).toEqual(new Array(5).fill('juste'));
    const r = evaluerMotif(chante([57, 61, 62.8, 61, 59]), midis, 1, 50);
    expect(r[2]!.verdict).toBe('grave');
    expect(r[2]!.cents!).toBeCloseTo(-120, -1);
    expect(r.filter((x) => x.verdict === 'juste')).toHaveLength(4);
    expect(evaluerMotif([], midis, 1, 50).every((x) => x.verdict === 'insuffisant' && x.cents === null)).toBe(true);
  });
});

it('texte adapté à l’oral', () => {
  expect(pourOral('Chante « ou » à ±3 dB, La♯2')).toBe('Chante ou à plus ou moins 3 décibels, La dièse 2');
});
