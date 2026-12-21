import { describe, expect, it } from 'vitest';
import { evaluerTon } from '../../src/audio/capture/verification';
import { MoteurYin } from '../../src/audio/pitch/moteur';
import { bruitBlanc, signal } from './signaux';

const trames = (x: Float32Array) => new MoteurYin(48000).pousser(x);

describe('vérification par son de référence', () => {
  it('son capté à la bonne hauteur : ok', () => {
    const r = evaluerTon(trames(signal({ sampleRate: 48000, dureeS: 1, f: 440 })), 440);
    expect(r.verdict).toBe('ok');
    expect(Math.abs(r.ecartCents!)).toBeLessThan(2);
  });
  it('son capté décalé de 30 cents : écart signalé, valeur exacte', () => {
    const r = evaluerTon(trames(signal({ sampleRate: 48000, dureeS: 1, f: 440 * 2 ** (30 / 1200) })), 440);
    expect(r.verdict).toBe('ecart');
    expect(r.ecartCents!).toBeGreaterThan(28);
    expect(r.ecartCents!).toBeLessThan(32);
  });
  it('silence ou bruit : non capté, aucune mesure inventée', () => {
    for (const x of [new Float32Array(48000), bruitBlanc(48000, 1)]) {
      const r = evaluerTon(trames(x), 440);
      expect(r.verdict).toBe('non-capte');
      expect(r.mesureHz).toBeNull();
      expect(r.ecartCents).toBeNull();
    }
    expect(evaluerTon([], 440).verdict).toBe('non-capte');
  });
});
