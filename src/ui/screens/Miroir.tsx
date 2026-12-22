import { useRef, useState } from 'preact/hooks';
import { POINTS_POSTURE } from '../../coach/posture';
import { parler, taire } from '../../coach/voix';
import { ajouterSeance } from '../../data/db';
import { Entete, nouvelId } from '../commun';
import { useCamera } from '../useCamera';

export function Miroir() {
  const camera = useCamera();
  const [rang, setRang] = useState<number | null>(null);
  const [aCorriger, setACorriger] = useState<string[]>([]);
  const [conseil, setConseil] = useState(false);
  const [message, setMessage] = useState('');
  const debut = useRef(0);
  const visible = camera.etat === 'allumee';

  const aller = (i: number, corriger: string[]) => {
    setConseil(false);
    setRang(i);
    const p = POINTS_POSTURE[i];
    if (p) return parler(`${p.titre}. ${p.consigne} ${p.question}`);
    taire();
    ajouterSeance({
      id: nouvelId(), date: new Date().toISOString(), espace: 'miroir', exercice: 'Liste de contrôle', dureeS: Math.round((Date.now() - debut.current) / 1000),
      mesures: { pointsOk: POINTS_POSTURE.length - corriger.length, pointsTotal: POINTS_POSTURE.length, aCorriger: corriger.join(' ') },
    }).catch(() => setMessage('Cette vérification n’a pas pu être enregistrée sur l’appareil.'));
  };
  const commencer = () => {
    debut.current = Date.now();
    setMessage('');
    setACorriger([]);
    aller(0, []);
  };
  const corriger = () => {
    setACorriger([...aCorriger, POINTS_POSTURE[rang!]!.id]);
    setConseil(true);
    parler(POINTS_POSTURE[rang!]!.correction);
  };
  const quitter = () => {
    taire();
    setRang(null);
  };

  const point = rang === null ? undefined : POINTS_POSTURE[rang];
  return (
    <>
      <Entete titre="Miroir et posture" intro={rang === null && !visible ? 'Observe-toi et vérifie six points avant de chanter.' : undefined} />
      <div class="miroir" hidden={!visible} data-test="miroir">
        <video ref={camera.video} playsInline muted aria-label="Ton image en miroir" />
        <button class="bouton" onClick={camera.eteindre}>Éteindre la caméra</button>
      </div>
      {camera.erreur && <p class="message erreur" role="alert" data-test="erreur-camera">{camera.erreur}</p>}
      {camera.etat === 'interrompue' && <p class="message" role="status" data-test="camera-coupee">La caméra a été coupée. Rallume-la quand tu veux.</p>}
      {!visible && (
        <section class="carte" data-test="camera">
          <p>La caméra est facultative : un vrai miroir convient aussi. L’image s’affiche seulement ici, sans être enregistrée, analysée ni envoyée. Le son n’est pas capté.</p>
          <div class="rangee"><button class="bouton" disabled={camera.etat === 'demarrage'} onClick={() => void camera.allumer()}>{camera.etat === 'demarrage' ? 'Démarrage…' : 'Allumer la caméra'}</button></div>
        </section>
      )}
      {message && <p class="message erreur" role="alert">{message}</p>}
      {rang === null && (
        <section class="carte">
          <h2>Liste de contrôle</h2>
          <p>Six points à observer, un par un. C’est toi qui réponds : l’application ne juge pas ton image.</p>
          <div class="rangee"><button class="bouton principal" onClick={commencer}>Commencer la liste</button></div>
        </section>
      )}
      {point && (
        <section class="carte" data-test="point">
          <span class="sur-titre">{rang! + 1} sur {POINTS_POSTURE.length} · {point.titre}</span>
          {conseil ? (
            <>
              <p class="consigne">{point.correction}</p>
              <div class="rangee"><button class="bouton principal" onClick={() => aller(rang! + 1, aCorriger)}>Point suivant</button></div>
            </>
          ) : (
            <>
              <p>{point.consigne}</p>
              <p class="consigne">{point.question}</p>
              <div class="rangee">
                <button class="bouton principal" onClick={() => aller(rang! + 1, aCorriger)}>Oui</button>
                <button class="bouton" onClick={corriger}>Pas encore</button>
              </div>
            </>
          )}
          <button class="bouton" onClick={quitter}>Arrêter la liste</button>
        </section>
      )}
      {rang === POINTS_POSTURE.length && (
        <section class="carte" data-test="bilan">
          <h2>{POINTS_POSTURE.length - aCorriger.length} points sur {POINTS_POSTURE.length} en place</h2>
          {aCorriger.length === 0 ? <p>Garde ces sensations pour ton échauffement.</p> : (
            <>
              <p>À surveiller pendant que tu chantes :</p>
              <ul>{POINTS_POSTURE.filter((p) => aCorriger.includes(p.id)).map((p) => <li key={p.id}>{p.titre} : {p.correction}</li>)}</ul>
            </>
          )}
          <p class="discret">Si une tension ou une gêne persiste, arrête-toi. Si elle dure plusieurs jours, consulte un médecin ou un phoniatre.</p>
          <div class="rangee">
            <a class="bouton principal" href="#/espace/echauffement">Passer à l’échauffement</a>
            <button class="bouton" onClick={commencer}>Refaire</button>
          </div>
        </section>
      )}
    </>
  );
}
