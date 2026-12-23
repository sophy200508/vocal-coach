import { useEffect, useMemo, useState } from 'preact/hooks';
import { nomNote } from '../../audio/pitch/notes';
import { analyserParcours } from '../../coach/bilan';
import { indicateurs, notesSuivies, objectifsSemaine, type Objectif } from '../../coach/progres';
import type { EtatParcours } from '../../coach/programme';
import { lireReglages, listerSeances } from '../../data/db';
import { lireParcours } from '../../data/parcours';
import type { Reglages, Seance } from '../../data/models';
import { resumeSeance } from '../commun';
import { espaceParId } from '../espaces';
import { MiniCourbe } from '../MiniCourbe';
import { Parcours } from '../Parcours';

const formatDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const HISTORIQUE_COURT = 15;

function LigneObjectif({ o }: { o: Objectif }) {
  const n = Math.min(o.fait, o.cible);
  return (
    <li>
      <div class="tete">{o.espace ? <a href={`#/espace/${o.espace}`}>{o.texte}</a> : <span>{o.texte}</span>}<strong>{n >= o.cible ? '✓ ' : ''}{n}/{o.cible} jour{o.cible > 1 ? 's' : ''}</strong></div>
      <div class="jauge" aria-hidden="true"><span style={`width:${(n / o.cible) * 100}%`} /></div>
      <span class="discret">{o.pourquoi}</span>
    </li>
  );
}

export function Progression() {
  const [donnees, setDonnees] = useState<{ seances: Seance[]; reglages: Reglages; parcours: EtatParcours } | null>(null);
  const [tout, setTout] = useState(false);
  useEffect(() => void Promise.all([listerSeances(), lireReglages(), lireParcours()]).then(([seances, reglages, parcours]) => setDonnees({ seances, reglages, parcours })), []);
  const calculs = useMemo(() => donnees && {
    objectifs: objectifsSemaine(donnees.seances, donnees.reglages),
    constats: analyserParcours(donnees.seances, donnees.reglages),
    mesures: indicateurs(donnees.seances).filter((i) => i.points.length > 0),
    notes: notesSuivies(donnees.seances),
  }, [donnees]);
  if (!donnees || !calculs) return <p>Lecture des données…</p>;

  const { objectifs, constats, mesures, notes } = calculs;
  const { parcours } = donnees;
  const { etendue } = donnees.reglages;
  const recentes = [...donnees.seances].reverse();
  const maitrisees = notes.filter((n) => n.maitrisee).length;
  return (
    <>
      <section>
        <p class="sur-titre">Ma progression</p>
        <h1>Tes progrès, mesurés</h1>
        <p class="intro">Uniquement des résultats réellement enregistrés pendant tes exercices.</p>
      </section>
      <section class="carte" data-test="objectifs">
        <h2>Objectifs de la semaine</h2>
        {objectifs.length === 0 ? <p>Repos vocal : tu as signalé une gêne ou une fatigue. Aucun objectif pour l’instant.</p> : <ul class="objectifs">{objectifs.map((o) => <LigneObjectif key={o.id} o={o} />)}</ul>}
      </section>
      {constats.length > 0 && (
        <section class="carte" data-test="ameliorer">
          <h2>Points à travailler</h2>
          <ul>{constats.map((c) => <li key={c.id}>{c.titre}</li>)}</ul>
          <a class="bouton" href="#/coach">Voir les conseils du coach</a>
        </section>
      )}
      {mesures.map((i) => (
        <section class="carte" key={i.id} data-test={`mesure-${i.id}`}>
          <h2>{i.titre}</h2>
          <MiniCourbe i={i} />
          <p>{i.texte}</p>
          <p class="discret">{i.explication}</p>
        </section>
      ))}
      {notes.length > 0 && (
        <section class="carte" data-test="notes">
          <h2>Notes maîtrisées : {maitrisees}</h2>
          <div class="notes">{notes.map((n) => <span key={n.midi} class={n.maitrisee ? 'ok' : ''}><strong>{n.maitrisee ? '✓ ' : ''}{nomNote(n.midi)}</strong>{n.justes}/{n.essais}</span>)}</div>
          <p class="discret">Notes justes sur tes cinq derniers passages. Une note est maîtrisée à partir de trois passages, dont 80 % justes.</p>
        </section>
      )}
      {etendue && (
        <section class="carte" data-test="etendue">
          <h2>Étendue vocale observée</h2>
          <p>Zone confortable : {nomNote(etendue.graveConf)} → {nomNote(etendue.aiguConf)}</p>
          <p>Notes extrêmes détectées : {nomNote(etendue.graveObs)} → {nomNote(etendue.aiguObs)}</p>
        </section>
      )}
      <Parcours etat={parcours} />
      <section class="carte" data-test="historique">
        <h2>Historique des séances</h2>
        {recentes.length === 0 ? <p>Aucune séance pour l’instant. Tes courbes apparaîtront ici dès tes premiers exercices.</p> : (
          <ul>
            {(tout ? recentes : recentes.slice(0, HISTORIQUE_COURT)).map((s) => (
              <li key={s.id}>{formatDate.format(new Date(s.date))} — {espaceParId(s.espace)?.titre ?? s.espace} · {s.exercice} · {resumeSeance(s)}</li>
            ))}
          </ul>
        )}
        {!tout && recentes.length > HISTORIQUE_COURT && <button class="bouton" onClick={() => setTout(true)}>Voir les {recentes.length} séances</button>}
      </section>
    </>
  );
}
