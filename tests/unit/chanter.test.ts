import { describe, expect, it } from 'vitest';
import { lireMidi, versPartition, voieConseillee } from '../../src/audio/midi';
import { adapter, dureePartition, etendueChant, extraireLigne, partitionValide, texteLigne, type Partition } from '../../src/audio/partition';
import { MoteurYin } from '../../src/audio/pitch/moteur';
import { midiVersHz } from '../../src/audio/pitch/notes';
import { commenterChant, etoiles, evaluerChant, meilleursScores, niveauChant, points, tonaliteChant } from '../../src/coach/chant';
import { echauffementDuJour } from '../../src/coach/echauffement';
import { typeVoix } from '../../src/coach/typeVoix';
import { REPERTOIRE } from '../../src/coach/repertoire';
import { analyser } from '../../src/data/sauvegarde';
import type { Seance } from '../../src/data/models';
// @ts-expect-error fabrique de fichier partagée avec les tests navigateur
import kar from '../midi.cjs';
import { signal } from './signaux';

const zone = (graveConf: number, aiguConf: number) => ({ graveObs: graveConf, aiguObs: aiguConf, graveConf, aiguConf });
const morceau = (id: string) => REPERTOIRE.find((m) => m.id === id)!.partition;
/** Voix synthétique qui suit la partition ; `ecart(i)` en demi-tons, null = silence. */
const chanter = (p: Partition, retard = 0, ecart: (i: number) => number | null = () => 0) => {
  const note = (t: number) => { let i = 0; while (i + 1 < p.notes.length && p.notes[i + 1]!.t <= t - retard) i++; return i; };
  const x = signal({ sampleRate: 48000, dureeS: dureePartition(p) + 0.6, harmoniques: [1, 0.5], f: (t) => midiVersHz(p.notes[note(t)]!.midi + (ecart(note(t)) ?? 0)) });
  for (let k = 0; k < x.length; k++) if (ecart(note(k / 48000)) === null) x[k] = 0;
  return new MoteurYin(48000).pousser(x);
};
/** Même chose sans passer par le moteur, pour les longs passages. */
const trames = (p: Partition, retard: number) => Array.from({ length: Math.ceil((dureePartition(p) + 0.6) / 0.02) }, (_, k) => {
  const t = k * 0.02;
  const n = p.notes.filter((x) => x.t <= t - retard).at(-1) ?? p.notes[0]!;
  return { t, f0: midiVersHz(n.midi), clarity: 1, rmsDb: -20, voiced: true };
});

describe('répertoire', () => {
  it('partitions valides, notes sans chevauchement, une syllabe par début de ligne', () => {
    for (const m of REPERTOIRE) {
      expect(partitionValide(m.partition), m.id).toBe(true);
      m.partition.notes.forEach((n, i) => i && expect(n.t).toBeCloseTo(m.partition.notes[i - 1]!.t + m.partition.notes[i - 1]!.d));
      for (const l of m.partition.lignes) expect(m.partition.notes[l]!.syl).not.toBe('');
    }
    expect(new Set(REPERTOIRE.map((m) => m.id)).size).toBe(REPERTOIRE.length);
  });
  it('paroles reconstituées', () => {
    expect(texteLigne(morceau('clair'), 0)).toBe('Au clair de la lune, mon ami Pierrot,');
    expect(texteLigne(morceau('maman'), 3)).toBe('comme une grande personne.');
    expect(texteLigne(morceau('grace'), 0)).toBe('Amazing grace, how sweet the sound');
  });
});

describe('tonalité de chant', () => {
  it('jamais au-dessus de la zone ; dedans quand c’est possible', () => {
    for (const m of REPERTOIRE) for (let g = 40; g < 62; g++) for (let a = g + 3; a < g + 24; a++) {
      const { demiTons, tient } = tonaliteChant(m.partition, zone(g, a));
      const e = etendueChant(m.partition);
      expect(e.aigu + demiTons).toBeLessThanOrEqual(a);
      expect(tient).toBe(e.aigu - e.grave <= a - g);
      if (tient) expect(e.grave + demiTons).toBeGreaterThanOrEqual(g);
    }
  });
  it('déjà confortable : tonalité d’origine', () => expect(tonaliteChant(morceau('ode'), zone(55, 70))).toEqual({ demiTons: 0, tient: true }));
});

describe('résultat du chant', () => {
  const p = adapter(morceau('ode'), -5);
  it('juste, et toujours juste avec 0,3 s de retard constant', () => {
    expect(evaluerChant(chanter(p), p).score!).toBeGreaterThanOrEqual(95);
    expect(evaluerChant(chanter(p, 0.3), p).score!).toBeGreaterThanOrEqual(95);
  });
  it('toutes les chansons chantées juste obtiennent au moins 90 %, à toute vitesse', () => {
    for (const m of REPERTOIRE) for (const v of [1, 0.6]) {
      const q = adapter(m.partition, -5, v);
      expect(evaluerChant(trames(q, 0.1), q).score!, m.id).toBeGreaterThanOrEqual(90);
    }
  });
  it('une octave plus bas : acceptée et dite', () => {
    const r = evaluerChant(chanter(p, 0, () => -12), p);
    expect(r.octaves).toBe(-1);
    expect(r.score!).toBeGreaterThanOrEqual(95);
    expect(commenterChant(r)).toMatch(/une octave plus bas/);
  });
  it('une phrase trop basse : repérée au bon endroit, avec le bon sens', () => {
    const r = evaluerChant(chanter(p, 0, (i) => (i >= 8 && i < 15 ? -1 : 0)), p);
    expect(r.lignes[1]!.justes).toBeLessThanOrEqual(2);
    expect(r.lignes[3]!.justes).toBe(r.lignes[3]!.total);
    expect(r.notes[10]!.verdict).toBe('grave');
    expect(commenterChant(r)).toMatch(/trop basses/);
  });
  it('une seule note tenue ne donne pas un bon score', () => {
    const r = evaluerChant(chanter(p, 0, (i) => 60 - p.notes[i]!.midi), p);
    expect(r.score!).toBeLessThan(40);
  });
  it('silence ou presque : aucun score', () => {
    expect(evaluerChant([], p).score).toBeNull();
    expect(evaluerChant(chanter(p, 0, (i) => (i < 8 ? 0 : null)), p).score).toBeNull();
  });
  it('étoiles et meilleur score : chansons entières seulement', () => {
    expect([49, 50, 70, 90].map(etoiles)).toEqual([0, 1, 2, 3]);
    const s = (score: number, entiere: number): Seance => ({ id: '', date: '', espace: 'chanter', exercice: '', dureeS: 1, mesures: { chanson: 'ode', score, entiere } });
    expect(meilleursScores([s(60, 1), s(100, 0), s(55, 1)]).get('ode')).toBe(60);
  });
});

it('une phrase extraite repart de zéro, accompagnement compris', () => {
  const x = extraireLigne(morceau('clair'), 2);
  expect(partitionValide(x)).toBe(true);
  expect(x.notes[0]!.t).toBe(0);
  expect(texteLigne(x, 0)).toMatch(/^Ma chandelle/);
  expect(Math.max(...x.accomp.map((n) => n.t + n.d))).toBeLessThanOrEqual(dureePartition(x) + 0.01);
});

describe('fichier MIDI ou KAR', () => {
  const o: Uint8Array = kar.fichier();
  const ab = o.buffer.slice(o.byteOffset, o.byteOffset + o.length) as ArrayBuffer;
  it('mélodie, rythme, paroles et lignes', () => {
    const f = lireMidi(ab);
    expect(f.voies[voieConseillee(f)]!.nom).toBe('Voix');
    const p = versPartition(f, voieConseillee(f));
    expect(p.notes.map((n) => n.midi)).toEqual(kar.NOTES);
    expect(p.notes[1]!.t - p.notes[0]!.t).toBeCloseTo(0.5);
    expect(p.lignes.map((_, l) => texteLigne(p, l))).toEqual(['Bonjour toi là', 'Je chante bien']);
    expect(p.accomp.length).toBeGreaterThan(0);
    expect(partitionValide(p)).toBe(true);
  });
  it('fichier étranger ou coupé : message clair, jamais de blocage', () => {
    expect(() => lireMidi(new TextEncoder().encode('ceci n’est pas un fichier MIDI').buffer as ArrayBuffer)).toThrow(/MIDI ou KAR/);
    for (let n = 0; n < o.length; n += 3) {
      try { lireMidi(ab.slice(0, n)); } catch (e) { expect((e as Error).message).toMatch(/fichier/); }
    }
  });
  it('sauvegarde : mélodie acceptée, mélodie abîmée refusée', () => {
    const f = lireMidi(ab);
    const texte = (partition: unknown) => JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, reglages: null, seances: [], chansons: [{ id: 'a', creeLe: '', titre: 'x', paroles: '', notes: '', partition }] });
    expect(analyser(texte(versPartition(f, 1))).chansons![0]!.partition!.notes).toHaveLength(8);
    expect(() => analyser(texte({ notes: [] }))).toThrow(/chansons/);
  });
});

describe('rythme et tenue', () => {
  const p = morceau('clair');
  /** Trames directes, avec un décalage propre à chaque note. */
  const avec = (decale: (i: number) => number, garde = (_: number, __: number) => true) => Array.from({ length: Math.ceil(dureePartition(p) / 0.02) }, (_, k) => {
    const t = k * 0.02;
    let i = 0;
    while (i + 1 < p.notes.length && p.notes[i + 1]!.t + decale(i + 1) <= t) i++;
    const ok = garde(i, (t - p.notes[i]!.t) / p.notes[i]!.d);
    return { t, f0: ok ? midiVersHz(p.notes[i]!.midi) : null, clarity: 1, rmsDb: -20, voiced: ok };
  });
  it('en place, même avec un retard général ; irrégulier : repéré', () => {
    expect(evaluerChant(avec(() => 0), p).rythme!).toBeGreaterThanOrEqual(95);
    expect(evaluerChant(avec(() => 0.2), p).rythme!).toBeGreaterThanOrEqual(95);
    expect(evaluerChant(avec((i) => [-0.3, 0.05, 0.35][i % 3]!), p).rythme!).toBeLessThan(75);
  });
  it('notes longues coupées : comptées ; bien tenues : aucune', () => {
    expect(evaluerChant(avec(() => 0), p).coupees).toBe(0);
    const r = evaluerChant(avec(() => 0, (_, part) => part < 0.55), p);
    expect(r.coupees).toBeGreaterThanOrEqual(2);
  });
  it('silence : pas de rythme', () => expect(evaluerChant([], p).rythme).toBeNull());
});

describe('niveaux et XP', () => {
  const s = (espace: string, mesures: Seance['mesures']): Seance => ({ id: '', date: '', espace, exercice: '', dureeS: 1, mesures });
  const chanson = (id: string, score: number) => s('chanter', { chanson: id, entiere: 1, score, rythme: null });
  it('ouverture uniquement avec les deux critères', () => {
    const a = [chanson('ode', 80), chanson('clair', 70)];
    const b = s('vocalises', { paliersReussis: 2 });
    expect(niveauChant([], REPERTOIRE).ouvert).toBe(1);
    expect(niveauChant(a, REPERTOIRE).ouvert).toBe(1);
    expect(niveauChant([...a, b], REPERTOIRE).ouvert).toBe(2);
    expect(niveauChant([...a, b, chanson('maman', 90), chanson('grace', 75), s('oreille', { niveau: 2, bonnesReponses: 9 })], REPERTOIRE)).toEqual({ ouvert: 3, suivant: null });
  });
  it('XP : précision et rythme, phrase moins que chanson, rien pour une gêne', () => {
    expect(points([s('chanter', { score: 80, rythme: 60, entiere: 1 })])).toBe(74);
    expect(points([s('chanter', { score: 80, rythme: null, entiere: 0 })])).toBe(16);
    expect(points([s('chanter', { ressenti: 'gene' }), s('echauffement', {})])).toBe(20);
  });
});

it('type de voix : indicatif, rien sous une octave', () => {
  const e = (graveObs: number, aiguObs: number) => ({ graveObs, aiguObs, graveConf: graveObs, aiguConf: aiguObs });
  expect(typeVoix(e(55, 62))).toBeNull();
  expect(typeVoix(e(53, 74))).toEqual(['alto']);
  expect(typeVoix(e(60, 81))).toEqual(['soprano']);
  expect(typeVoix(e(50, 71))).toEqual(['ténor', 'alto']);
});

it('échauffement : 5 étapes de même durée, différent chaque jour, stable dans la journée', () => {
  for (let j = 1; j < 60; j++) {
    const a = echauffementDuJour(new Date(2027, 0, j, 7));
    expect(a.map((e) => e.dureeS)).toEqual([40, 40, 45, 45, 60]);
    expect(echauffementDuJour(new Date(2027, 0, j, 23))).toEqual(a);
    expect(echauffementDuJour(new Date(2027, 0, j + 1, 7))).not.toEqual(a);
  }
});
