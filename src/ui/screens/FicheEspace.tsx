import { espaceParId } from '../espaces';
import { Icone } from '../icones';

export function FicheEspace({ id }: { id: string }) {
  const e = espaceParId(id);
  if (!e) {
    return (
      <div class="carte">
        <h2>Espace introuvable</h2>
        <a class="bouton" href="#/entrainement">Voir les exercices</a>
      </div>
    );
  }
  const parent = e.groupe === 'studio' ? { href: '#/studio', nom: 'Studio' } : { href: '#/entrainement', nom: 'Exercices' };
  return (
    <>
      <a class="retour" href={parent.href}><Icone.retour /> {parent.nom}</a>
      <section>
        <h1>{e.titre}</h1>
        <p class="intro">{e.resume}</p>
      </section>
      {!e.disponible && (
        <section class="carte">
          <span class="badge" style="align-self:flex-start">À venir · étape {e.phase} sur 10</span>
          <p>Cet espace n’est pas encore utilisable. Il n’apparaîtra comme disponible qu’une fois développé et testé.</p>
        </section>
      )}
      <section class="carte">
        <h2>Ce qui sera mesuré</h2>
        <ul>{e.mesure.map((m) => <li key={m}>{m}</li>)}</ul>
      </section>
      <section class="carte">
        <h2>Ce que l’application ne prétendra pas</h2>
        <ul>{e.limites.map((m) => <li key={m}>{m}</li>)}</ul>
      </section>
    </>
  );
}
