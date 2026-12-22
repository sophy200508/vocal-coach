import { describe, expect, it } from 'vitest';
import { conseiller, niveauSuivant, NIVEAUX, notesSerie, type NoteJouee } from '../../src/coach/justesse';
import { MoteurYin } from '../../src/audio/pitch/moteur';
import { EcouteNote, evaluerNote, noteTenue, type Verdict } from '../../src/audio/pitch/tenue';
import { bruitBlanc, signal } from './signaux';

const VOIX = [1, 0.6, 0.45, 0.3];
const chanter = (f: number | ((t: number) => number), dureeS = 3) => new MoteurYin(48000).pousser(signal({ sampleRate: 48000, dureeS, f, harmoniques: VOIX }));
const cents = (c: number) => 220 * 2 ** (c / 1200);

describe('évaluation d’une note', () => {
  it('juste, trop grave, trop aigu, avec l’écart exact', () => {
    for (const [c, v] of [[0, 'juste'], [30, 'juste'], [-30, 'juste'], [-60, 'grave'], [60, 'aigu'], [-300, 'grave']] as [number, Verdict][]) {
      const r = evaluerNote(chanter(cents(c)), 220, 35);
      expect(r.verdict, `${c}`).toBe(v);
      expect(Math.abs(r.cents! - c)).toBeLessThan(3);
    }
  });
  it('même note à l’octave : signalé à part, jamais « juste »', () => {
    expect(evaluerNote(chanter(110), 220, 35)).toMatchObject({ verdict: 'octave', octaves: -1 });
    expect(evaluerNote(chanter(440), 220, 35)).toMatchObject({ verdict: 'octave', octaves: 1 });
  });
  it('attaque par en dessous : ignorée dans la médiane, temps d’atteinte mesuré', () => {
    const r = evaluerNote(chanter((t) => cents(t < 0.6 ? -200 + (200 * t) / 0.6 : 0)), 220, 35);
    expect(r.verdict).toBe('juste');
    expect(r.atteinteS!).toBeGreaterThan(0.3);
    expect(r.atteinteS!).toBeLessThan(0.8);
  });
  it('note qui descend : dérive négative', () => {
    const r = evaluerNote(chanter((t) => cents(25 - 20 * t)), 220, 35);
    expect(r.deriveCents!).toBeLessThan(-25);
    expect(conseiller(r).constat).toMatch(/descend/);
  });
  it('silence, bruit ou son trop court : aucun résultat', () => {
    const m = () => new MoteurYin(48000);
    for (const t of [[], m().pousser(new Float32Array(144000)), m().pousser(bruitBlanc(48000, 3)), chanter(220, 0.7)]) {
      expect(evaluerNote(t, 220, 35)).toMatchObject({ verdict: 'insuffisant', cents: null, stabiliteCents: null });
    }
  });
  it('note libre : trouvée si tenue, refusée si glissée', () => {
    expect(noteTenue(chanter(196))!).toBeCloseTo(196, 0);
    expect(noteTenue(chanter((t) => 150 * 2 ** (t / 3)))).toBeNull();
  });
});

describe('écoute', () => {
  it('attend la voix puis s’arrête après la durée prévue', () => {
    const e = new EcouteNote(2, 8);
    const trames = new MoteurYin(48000).pousser(Float32Array.from([...new Float32Array(48000), ...signal({ sampleRate: 48000, dureeS: 3, f: 220 })]));
    const etats = trames.map((t) => e.ajouter(t));
    expect(etats[10]).toBe('attente');
    const fin = etats.indexOf('fini');
    expect(trames[fin]!.t).toBeGreaterThan(2.9);
    expect(trames[fin]!.t).toBeLessThan(3.2);
  });
  it('abandonne si personne ne chante', () => {
    const e = new EcouteNote(2, 3);
    expect(new MoteurYin(48000).pousser(new Float32Array(48000 * 4)).map((t) => e.ajouter(t))).toContain('rien');
  });
});

describe('séries et niveaux', () => {
  const note = (verdict: NoteJouee['verdict']): NoteJouee => ({ midi: 57, verdict, cents: 0, stabiliteCents: 5, essais: 1 });
  const serie = (...v: NoteJouee['verdict'][]) => v.map(note);
  it('les notes restent à moins de 5 demi-tons de la note confortable', () => {
    NIVEAUX.forEach((_, i) => {
      const s = notesSerie(i + 1, 57);
      expect(s).toHaveLength(5);
      expect(Math.max(...s.map((m) => Math.abs(m - 57)))).toBeLessThanOrEqual(5);
    });
  });
  it('monte à 4 justes, descend à 1, reste sinon, reste borné', () => {
    const j = 'juste', g = 'grave';
    expect(niveauSuivant(1, serie(j, j, j, j, g))).toBe(2);
    expect(niveauSuivant(2, serie(j, j, j, g, g))).toBe(2);
    expect(niveauSuivant(2, serie(j, g, g, g, g))).toBe(1);
    expect(niveauSuivant(1, serie(g, g, g, g, g))).toBe(1);
    expect(niveauSuivant(4, serie(j, j, j, j, j))).toBe(4);
  });
  it('ne décide rien si trop de notes sont passées ou non mesurées', () => {
    expect(niveauSuivant(2, serie('grave', 'passee', 'insuffisant', 'grave', 'grave'))).toBe(2);
  });
  it('mauvaise captation : aucun résultat annoncé', () => {
    expect(conseiller(evaluerNote([], 220, 35)).constat).toMatch(/pas pu mesurer/);
  });
});
