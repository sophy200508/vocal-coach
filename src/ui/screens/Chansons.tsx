import { useEffect, useState } from 'preact/hooks';
import { ecrireChanson, listerChansons, listerPrises, supprimerChanson } from '../../data/db';
import { lireParcours } from '../../data/parcours';
import type { Chanson, Prise } from '../../data/models';
import { nouvelId } from '../commun';
import { ImportMelodie } from '../ImportMelodie';
import { Icone } from '../icones';
import { Enregistrer, ListePrises } from '../Prises';

export function Chansons({ id }: { id: string | null }) {
  const [chansons, setChansons] = useState<Chanson[] | null>(null);
  const [prises, setPrises] = useState<Prise[]>([]);
  const charger = async () => {
    setPrises(await listerPrises());
    setChansons(await listerChansons());
  };
  useEffect(() => void charger(), [id]);

  if (!chansons) return <p>Lecture des données…</p>;
  if (id === 'nouvelle') return <Formulaire chanson={null} surFin={(c) => (location.hash = c ? `#/espace/chansons/${c.id}` : '#/espace/chansons')} />;
  if (id) {
    const c = chansons.find((x) => x.id === id);
    return c ? <Fiche key={id} chanson={c} prises={prises.filter((p) => p.chansonId === id)} surChange={charger} /> : (
      <div class="carte"><h2>Chanson introuvable</h2><a class="bouton" href="#/espace/chansons">Voir mes chansons</a></div>
    );
  }
  return (
    <>
      <a class="retour" href="#/studio"><Icone.retour /> Studio</a>
      <section><h1>Mes chansons</h1><p class="intro">Tes textes, tes notes de travail et tes prises, au même endroit.</p></section>
      <a class="bouton principal" href="#/espace/chansons/nouvelle">Ajouter une chanson</a>
      {chansons.length === 0 ? <p class="intro">Aucune chanson pour l’instant.</p> : (
        <div class="pile" data-test="chansons">
          {chansons.map((c) => {
            const n = prises.filter((p) => p.chansonId === c.id).length;
            return (
              <a class="carte lien" key={c.id} href={`#/espace/chansons/${c.id}`}>
                <span class="texte"><h3>{c.titre}</h3><span class="discret">{n === 0 ? 'aucune prise' : n === 1 ? '1 prise' : `${n} prises`}</span></span>
                <span class="chevron"><Icone.chevron /></span>
              </a>
            );
          })}
        </div>
      )}
    </>
  );
}

function Formulaire({ chanson, surFin }: { chanson: Chanson | null; surFin: (c: Chanson | null) => void }) {
  const [titre, setTitre] = useState(chanson?.titre ?? '');
  const [paroles, setParoles] = useState(chanson?.paroles ?? '');
  const [notes, setNotes] = useState(chanson?.notes ?? '');
  const [erreur, setErreur] = useState('');
  const enregistrer = async (e: Event) => {
    e.preventDefault();
    if (!titre.trim()) return setErreur('Donne un titre à ta chanson.');
    const c: Chanson = { ...chanson, id: chanson?.id ?? nouvelId(), creeLe: chanson?.creeLe ?? new Date().toISOString(), titre: titre.trim(), paroles, notes };
    try {
      await ecrireChanson(c);
      surFin(c);
    } catch {
      setErreur('Enregistrement impossible sur cet appareil.');
    }
  };
  return (
    <form class="carte" onSubmit={enregistrer} data-test="formulaire-chanson">
      <h2>{chanson ? 'Modifier la chanson' : 'Nouvelle chanson'}</h2>
      <label>Titre<input type="text" name="titre" maxLength={80} value={titre} onInput={(e) => setTitre(e.currentTarget.value)} /></label>
      <label>Paroles<textarea name="paroles" rows={10} value={paroles} onInput={(e) => setParoles(e.currentTarget.value)} /></label>
      <label>Notes de travail<textarea name="notes" rows={4} value={notes} onInput={(e) => setNotes(e.currentTarget.value)} /></label>
      {erreur && <p class="message erreur" role="alert">{erreur}</p>}
      <div class="rangee">
        <button class="bouton principal" type="submit">Enregistrer la chanson</button>
        <button class="bouton" type="button" onClick={() => surFin(null)}>Annuler</button>
      </div>
    </form>
  );
}

function Fiche({ chanson, prises, surChange }: { chanson: Chanson; prises: Prise[]; surChange: () => Promise<void> }) {
  const [edition, setEdition] = useState(false);
  const [confirme, setConfirme] = useState(false);
  if (edition) return <Formulaire chanson={chanson} surFin={(c) => { setEdition(false); if (c) void surChange(); }} />;
  const supprimer = async () => {
    await lireParcours(); // retient l'étape que ses prises ont pu valider
    await supprimerChanson(chanson.id);
    location.hash = '#/espace/chansons';
  };
  return (
    <>
      <a class="retour" href="#/espace/chansons"><Icone.retour /> Mes chansons</a>
      <section><h1>{chanson.titre}</h1></section>
      <Enregistrer titre={chanson.titre} chansonId={chanson.id} surFin={() => void surChange()} />
      {chanson.paroles && <section class="carte"><h2>Paroles</h2><p class="paroles" data-test="paroles">{chanson.paroles}</p></section>}
      {chanson.notes && <section class="carte"><h2>Notes de travail</h2><p class="paroles">{chanson.notes}</p></section>}
      <ImportMelodie chanson={chanson} surChange={surChange} />
      <h2>Prises</h2>
      {prises.length === 0 ? <p class="intro">Aucune prise pour cette chanson.</p> : <ListePrises prises={prises} />}
      <section class="carte">
        {confirme ? (
          <>
            <p>Supprimer la chanson et ses textes ? Les prises resteront dans Mes enregistrements.</p>
            <div class="rangee">
              <button class="bouton danger" onClick={() => void supprimer()}>Confirmer la suppression</button>
              <button class="bouton" onClick={() => setConfirme(false)}>Annuler</button>
            </div>
          </>
        ) : (
          <div class="rangee">
            <button class="bouton" onClick={() => setEdition(true)}>Modifier</button>
            <button class="bouton danger" onClick={() => setConfirme(true)}>Supprimer…</button>
          </div>
        )}
      </section>
    </>
  );
}
