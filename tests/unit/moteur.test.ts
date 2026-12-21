import { describe, expect, it } from 'vitest';
import { MoteurYin } from '../../src/audio/pitch/moteur';
import { ecartCents, noteLaPlusProche, nomNote, hzVersMidi, midiVersHz } from '../../src/audio/pitch/notes';
import { LissageMedian, mediane, stabilite } from '../../src/audio/pitch/stats';
import type { Trame } from '../../src/audio/pitch/types';
import { bruitBlanc, signal } from './signaux';

/** Pousse un signal par blocs de 128 (taille réelle d'un AudioWorklet) et renvoie toutes les trames. */
function analyser(x: Float32Array, sampleRate: number, bloc = 128): Trame[] {
  const m = new MoteurYin(sampleRate);
  const trames: Trame[] = [];
  for (let i = 0; i < x.length; i += bloc) trames.push(...m.pousser(x.subarray(i, Math.min(x.length, i + bloc))));
  return trames;
}

const VOIX = [1, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08]; // spectre riche, proche d'une voix
const FREQS = [65.4, 82.4, 110, 130.8, 164.8, 196, 220, 261.6, 329.6, 440, 523.3, 659.3, 880, 1046.5];

function pireErreur(trames: Trame[], f: number): number {
  const voisees = trames.filter((t) => t.voiced);
  expect(voisees.length).toBeGreaterThan(trames.length * 0.9);
  return Math.max(...voisees.map((t) => Math.abs(ecartCents(t.f0!, f))));
}

describe('notes', () => {
  it('nomme en notation française (La3 = 440 Hz)', () => {
    expect(nomNote(69)).toBe('La3');
    expect(nomNote(60)).toBe('Do3');
    expect(nomNote(48)).toBe('Do2');
    expect(noteLaPlusProche(220).nom).toBe('La2');
  });
  it('calcule les cents', () => {
    expect(ecartCents(440, 440)).toBeCloseTo(0);
    expect(ecartCents(880, 440)).toBeCloseTo(1200);
    expect(noteLaPlusProche(440 * 2 ** (30 / 1200)).cents).toBeCloseTo(30, 5);
    expect(noteLaPlusProche(440 * 2 ** (-30 / 1200)).cents).toBeCloseTo(-30, 5);
    expect(midiVersHz(hzVersMidi(311.13))).toBeCloseTo(311.13, 6);
  });
});

describe('précision du moteur YIN', () => {
  for (const sr of [44100, 48000]) {
    it(`sinus purs de 65 à 1046 Hz à ${sr} Hz : moins de 5 cents d'erreur`, () => {
      for (const f of FREQS) {
        const e = pireErreur(analyser(signal({ sampleRate: sr, dureeS: 0.6, f }), sr), f);
        expect(e, `${f} Hz`).toBeLessThan(5);
      }
    });
    it(`sons riches en harmoniques à ${sr} Hz : moins de 5 cents, pas d'erreur d'octave`, () => {
      for (const f of FREQS) {
        const e = pireErreur(analyser(signal({ sampleRate: sr, dureeS: 0.6, f, harmoniques: VOIX }), sr), f);
        expect(e, `${f} Hz`).toBeLessThan(5);
      }
    });
  }
  it('fondamentale faible (harmoniques dominantes) : pas de saut à l’octave', () => {
    for (const f of [110, 164.8, 220, 329.6]) {
      const e = pireErreur(analyser(signal({ sampleRate: 48000, dureeS: 0.6, f, harmoniques: [0.25, 1, 0.8, 0.5] }), 48000), f);
      expect(e, `${f} Hz`).toBeLessThan(5);
    }
  });
  it('avec bruit de fond (rapport signal/bruit 20 dB) : médiane à moins de 5 cents', () => {
    for (const f of [130.8, 220, 440, 659.3]) {
      const t = analyser(signal({ sampleRate: 48000, dureeS: 1, f, harmoniques: VOIX, snrDb: 20 }), 48000).filter((x) => x.voiced);
      expect(t.length).toBeGreaterThan(30);
      expect(Math.abs(ecartCents(mediane(t.map((x) => x.f0!)), f)), `${f} Hz`).toBeLessThan(5);
    }
  });
  it('fréquence d’échantillonnage basse (16 kHz, cas Bluetooth)', () => {
    for (const f of [110, 220, 440]) {
      const t = analyser(signal({ sampleRate: 16000, dureeS: 0.8, f, harmoniques: VOIX }), 16000).filter((x) => x.voiced);
      expect(Math.abs(ecartCents(mediane(t.map((x) => x.f0!)), f)), `${f} Hz`).toBeLessThan(8);
    }
  });
});

describe('ce que le moteur refuse de noter', () => {
  it('silence : aucune trame voisée', () => {
    expect(analyser(new Float32Array(48000), 48000).some((t) => t.voiced)).toBe(false);
  });
  it('son trop faible : aucune trame voisée', () => {
    expect(analyser(signal({ sampleRate: 48000, dureeS: 1, f: 220, amplitude: 0.0005 }), 48000).some((t) => t.voiced)).toBe(false);
  });
  it('bruit blanc (souffle, SSS) : presque aucune trame voisée, clarté basse', () => {
    const t = analyser(bruitBlanc(48000, 2), 48000);
    expect(t.filter((x) => x.voiced).length / t.length).toBeLessThan(0.02);
    expect(mediane(t.map((x) => x.clarity))).toBeLessThan(0.6);
  });
});

describe('suivi dans le temps', () => {
  it('produit une trame toutes les 20 ms environ', () => {
    const t = analyser(signal({ sampleRate: 48000, dureeS: 2, f: 220 }), 48000);
    expect(t.length).toBeGreaterThanOrEqual(96);
    expect(t.length).toBeLessThanOrEqual(100);
    expect(t[1]!.t - t[0]!.t).toBeCloseTo(0.02, 3);
  });
  it('donne le même résultat quelle que soit la taille des blocs reçus', () => {
    const x = signal({ sampleRate: 48000, dureeS: 0.5, f: 196, harmoniques: VOIX });
    expect(analyser(x, 48000, 128)).toEqual(analyser(x, 48000, 4096));
    expect(analyser(x, 48000, 128)).toEqual(analyser(x, 48000, 441));
  });
  it('suit un glissando de 150 à 450 Hz', () => {
    const f = (t: number) => 150 * 3 ** (t / 3);
    const trames = analyser(signal({ sampleRate: 48000, dureeS: 3, f, harmoniques: VOIX }), 48000).filter((t) => t.voiced);
    expect(trames.length).toBeGreaterThan(130);
    // La mesure correspond au centre de la fenêtre (retard d'environ une demi-fenêtre).
    const erreurs = trames.map((t) => Math.abs(ecartCents(t.f0!, f(t.t - 1024 / 48000))));
    expect(Math.max(...erreurs)).toBeLessThan(15);
  });
  it('suit un vibrato (±50 cents, 5,5 Hz) : étendue mesurée cohérente', () => {
    const f = (t: number) => 220 * 2 ** ((50 * Math.sin(2 * Math.PI * 5.5 * t)) / 1200);
    const trames = analyser(signal({ sampleRate: 48000, dureeS: 2, f, harmoniques: VOIX }), 48000).filter((t) => t.voiced);
    const cents = trames.map((t) => ecartCents(t.f0!, 220));
    expect(Math.max(...cents)).toBeGreaterThan(35);
    expect(Math.max(...cents)).toBeLessThan(55);
    expect(Math.min(...cents)).toBeLessThan(-35);
    expect(Math.abs(ecartCents(mediane(trames.map((t) => t.f0!)), 220))).toBeLessThan(10);
  });
  it('passe d’une note à une autre sans rester bloqué', () => {
    const x = signal({ sampleRate: 48000, dureeS: 2, f: (t) => (t < 1 ? 220 : 330), harmoniques: VOIX });
    const trames = analyser(x, 48000);
    const debut = trames.filter((t) => t.voiced && t.t > 0.2 && t.t < 0.9).map((t) => t.f0!);
    const fin = trames.filter((t) => t.voiced && t.t > 1.2).map((t) => t.f0!);
    expect(Math.abs(ecartCents(mediane(debut), 220))).toBeLessThan(5);
    expect(Math.abs(ecartCents(mediane(fin), 330))).toBeLessThan(5);
  });
});

describe('lissage et stabilité', () => {
  const trame = (f0: number | null, voiced = true): Trame => ({ t: 0, f0, clarity: 0.95, rmsDb: -20, voiced });
  it('le filtre médian efface un saut d’octave isolé', () => {
    const l = new LissageMedian(5);
    const sorties = [220, 220, 440, 220, 220].map((f) => l.ajouter(trame(f)));
    expect(sorties[2]).toBe(220);
    expect(sorties[4]).toBe(220);
  });
  it('le filtre repart de zéro après un silence', () => {
    const l = new LissageMedian(5);
    l.ajouter(trame(220));
    expect(l.ajouter(trame(null, false))).toBeNull();
    expect(l.ajouter(trame(330))).toBe(330);
  });
  it('stabilité : note tenue ≈ 0 cent, vibrato ±50 ≈ 35 cents, trop peu de trames = null', () => {
    const tenue = analyser(signal({ sampleRate: 48000, dureeS: 1, f: 220 }), 48000);
    expect(stabilite(tenue)!.ecartTypeCents).toBeLessThan(1);
    const f = (t: number) => 220 * 2 ** ((50 * Math.sin(2 * Math.PI * 5.5 * t)) / 1200);
    const vib = stabilite(analyser(signal({ sampleRate: 48000, dureeS: 2, f }), 48000))!;
    expect(vib.ecartTypeCents).toBeGreaterThan(25);
    expect(vib.ecartTypeCents).toBeLessThan(40);
    expect(stabilite([trame(220), trame(220)])).toBeNull();
  });
});
