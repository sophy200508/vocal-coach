import { ESPACES } from '../espaces';
import { Icone } from '../icones';

const TEXTES = {
  entrainement: { sur: 'Exercices', titre: 'S’entraîner', intro: 'Six espaces de travail, de l’échauffement aux styles musicaux.' },
  studio: { sur: 'Studio', titre: 'Chansons et enregistrements', intro: 'Tes prises et tes propres chansons, conservées sur ton iPhone.' },
} as const;

export function Groupe({ groupe }: { groupe: 'entrainement' | 'studio' }) {
  const t = TEXTES[groupe];
  return (
    <>
      <section>
        <p class="sur-titre">{t.sur}</p>
        <h1>{t.titre}</h1>
        <p class="intro">{t.intro}</p>
      </section>
      <div class="pile">
        {groupe === 'entrainement' && (
          <a class="carte lien" href="#/direct" data-test="lien-direct">
            <span class="texte">
              <h3>Analyse en direct</h3>
              <span class="badge pret" style="align-self:flex-start">Disponible · à valider sur iPhone</span>
            </span>
            <span class="chevron"><Icone.chevron /></span>
          </a>
        )}
        {ESPACES.filter((e) => e.groupe === groupe).map((e) => (
          <a class="carte lien" href={`#/espace/${e.id}`} key={e.id}>
            <span class="texte">
              <h3>{e.titre}</h3>
              <span class={e.disponible ? 'badge pret' : 'badge'} style="align-self:flex-start">{e.disponible ? 'Disponible' : 'À venir'}</span>
            </span>
            <span class="chevron"><Icone.chevron /></span>
          </a>
        ))}
      </div>
    </>
  );
}
