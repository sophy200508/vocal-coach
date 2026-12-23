import { describe, expect, it } from 'vitest';
import type { AnalysePrise } from '../../src/audio/pitch/analyse';
import { commenterOreille, niveauOreille, niveauOreilleSuivant, NIVEAUX_OREILLE, tirerPaire } from '../../src/coach/oreille';
import { tonalite } from '../../src/coach/tonalite';
import type { Seance } from '../../src/data/models';

describe('oreille', () => {
  it('chaque niveau respecte son écart, dans les deux sens', () => {
    NIVEAUX_OREILLE.forEach((n, i) => {
      const sens = new Set<string>();
      for (let k = 0; k < 200; k++) {
        const p = tirerPaire(i + 1, 57);
        sens.add(p.attendue);
        expect((p.seconde - p.premiere) * 100).toBeCloseTo(p.attendue === 'haute' ? n.ecartCents : -n.ecartCents);
        expect(Math.abs(p.premiere - 57)).toBeLessThanOrEqual(4);
      }
      expect(sens.size).toBe(2);
    });
  });
  it('monte à 9, redescend à 6, reste entre les bornes', () => {
    expect([9, 8, 7, 6].map((b) => niveauOreilleSuivant(3, b))).toEqual([4, 3, 3, 2]);
    expect(niveauOreilleSuivant(5, 10)).toBe(5);
    expect(niveauOreilleSuivant(1, 0)).toBe(1);
  });
  it('reprend le dernier niveau retenu, 1 sans donnée ou si elle est abîmée', () => {
    const s = (niveauSuivant: number | string): Seance => ({ id: '', date: '2026-12-23', espace: 'oreille', exercice: '', dureeS: 1, mesures: { niveauSuivant } });
    expect(niveauOreille([])).toBe(1);
    expect(niveauOreille([s(2), s(3)])).toBe(3);
    expect(niveauOreille([s('x')])).toBe(1);
    expect(niveauOreille([s(99)])).toBe(5);
  });
  it('au niveau du hasard, ne prétend pas que l’écart est entendu', () => {
    expect(commenterOreille(3, 5)).toMatch(/hasard/);
    expect(commenterOreille(3, 9)).toMatch(/nettement/);
  });
});

describe('tonalité', () => {
  const zone = { graveObs: 45, aiguObs: 70, graveConf: 50, aiguConf: 64 };
  const prise = (grave: number | null, aigu: number | null, notesTenues = 8): AnalysePrise => ({ courbe: [], partVoisee: 1, grave, aigu, notesTenues, ecartGammeCents: null, stabiliteCents: null });
  it('tient dans la zone : on ne change rien', () => expect(tonalite(prise(50, 64), zone)).toMatchObject({ cas: 'dedans', demiTons: 0 }));
  it('trop aigu : décalage minimal vers le bas', () => expect(tonalite(prise(56, 67.1), zone)).toMatchObject({ cas: 'decaler', demiTons: -3 }));
  it('trop grave : décalage minimal vers le haut', () => expect(tonalite(prise(48, 60), zone)).toMatchObject({ cas: 'decaler', demiTons: 2 }));
  it('le décalage conseillé fait toujours tenir le passage dans la zone', () => {
    for (let g = 40; g < 75; g++) for (let a = g; a <= g + 14; a++) {
      const t = tonalite(prise(g, a), zone);
      if (!('grave' in t)) throw new Error('mesure attendue');
      expect(g + t.demiTons).toBeGreaterThanOrEqual(50);
      expect(a + t.demiTons).toBeLessThanOrEqual(64);
    }
  });
  it('plus large que la zone : le dit', () => expect(tonalite(prise(48, 66), zone).cas).toBe('trop-large'));
  it('peu de notes ou pas de zone : aucun conseil', () => {
    expect(tonalite(prise(50, 60, 4), zone).cas).toBe('insuffisant');
    expect(tonalite(prise(null, null, 0), zone).cas).toBe('insuffisant');
    expect(tonalite(prise(50, 60)).cas).toBe('sans-zone');
  });
});
