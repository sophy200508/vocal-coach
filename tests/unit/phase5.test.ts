import { describe, expect, it } from 'vitest';
import { EcouteSouffle, mesurerSouffle } from '../../src/audio/breath/souffle';
import { extremes } from '../../src/audio/pitch/etendue';
import { MoteurYin } from '../../src/audio/pitch/moteur';
import { apresGlissando, apresPalier, palier } from '../../src/coach/etendue';
import { notesSerie } from '../../src/coach/justesse';
import { bonSon, conseillerSouffle, objectif } from '../../src/coach/souffle';
import type { Seance } from '../../src/data/models';
import { bruitBlanc, signal } from './signaux';

const SR = 48000;
const coller = (...x: Float32Array[]) => {
  const r = new Float32Array(x.reduce((a, b) => a + b.length, 0));
  let i = 0;
  for (const b of x) { r.set(b, i); i += b.length; }
  return r;
};
const fond = (s: number) => bruitBlanc(SR, s, 0.0008);
function souffler(x: Float32Array) {
  const e = new EcouteSouffle();
  let etat = 'calibrage';
  for (const t of new MoteurYin(SR).pousser(x)) {
    etat = e.ajouter(t);
    if (['fini', 'rien', 'bruyant'].includes(etat)) break;
  }
  return { etat, m: etat === 'fini' ? mesurerSouffle(e.trames, e.bruitDb) : null };
}

describe('souffle', () => {
  it('SSS régulier de 6 s : durée exacte à 0,15 s près, régulier, sans voix', () => {
    const { m } = souffler(coller(fond(2), bruitBlanc(SR, 6, 0.05), fond(1)));
    expect(Math.abs(m!.dureeS - 6)).toBeLessThan(0.15);
    expect(m!.variationDb!).toBeLessThan(1);
    expect(bonSon('SSS', m!)).toBe(true);
    expect(bonSon('ZZZ', m!)).toBe(false);
  });
  it('son qui faiblit : pente négative et conseil adapté', () => {
    const x = bruitBlanc(SR, 6, 0.1).map((v, i) => v * 10 ** ((-12 * i) / (6 * SR) / 20));
    const { m } = souffler(coller(fond(2), x, fond(1)));
    expect(m!.penteDb!).toBeLessThan(-5);
    expect(conseillerSouffle('SSS', m!, null).constat).toMatch(/faiblit/);
  });
  it('voyelle : reconnue comme voisée, refusée pour SSS', () => {
    const { m } = souffler(coller(fond(2), signal({ sampleRate: SR, dureeS: 4, f: 220, amplitude: 0.1 }), fond(1)));
    expect(bonSon('Voyelle', m!)).toBe(true);
    expect(conseillerSouffle('SSS', m!, 5).consigne).toMatch(/pas enregistré/);
  });
  it('une inspiration brève ne compte pas, une micro-coupure ne coupe pas', () => {
    const { m } = souffler(coller(fond(1.5), bruitBlanc(SR, 0.5, 0.02), fond(1), bruitBlanc(SR, 2, 0.05), fond(0.2), bruitBlanc(SR, 2, 0.05), fond(1)));
    expect(Math.abs(m!.dureeS - 4.2)).toBeLessThan(0.2);
  });
  it('silence = rien, pièce bruyante = bruyant, jamais de mesure', () => {
    expect(souffler(fond(12))).toEqual({ etat: 'rien', m: null });
    expect(souffler(bruitBlanc(SR, 3, 0.2))).toEqual({ etat: 'bruyant', m: null });
  });
  it('objectif : absent au départ, +10 % de la médiane, plafonné à 25 s', () => {
    const s = (d: number): Seance => ({ id: `${d}`, date: '', espace: 'respiration', exercice: 'SSS', dureeS: d, mesures: { expirationS: d } });
    expect(objectif('SSS', [])).toBeNull();
    expect(objectif('SSS', [s(9), s(10), s(12)])).toBe(11);
    expect(objectif('SSS', [s(38)])).toBe(25);
    expect(objectif('ZZZ', [s(10)])).toBeNull();
  });
});

describe('étendue', () => {
  it('glissando 131 → 392 Hz : extrêmes à moins d’un demi-ton, jamais au-delà', () => {
    const x = extremes(new MoteurYin(SR).pousser(signal({ sampleRate: SR, dureeS: 5, f: (t) => 130.8 * 2 ** ((19 * t) / 5 / 12), harmoniques: [1, 0.5, 0.3] })))!;
    expect(x.grave).toBeGreaterThanOrEqual(47.9);
    expect(x.grave).toBeLessThan(49);
    expect(x.aigu).toBeLessThanOrEqual(67.1);
    expect(x.aigu).toBeGreaterThan(66);
  });
  it('un bip aigu très court et le silence sont ignorés', () => {
    const p = (x: Float32Array) => extremes(new MoteurYin(SR).pousser(x));
    const x = p(coller(signal({ sampleRate: SR, dureeS: 2, f: 220 }), new Float32Array(SR / 4), signal({ sampleRate: SR, dureeS: 0.15, f: 880 }), new Float32Array(SR / 4)))!;
    expect(x.aigu).toBeCloseTo(57, 0);
    expect(p(new Float32Array(SR))).toBeNull();
  });
  it('la zone confortable ne grandit que si c’est facile', () => {
    const z = apresGlissando(null, { grave: 50, aigu: 66 }, 'facile');
    expect(z).toEqual({ graveObs: 50, aiguObs: 66, graveConf: 52, aiguConf: 64 });
    expect(apresGlissando(z, { grave: 48, aigu: 72 }, 'gene')).toEqual({ graveObs: 48, aiguObs: 72, graveConf: 52, aiguConf: 64 });
    expect(palier(z, 'aigu')).toBe(65);
    expect(apresPalier(z, 'aigu', 65, true, 'facile').aiguConf).toBe(65);
    expect(apresPalier(z, 'aigu', 65, true, 'serre').aiguConf).toBe(64);
    expect(apresPalier(z, 'aigu', 65, false, 'facile')).toEqual(z);
    expect(palier(z, 'grave')).toBe(51);
  });
  it('les exercices de justesse restent dans la zone confortable', () => {
    expect(notesSerie(2, 57, Math.random, { graveConf: 55, aiguConf: 60 })).toEqual([57, 59, 60, 59, 57]);
    expect(notesSerie(2, 57, Math.random, { graveConf: 59, aiguConf: 70 })[0]).toBe(57);
  });
});
