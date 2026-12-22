import { describe, expect, it } from 'vitest';
import type { Trame } from '../../src/audio/pitch/types';
import { conseillerCrescendo, mesurerCrescendo } from '../../src/coach/puissance';

/** 5 s de note : volume et hauteur évoluent linéairement. */
const chant = (gain: number, cents: number, voix = true): Trame[] =>
  Array.from({ length: 250 }, (_, i) => {
    const p = i / 249;
    return { t: i * 0.02, f0: voix ? 220 * 2 ** ((cents * p) / 1200) : null, clarity: voix ? 0.95 : 0, rmsDb: -35 + gain * p, voiced: voix };
  });
const titre = (g: number, c: number) => conseillerCrescendo(mesurerCrescendo(chant(g, c), 220)).titre;

describe('crescendo doux', () => {
  it('montée douce et note stable : maîtrisé', () => {
    const m = mesurerCrescendo(chant(12, 5), 220)!;
    expect(m.reussi).toBe(true);
    expect(m.gainDb).toBeGreaterThan(8);
    expect(m.gainDb).toBeLessThan(12);
  });
  it('chaque défaut a son conseil', () => {
    expect(titre(1, 0)).toBe('Le volume change peu');
    expect(titre(-10, 0)).toBe('Le volume change peu');
    expect(titre(30, 0)).toBe('Trop fort, trop vite');
    expect(titre(12, 100)).toBe('La note monte avec le volume');
    expect(titre(12, -100)).toBe('La note baisse avec le volume');
  });
  it('pas de voix : aucun résultat', () => {
    expect(mesurerCrescendo(chant(12, 0, false), 220)).toBeNull();
    expect(mesurerCrescendo([], 220)).toBeNull();
  });
});
