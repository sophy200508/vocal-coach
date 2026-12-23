import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PROGRAMME } from '../../src/coach/programme';
import { ajouterPrise, ajouterSeance, ecrireReglages, lireReglages, listerPrises, supprimerPrise, toutEffacer } from '../../src/data/db';
import type { Prise, Seance } from '../../src/data/models';
import { lireParcours } from '../../src/data/parcours';
import { analyser, exporter, importer } from '../../src/data/sauvegarde';

const FINI = PROGRAMME.length;
let n = 0;
const s = (jour: number, espace: string, exercice: string, mesures: Seance['mesures']) =>
  ajouterSeance({ id: `s${n++}`, date: new Date(2026, 11, jour, 10).toISOString(), espace, exercice, dureeS: 30, mesures });

/** Tout le parcours sauf les deux prises d'une même chanson. */
async function troisEtapes() {
  for (let j = 1; j <= 17; j++) {
    await s(j, 'justesse', 'Niveau 3', { niveau: 3, notesJustes: 5, notesMesurees: 5 });
    await s(j, 'respiration', 'SSS', { expirationS: 9, variationDb: 2 });
  }
  for (const e of ['a', 'b', 'c']) {
    await s(16, 'placement', e, { autoEvaluation: 'ok' });
    await s(16, 'placement', 'Voyelles tenues', { stabiliteCents: 12 });
    await s(16, 'placement', 'Crescendo doux', { reussi: 1 });
    await s(16, 'styles', e, { notesJustes: 5 });
  }
  await s(16, 'etendue', 'Glissade', { graveConf: 50, aiguConf: 62 });
}
const prise = (id: string) => ajouterPrise({ id, date: '2026-12-17T12:00:00.000Z', titre: id, source: 'micro', dureeS: 5, chansonId: 'c' } as Prise, new Blob(['x']));

describe('étape acquise retenue', () => {
  beforeEach(async () => { await toutEffacer(); await troisEtapes(); });

  it('supprimer les prises ne fait pas reculer le parcours', async () => {
    expect((await lireParcours()).etape).toBe(3);
    await prise('p1');
    await prise('p2');
    expect((await lireParcours()).etape).toBe(FINI);
    for (const p of await listerPrises()) await supprimerPrise(p.id);
    expect(await lireParcours()).toEqual({ etape: FINI, criteres: [] });
  });
  it('sans les deux prises, l’étape n’est pas accordée', async () => {
    await prise('p1');
    expect((await lireParcours()).etape).toBe(3);
  });
  it('la sauvegarde transporte l’étape, même sans avoir ouvert l’accueil', async () => {
    await prise('p1');
    await prise('p2');
    const texte = JSON.stringify(await exporter());
    await toutEffacer(); // autre iPhone : ni prises ni réglages
    await importer(texte);
    expect(await listerPrises()).toEqual([]);
    expect((await lireParcours()).etape).toBe(FINI);
  });
  it('garde les autres réglages, et tout effacer remet à zéro', async () => {
    await ecrireReglages({ ...(await lireReglages()), prenom: 'Test', voix: false });
    await lireParcours();
    expect(await lireReglages()).toMatchObject({ prenom: 'Test', voix: false, etapeAcquise: 3 });
    await toutEffacer();
    expect((await lireParcours()).etape).toBe(0);
  });
  it('ancienne sauvegarde acceptée, valeur abîmée refusée', () => {
    const f = (r: object) => JSON.stringify({ format: 'vocal-coach-sauvegarde', version: 1, exporteLe: '', reglages: { prenom: '', creeLe: '', ...r }, seances: [] });
    expect(() => analyser(f({}))).not.toThrow();
    for (const v of [-1, 1.5, '4', null]) expect(() => analyser(f({ etapeAcquise: v }))).toThrow(/réglages/);
  });
});
