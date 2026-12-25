import type { CodeErreurMicro } from '../audio/capture/micro';
import type { Seance } from '../data/models';
import { ERREURS_MICRO } from './erreursMicro';
import { Icone } from './icones';

export const nouvelId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
export const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const secondes = (s: number) => `${s.toFixed(1).replace('.', ',')} s`;
export const formatDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function Entete({ titre, intro }: { titre: string; intro?: string }) {
  return (
    <>
      <a class="retour" href="#/entrainement"><Icone.retour /> Exercices</a>
      <section>
        <h1>{titre}</h1>
        {intro && <p class="intro">{intro}</p>}
      </section>
    </>
  );
}

export function CarteErreurMicro({ erreur }: { erreur: { code: CodeErreurMicro; detail: string } | null }) {
  return erreur && (
    <section class="carte" role="alert" data-test="erreur-micro">
      <h2>{ERREURS_MICRO[erreur.code].titre}</h2>
      <p>{ERREURS_MICRO[erreur.code].aide}</p>
      {erreur.detail && <p class="discret">Détail technique : {erreur.detail}</p>}
    </section>
  );
}

export function CartePause({ raison, reprendre, arreter }: { raison: string; reprendre: () => void; arreter: () => void }) {
  return (
    <section class="carte" role="alert" data-test="interrompu">
      <h2>Exercice en pause</h2>
      <p>{raison}</p>
      <div class="rangee">
        <button class="bouton principal" onClick={reprendre}>Reprendre</button>
        <button class="bouton" onClick={arreter}>Arrêter</button>
      </div>
    </section>
  );
}

/** Résumé d'une séance à partir des mesures réellement enregistrées. */
export function resumeSeance(s: Seance): string {
  const m = s.mesures;
  if (s.espace === 'chanter') return typeof m.score === 'number' ? `${m.score} % de notes justes` : 'gêne signalée';
  if (typeof m.paliersReussis === 'number') return `${m.paliersReussis}/${m.paliersMesures} paliers réussis${m.ressenti === 'gene' ? ', gêne signalée' : ''}`;
  if (s.espace === 'vocalises') return 'gêne signalée';
  if (typeof m.notesJustes === 'number') return `${m.notesJustes}/${m.notesMesurees} notes justes`;
  if (typeof m.bonnesReponses === 'number') return `${m.bonnesReponses}/${m.questions} bonnes réponses`;
  if (typeof m.pointsOk === 'number') return `${m.pointsOk}/${m.pointsTotal} points en place`;
  if (typeof m.expirationS === 'number') return `${secondes(m.expirationS)} de souffle`;
  if (typeof m.autoEvaluation === 'string') return `ressenti : ${m.autoEvaluation.toLowerCase()}`;
  if (s.exercice === 'Voyelles tenues') return `variation ±${m.stabiliteCents} cents`;
  if (typeof m.gainDb === 'number') return `volume ${m.gainDb >= 0 ? '+' : ''}${m.gainDb} dB, ${m.reussi ? 'maîtrisé' : 'à retravailler'}`;
  if (m.ressenti === 'gene' && s.exercice === 'Crescendo doux') return 'gêne signalée';
  if (typeof m.zone === 'string') return `zone confortable ${m.zone}`;
  return `${Math.round(s.dureeS)} s`;
}
