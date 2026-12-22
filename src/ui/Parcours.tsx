import { useState } from 'preact/hooks';
import { PROGRAMME, type EtatParcours } from '../coach/programme';

/** Les quatre étapes du parcours ; l'étape en cours montre ce qui est mesuré comme acquis. */
export function Parcours({ etat }: { etat: EtatParcours }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <section class="carte" data-test="parcours">
      <h2>Ton parcours</h2>
      <p>{etat.etape >= PROGRAMME.length ? 'Les quatre étapes sont acquises. Continue avec tes chansons et ta séance du jour.' : 'Tu avances quand tes résultats le montrent. Les semaines sont un repère, pas une échéance.'}</p>
      <div>
        {PROGRAMME.map((b, i) => (
          <div class="etape" key={b.titre}>
            <div class="rail"><span class={`pastille ${i < etat.etape ? 'pleine' : ''}`} />{i < PROGRAMME.length - 1 && <span class="fil" />}</div>
            <div class="contenu">
              <span class="quand">{b.semaines}{i < etat.etape ? ' · acquis' : i === etat.etape ? ' · en cours' : ''}</span>
              <h3>{b.titre}</h3>
              {i === etat.etape ? (
                <ul class="criteres">{etat.criteres.map((c) => <li key={c.texte} class={c.atteint ? 'ok' : ''}><span aria-hidden="true">{c.atteint ? '✓' : '○'}</span><a href={`#/espace/${c.espace}`}>{c.texte}</a><span class="discret">{c.atteint ? 'fait' : 'à faire'}</span></li>)}</ul>
              ) : ouvert && <ul>{b.objectifs.map((o) => <li key={o}>{o}</li>)}</ul>}
            </div>
          </div>
        ))}
      </div>
      <button class="bouton" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>{ouvert ? 'Masquer le contenu des étapes' : 'Voir le contenu des étapes'}</button>
    </section>
  );
}
