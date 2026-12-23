import { describe, expect, it } from 'vitest';
import { MoteurYin } from '../../src/audio/pitch/moteur';
import { evaluerMotif, type NoteMotif } from '../../src/audio/pitch/motif';
import { midiVersHz } from '../../src/audio/pitch/notes';
import { commenterPalier, commenterVocalise, departs, palierMesure, palierReussi, PALIERS_MAX, VOCALISES } from '../../src/coach/vocalises';
import { signal } from './signaux';

const zone = (graveConf: number, aiguConf: number) => ({ graveObs: graveConf - 2, aiguObs: aiguConf + 2, graveConf, aiguConf });
const note = (verdict: NoteMotif['verdict'], cents: number | null = 0, midi = 57): NoteMotif => ({ midi, verdict, cents: verdict === 'insuffisant' ? null : cents });
const palier = (depart: number, justes: number): NoteMotif[] => Array.from({ length: 5 }, (_, i) => (i < justes ? note('juste', 5, depart) : note('grave', -120, depart)));

describe('paliers des vocalises', () => {
  it('jamais hors de la zone confortable, un demi-ton entre chaque, 8 au plus', () => {
    for (const v of VOCALISES) for (let g = 40; g < 60; g++) for (let a = g; a < g + 30; a++) for (const base of [undefined, 43, 55, 72]) {
      const d = departs(v.motif, zone(g, a), base);
      const largeur = Math.max(...v.motif) - Math.min(...v.motif);
      expect(d.length).toBe(Math.max(0, Math.min(PALIERS_MAX, a - g - largeur + 1)));
      d.forEach((x, i) => {
        if (i) expect(x - d[i - 1]!).toBe(1);
        expect(x + Math.min(...v.motif)).toBeGreaterThanOrEqual(g);
        expect(x + Math.max(...v.motif)).toBeLessThanOrEqual(a);
      });
    }
  });
  it('zone très large : les paliers entourent la note confortable', () => {
    const d = departs([0, 2, 4, 2, 0], zone(43, 72), 55);
    expect(d).toHaveLength(8);
    expect(d[0]).toBeLessThan(55);
    expect(d.at(-1)! + 4).toBeGreaterThan(55);
  });
});

describe('résultat d’un palier', () => {
  const v = VOCALISES[2]!;
  const midis = v.motif.map((m) => 52 + m);
  const chanter = (cents: number, retardS = 0) => evaluerMotif(
    new MoteurYin(48000).pousser(signal({ sampleRate: 48000, dureeS: midis.length * v.noteS + 0.2, harmoniques: [1, 0.5], f: (t) => midiVersHz(midis[Math.max(0, Math.min(midis.length - 1, Math.floor((t - retardS) / v.noteS)))]! + cents / 100) })),
    midis, v.noteS, 50);
  it('gamme juste, même avec 0,25 s de retard sur les notes éclairées', () => {
    expect(palierReussi(chanter(0))).toBe(true);
    expect(palierReussi(chanter(0, 0.25))).toBe(true);
  });
  it('tout l’air décalé : le dit, avec l’écart mesuré', () => {
    const r = commenterPalier(chanter(-90));
    expect(r.titre).toBe('Tout l’air est trop bas');
    expect(Number(/environ (\d+) cents/.exec(r.texte)![1])).toBeCloseTo(90, -1);
  });
  it('une octave plus bas : reconnue, non comptée juste', () => {
    const n = chanter(-1200);
    expect(palierReussi(n)).toBe(false);
    expect(commenterPalier(n).titre).toBe('Bon air, autre octave');
  });
  it('une seule fausse note : nommée', () => {
    expect(commenterPalier([note('juste'), note('juste'), note('grave', -110, 61), note('grave', -60), note('juste')]).texte).toMatch(/3 notes justes sur 5.*note 3, Do♯3 : trop grave de 110 cents/);
  });
  it('voix insuffisante : aucun résultat', () => {
    const n = [note('juste'), note('juste'), note('insuffisant'), note('insuffisant'), note('insuffisant')];
    expect(palierMesure(n)).toBe(false);
    expect(commenterPalier(n).titre).toBe('Pas assez de voix captée');
    expect(palierMesure(evaluerMotif([], midis, v.noteS, 50))).toBe(false);
  });
});

describe('bilan des vocalises', () => {
  it('rien de mesuré : aucun résultat', () => expect(commenterVocalise([])).toMatch(/ne donne pas de résultat/));
  it('limite annoncée seulement si tout est réussi avant et rien après', () => {
    expect(commenterVocalise([palier(50, 5), palier(51, 4), palier(52, 2), palier(53, 1)])).toMatch(/jusqu’au départ sur Ré♯2/);
    expect(commenterVocalise([palier(50, 5), palier(51, 1), palier(52, 5)])).toMatch(/^À revoir : le palier qui part de Ré♯2\./);
  });
  it('tout réussi ou tout raté', () => {
    expect(commenterVocalise([palier(50, 5), palier(51, 5)])).toMatch(/Tous les paliers mesurés sont réussis/);
    expect(commenterVocalise([palier(50, 1)])).toMatch(/Aucun palier/);
  });
});
