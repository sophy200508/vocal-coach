import { useEffect, useState } from 'preact/hooks';
import { listerSeances } from '../../data/db';
import type { Seance } from '../../data/models';
import { nomNote } from '../../audio/pitch/notes';
import { lireReglages } from '../../data/db';
import type { Etendue } from '../../data/models';
import { resumeSeance } from '../commun';
import { espaceParId } from '../espaces';

const formatDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function Progression() {
  const [seances, setSeances] = useState<Seance[] | null>(null);
  const [etendue, setEtendue] = useState<Etendue | null>(null);
  useEffect(() => {
    void lireReglages().then((r) => setEtendue(r.etendue ?? null));
    void listerSeances().then((s) => setSeances(s.reverse()));
  }, []);

  return (
    <>
      <section>
        <p class="sur-titre">Ma progression</p>
        <h1>Tes progrès, mesurés</h1>
        <p class="intro">Uniquement des résultats réellement enregistrés pendant tes exercices.</p>
      </section>
      {etendue && (
        <section class="carte" data-test="etendue">
          <h2>Étendue vocale observée</h2>
          <p>Zone confortable : {nomNote(etendue.graveConf)} → {nomNote(etendue.aiguConf)}</p>
          <p>Notes extrêmes détectées : {nomNote(etendue.graveObs)} → {nomNote(etendue.aiguObs)}</p>
        </section>
      )}
      <section class="carte" data-test="historique">
        <h2>Historique des séances</h2>
        {seances === null ? (
          <p>Lecture des données…</p>
        ) : seances.length === 0 ? (
          <p>Aucune séance pour l’instant. Les courbes de justesse, l’étendue observée et les durées de souffle apparaîtront ici dès tes premiers exercices.</p>
        ) : (
          <ul>
            {seances.map((s) => (
              <li key={s.id}>
                {formatDate.format(new Date(s.date))} — {espaceParId(s.espace)?.titre ?? s.espace} · {s.exercice} · {resumeSeance(s)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
