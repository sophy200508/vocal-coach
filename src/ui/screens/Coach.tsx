import { useEffect, useState } from 'preact/hooks';
import { analyserParcours, seanceDuJour, type Constat, type EtapeJour } from '../../coach/bilan';
import { parler, voixDisponible } from '../../coach/voix';
import { lireReglages, listerSeances } from '../../data/db';
import { Icone } from '../icones';

export function Coach() {
  const [plan, setPlan] = useState<EtapeJour[] | null>(null);
  const [constats, setConstats] = useState<Constat[]>([]);
  useEffect(() => {
    void Promise.all([listerSeances(), lireReglages()]).then(([s, r]) => {
      setPlan(seanceDuJour(s, r));
      setConstats(analyserParcours(s, r));
    });
  }, []);
  if (!plan) return <p>Lecture de tes résultats…</p>;
  const suivante = plan.find((e) => !e.faite);

  return (
    <>
      <section>
        <p class="sur-titre">Mon coach vocal</p>
        <h1>{suivante ? 'Ta séance du jour' : 'Séance du jour terminée'}</h1>
        <p class="intro">{suivante ? 'Composée à partir de tes résultats. Arrête quand tu veux.' : 'Bravo pour ta régularité. Laisse ta voix se reposer.'}</p>
      </section>
      <div class="pile" data-test="plan">
        {plan.map((e, i) => (
          <a class="carte lien" key={e.espace} href={`#/espace/${e.espace}`}>
            <span class="texte"><h3>{i + 1}. {e.titre}</h3><span class="discret">{e.pourquoi}</span></span>
            {e.faite ? <span class="badge pret">Fait</span> : <span class="chevron"><Icone.chevron /></span>}
          </a>
        ))}
      </div>
      <h2>Ce que montrent tes mesures</h2>
      {constats.length === 0 && (
        <section class="carte" data-test="constats"><p>Rien d’important à corriger dans tes dernières mesures. Continue régulièrement et essaie les exercices par style.</p></section>
      )}
      {constats.map((c) => (
        <section class="carte" key={c.id} data-test="constats">
          <h3>{c.titre}</h3>
          <p>{c.constat}</p>
          <p>{c.consigne}</p>
          <div class="rangee">
            <a class="bouton" href={`#/espace/${c.espace}`}>{c.action}</a>
            {voixDisponible() && <button class="bouton" onClick={() => parler(`${c.titre}. ${c.constat} ${c.consigne}`, true)}>Écouter le conseil</button>}
          </div>
        </section>
      ))}
      <section class="carte">
        <h2>Prendre soin de ta voix</h2>
        <ul>
          <li>Ne force jamais, surtout vers les aigus ou pour chanter plus fort.</li>
          <li>Arrête-toi dès qu’il y a gêne, douleur ou voix enrouée.</li>
          <li>Si une gêne dure plusieurs jours, consulte un médecin ou un phoniatre.</li>
        </ul>
        <p class="discret">Les scores notent des exercices, pas ta qualité artistique. Je ne peux pas mesurer la nasalité, la tension ni l’état de tes cordes vocales.</p>
      </section>
    </>
  );
}
