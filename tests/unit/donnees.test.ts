import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ajouterSeance, compterSeances, ecrireReglages, lireReglages, listerSeances, toutEffacer } from '../../src/data/db';
import { analyser, exporter, importer } from '../../src/data/sauvegarde';
import type { Seance } from '../../src/data/models';

const seance = (id: string, date: string): Seance => ({ id, date, espace: 'justesse', exercice: 'test', dureeS: 30, mesures: { ecartCents: -12 } });

beforeEach(async () => {
  await toutEffacer();
});

describe('réglages', () => {
  it('crée des réglages vides à la première lecture', async () => {
    const r = await lireReglages();
    expect(r.prenom).toBe('');
    expect(Number.isNaN(Date.parse(r.creeLe))).toBe(false);
  });
  it('relit ce qui a été écrit', async () => {
    const r = await lireReglages();
    await ecrireReglages({ ...r, prenom: 'Test' });
    expect((await lireReglages()).prenom).toBe('Test');
  });
});

describe('séances', () => {
  it('compte et trie par date', async () => {
    await ajouterSeance(seance('b', '2026-12-02T10:00:00.000Z'));
    await ajouterSeance(seance('a', '2026-12-01T10:00:00.000Z'));
    expect(await compterSeances()).toBe(2);
    expect((await listerSeances()).map((s) => s.id)).toEqual(['a', 'b']);
  });
  it('efface tout', async () => {
    await ajouterSeance(seance('a', '2026-12-01T10:00:00.000Z'));
    await toutEffacer();
    expect(await compterSeances()).toBe(0);
  });
});

describe('sauvegarde', () => {
  it('export puis import restitue les mêmes données', async () => {
    const r = await lireReglages();
    await ecrireReglages({ ...r, prenom: 'Test' });
    await ajouterSeance(seance('a', '2026-12-01T10:00:00.000Z'));
    const texte = JSON.stringify(await exporter());
    await toutEffacer();
    expect(await importer(texte)).toBe(1);
    expect((await lireReglages()).prenom).toBe('Test');
    expect(await listerSeances()).toEqual([seance('a', '2026-12-01T10:00:00.000Z')]);
  });
  it('refuse un fichier étranger, abîmé ou trop récent', () => {
    expect(() => analyser('pas du json')).toThrow(/JSON/);
    expect(() => analyser('{"format":"autre"}')).toThrow(/pas une sauvegarde/);
    expect(() => analyser(JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 2, reglages: null, seances: [] }))).toThrow(/plus récente/);
    expect(() => analyser(JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, reglages: null, seances: [{ id: 1 }] }))).toThrow(/séances/);
  });
  it('un import refusé ne touche pas aux données existantes', async () => {
    await ajouterSeance(seance('a', '2026-12-01T10:00:00.000Z'));
    await expect(importer('{"format":"autre"}')).rejects.toThrow();
    expect(await compterSeances()).toBe(1);
  });
});
