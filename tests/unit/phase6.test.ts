import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { describe, expect, it } from 'vitest';
import { analyserPrise, debutVoix, PAS_COURBE_S } from '../../src/audio/pitch/analyse';
import { MoteurYin } from '../../src/audio/pitch/moteur';
import { midiVersHz } from '../../src/audio/pitch/notes';
import { choisirFormat, extension } from '../../src/audio/recorder/enregistreur';
import { ajouterPrise, ecrireChanson, lireAudio, listerChansons, listerPrises, listerSeances, supprimerChanson, supprimerPrise } from '../../src/data/db';
import { analyser, exporter, importer } from '../../src/data/sauvegarde';
import type { Prise } from '../../src/data/models';
import { signal } from './signaux';

const GAMME = [57, 59, 61, 62, 64, 62, 61, 59];
/** Chante une suite de notes d'une seconde ; `ecarts` en cents, note par note. */
const melodie = (ecarts: number[]) =>
  analyserPrise(new MoteurYin(48000).pousser(signal({ sampleRate: 48000, dureeS: 8, harmoniques: [1, 0.5, 0.3], f: (t) => {
    const i = Math.min(7, Math.floor(t));
    return midiVersHz(GAMME[i]! + ecarts[i]! / 100);
  } })));

describe('analyse d’une prise', () => {
  it('gamme juste : 8 notes tenues, étendue exacte, écart quasi nul', () => {
    const a = melodie(new Array(8).fill(0));
    expect(a.notesTenues).toBe(8);
    expect(a.grave!).toBeCloseTo(57, 1);
    expect(a.aigu!).toBeCloseTo(64, 1);
    expect(a.ecartGammeCents!).toBeLessThan(2);
    expect(Math.abs(a.courbe.length * PAS_COURBE_S - 8)).toBeLessThan(0.1);
  });
  it('tout décalé de 40 cents : reste juste, car le diapason est le sien', () => {
    expect(melodie(new Array(8).fill(40)).ecartGammeCents!).toBeLessThan(2);
  });
  it('notes mal espacées : écart mesuré', () => {
    const e = melodie([20, -20, -20, 20, -20, 20, -20, 20]).ecartGammeCents!;
    expect(e).toBeGreaterThan(17);
    expect(e).toBeLessThan(23);
  });
  it('trop peu de notes ou silence : pas d’écart annoncé', () => {
    expect(analyserPrise(new MoteurYin(48000).pousser(signal({ sampleRate: 48000, dureeS: 3, f: 220 }))).ecartGammeCents).toBeNull();
    expect(analyserPrise([])).toMatchObject({ courbe: [], partVoisee: 0, grave: null, notesTenues: 0, stabiliteCents: null });
  });
  it('un glissando n’est pas compté comme des notes tenues', () => {
    expect(analyserPrise(new MoteurYin(48000).pousser(signal({ sampleRate: 48000, dureeS: 4, f: (t) => 150 * 2 ** (t / 4) }))).notesTenues).toBe(0);
  });
  it('début de la voix pour aligner', () => {
    expect(debutVoix([null, null, 57, 57])).toBeCloseTo(0.08);
    expect(debutVoix([null])).toBe(0);
  });
});

describe('formats', () => {
  it('préfère mp4 (iOS), sinon webm, sinon rien', () => {
    expect(choisirFormat(() => true)).toBe('audio/mp4');
    expect(choisirFormat((f) => f.includes('webm'))).toMatch(/webm/);
    expect(choisirFormat(() => false)).toBeNull();
    expect(extension('audio/mp4')).toBe('m4a');
  });
});

describe('stockage', () => {
  const prise = (id: string, chansonId: string | null = null): Prise => ({ id, date: `2026-12-2${id}T10:00:00.000Z`, titre: id, source: 'micro', dureeS: 1, chansonId, analyse: analyserPrise([]) });
  it('mise à niveau d’une base v1 : les séances existantes sont conservées', async () => {
    const v1 = await openDB('vocal-coach', 1, { upgrade(b) {
      b.createObjectStore('reglages');
      b.createObjectStore('seances', { keyPath: 'id' }).createIndex('parDate', 'date');
    } });
    await v1.put('seances', { id: 'ancienne', date: '2026-12-01T10:00:00.000Z', espace: 'justesse', exercice: 'x', dureeS: 1, mesures: {} });
    v1.close();
    expect((await listerSeances()).map((s) => s.id)).toEqual(['ancienne']);
    expect(await listerPrises()).toEqual([]);
  });
  it('audio relu à l’identique, puis supprimé avec la prise', async () => {
    await ajouterPrise(prise('1'), new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mp4' }));
    const b = (await lireAudio('1'))!;
    expect(b.type).toBe('audio/mp4');
    expect([...new Uint8Array(await b.arrayBuffer())]).toEqual([1, 2, 3]);
    await supprimerPrise('1');
    expect(await lireAudio('1')).toBeNull();
    expect(await listerPrises()).toEqual([]);
  });
  it('supprimer une chanson garde ses prises ; la sauvegarde contient les chansons', async () => {
    const c = { id: 'c', creeLe: '', titre: 'Essai', paroles: 'la la', notes: '' };
    await ecrireChanson(c);
    await ajouterPrise(prise('2', 'c'), new Blob(['x']));
    const texte = JSON.stringify(await exporter());
    await supprimerChanson('c');
    expect((await listerPrises())[0]!.chansonId).toBeNull();
    await importer(texte);
    expect(await listerChansons()).toEqual([c]);
    expect(await listerPrises()).toHaveLength(1);
    // Une ancienne sauvegarde sans chansons ne les efface pas.
    await importer(JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, reglages: null, seances: [] }));
    expect(await listerChansons()).toHaveLength(1);
    expect(() => analyser(JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, reglages: null, seances: [], chansons: [{}] }))).toThrow(/chansons/);
  });
});
