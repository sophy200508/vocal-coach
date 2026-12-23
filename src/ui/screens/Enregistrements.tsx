import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { analyserPrise, debutVoix } from '../../audio/pitch/analyse';
import { analyserFichier } from '../../audio/recorder/importation';
import { ajouterPrise, lireAudio, lireReglages, listerChansons, listerPrises, modifierPrise, supprimerPrise } from '../../data/db';
import { lireParcours } from '../../data/parcours';
import type { Chanson, Etendue, Prise } from '../../data/models';
import { nomNote } from '../../audio/pitch/notes';
import { tonalite } from '../../coach/tonalite';
import { nouvelId } from '../commun';
import { COULEURS, Courbe } from '../Courbe';
import { Icone } from '../icones';
import { transmettre } from '../partage';
import { Enregistrer, Lecteur, ListePrises, mesures, nomFichier } from '../Prises';

const MAX_COMPARAISON = 3;

export function Enregistrements({ id }: { id: string | null }) {
  const [prises, setPrises] = useState<Prise[] | null>(null);
  const [chansons, setChansons] = useState<Chanson[]>([]);
  const charger = async () => {
    setPrises(await listerPrises());
    setChansons(await listerChansons());
  };
  useEffect(() => void charger(), [id]);

  if (!prises) return <p>Lecture des données…</p>;
  if (id) {
    const p = prises.find((x) => x.id === id);
    return p ? <Fiche key={id} prise={p} chansons={chansons} surChange={charger} /> : (
      <div class="carte"><h2>Prise introuvable</h2><a class="bouton" href="#/espace/enregistrements">Voir mes enregistrements</a></div>
    );
  }
  return <Liste prises={prises} surChange={charger} />;
}

function Liste({ prises, surChange }: { prises: Prise[]; surChange: () => Promise<void> }) {
  const [selection, setSelection] = useState<string[] | null>(null);
  const [comparer, setComparer] = useState(false);
  const [progres, setProgres] = useState<number | null>(null);
  const [erreur, setErreur] = useState('');
  const fichier = useRef<HTMLInputElement>(null);

  const importer = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    setErreur('');
    setProgres(0);
    try {
      const { trames, dureeS } = await analyserFichier(f, setProgres);
      const p: Prise = {
        id: nouvelId(), date: new Date().toISOString(), titre: f.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Fichier importé',
        source: 'import', dureeS, chansonId: null, analyse: analyserPrise(trames),
      };
      await ajouterPrise(p, f).catch(() => {
        throw new Error('Pas assez de place sur l’appareil pour garder ce fichier.');
      });
      await surChange();
      location.hash = `#/espace/enregistrements/${p.id}`;
    } catch (x) {
      setErreur((x as Error).message);
    }
    setProgres(null);
  };

  const choisir = (id: string) =>
    setSelection((s) => (s!.includes(id) ? s!.filter((x) => x !== id) : s!.length < MAX_COMPARAISON ? [...s!, id] : s));

  if (comparer && selection) return <Comparaison prises={selection.map((x) => prises.find((p) => p.id === x)!)} retour={() => { setComparer(false); setSelection(null); }} />;

  return (
    <>
      <a class="retour" href="#/studio"><Icone.retour /> Studio</a>
      <section><h1>Mes enregistrements</h1></section>
      {!selection && (
        <>
          <Enregistrer titre="Prise" chansonId={null} surFin={(p) => (location.hash = `#/espace/enregistrements/${p.id}`)} />
          <section class="carte">
            <h2>Importer un fichier</h2>
            <p>L’analyse n’est fiable que sur une voix seule. Avec de la musique derrière, la courbe peut suivre les instruments.</p>
            <div class="rangee"><button class="bouton" disabled={progres !== null} onClick={() => fichier.current?.click()}>
              {progres === null ? 'Choisir un fichier audio' : `Analyse… ${Math.round(progres * 100)} %`}
            </button></div>
            <input ref={fichier} type="file" accept="audio/*,.m4a,.mp3,.wav" hidden onChange={importer} />
            {erreur && <p class="message erreur" role="alert" data-test="erreur-import">{erreur}</p>}
          </section>
        </>
      )}
      {prises.length === 0 ? <p class="intro">Aucune prise pour l’instant.</p> : (
        <>
          {prises.length > 1 && !selection && <button class="bouton" onClick={() => setSelection([])}>Comparer des prises</button>}
          {selection && (
            <section class="carte">
              <p>Choisis deux ou trois prises du même passage.</p>
              <div class="rangee">
                <button class="bouton principal" disabled={selection.length < 2} onClick={() => setComparer(true)}>Comparer ({selection.length})</button>
                <button class="bouton" onClick={() => setSelection(null)}>Annuler</button>
              </div>
            </section>
          )}
          <ListePrises prises={prises} selection={selection ?? undefined} surSelection={choisir} />
        </>
      )}
    </>
  );
}

const demiTons = (n: number) => `${n} demi-ton${n > 1 ? 's' : ''}`;

/** Le passage chanté tient-il dans la zone confortable, et sinon de combien changer la tonalité ? */
function CarteTonalite({ prise }: { prise: Prise }) {
  const [zone, setZone] = useState<Etendue | null | undefined>(undefined);
  useEffect(() => void lireReglages().then((r) => setZone(r.etendue ?? null)), []);
  if (zone === undefined) return null;
  const t = tonalite(prise.analyse, zone ?? undefined);
  return (
    <section class="carte" data-test="tonalite">
      <h2>Tonalité pour ta voix</h2>
      {t.cas === 'insuffisant' && <p>Pas assez de notes tenues dans cette prise pour te conseiller une tonalité.</p>}
      {t.cas === 'sans-zone' && (
        <>
          <p>Il me faut d’abord ta zone confortable, pour la comparer à cette prise.</p>
          <div class="rangee"><a class="bouton" href="#/espace/etendue">Mesurer ma zone</a></div>
        </>
      )}
      {'grave' in t && zone && (
        <>
          <p>Prise : {nomNote(t.grave)} → {nomNote(t.aigu)}. Ta zone confortable : {nomNote(zone.graveConf)} → {nomNote(zone.aiguConf)}.</p>
          <p class="consigne">
            {t.cas === 'dedans' && 'Garde cette tonalité : tout tient dans ta zone confortable.'}
            {t.cas === 'decaler' && `Essaie ${demiTons(Math.abs(t.demiTons))} plus ${t.demiTons < 0 ? 'bas' : 'haut'} : tout tiendrait dans ta zone confortable.`}
            {t.cas === 'trop-large' && `Changer la tonalité ne suffit pas : ce passage couvre ${demiTons(t.aigu - t.grave)}, ta zone ${demiTons(zone.aiguConf - zone.graveConf)}. Simplifie les notes extrêmes, sans les forcer.`}
          </p>
          {t.cas === 'decaler' && <p class="discret">Règle ton accompagnement ou ton karaoké de {t.demiTons > 0 ? '+' : '−'}{Math.abs(t.demiTons)} par rapport à la tonalité de cette prise.</p>}
          <p class="discret">Valable pour les notes de cette prise seulement. Enregistre le passage le plus grave et le plus aigu de la chanson. Avec de la musique derrière la voix, ce conseil n’est pas fiable.</p>
        </>
      )}
    </section>
  );
}

function Fiche({ prise, chansons, surChange }: { prise: Prise; chansons: Chanson[]; surChange: () => Promise<void> }) {
  const [titre, setTitre] = useState(prise.titre);
  const [confirme, setConfirme] = useState(false);
  const [message, setMessage] = useState('');
  const modifier = async (p: Prise, texte: string) => {
    if (p.chansonId !== prise.chansonId) await lireParcours(); // retient l'étape avant de changer la prise de chanson
    await modifierPrise(p);
    await surChange();
    setMessage(texte);
  };
  const exporter = async () => {
    try {
      const b = await lireAudio(prise.id);
      if (!b) throw new Error();
      const r = await transmettre(new File([b], nomFichier(prise, b.type), { type: b.type }));
      setMessage(r === 'annule' ? 'Export annulé.' : 'Prise exportée.');
    } catch {
      setMessage('L’export a échoué.');
    }
  };
  const supprimer = async () => {
    await lireParcours(); // retient l'étape que cette prise a pu valider
    await supprimerPrise(prise.id);
    location.hash = '#/espace/enregistrements';
  };
  return (
    <>
      <a class="retour" href="#/espace/enregistrements"><Icone.retour /> Mes enregistrements</a>
      <section><h1 class="titre-prise">{prise.titre}</h1></section>
      <section class="carte"><Lecteur prise={prise} /></section>
      <section class="carte" data-test="analyse">
        <h2>Analyse</h2>
        <table><tbody>{mesures(prise.analyse).map(([n, v]) => <tr key={n}><th>{n}</th><td>{v}</td></tr>)}</tbody></table>
        <p class="discret">« Écart à la gamme » mesure si tes notes tenues sont bien espacées entre elles : proche de 0, c’est précis ; vers 25, aucune gamme nette ne se dégage. L’application ne connaît pas ta mélodie : elle ne peut pas dire si c’étaient les bonnes notes, ni juger ton interprétation.</p>
      </section>
      <CarteTonalite prise={prise} />
      <form class="carte" onSubmit={(e) => { e.preventDefault(); const t = titre.trim(); if (t) void modifier({ ...prise, titre: t }, 'Titre enregistré.'); }}>
        <label>Titre<input type="text" name="titre" maxLength={80} value={titre} onInput={(e) => setTitre(e.currentTarget.value)} /></label>
        {chansons.length > 0 && (
          <label>Chanson
            <select name="chanson" value={prise.chansonId ?? ''} onChange={(e) => void modifier({ ...prise, chansonId: e.currentTarget.value || null }, 'Chanson enregistrée.')}>
              <option value="">Aucune</option>
              {chansons.map((c) => <option key={c.id} value={c.id}>{c.titre}</option>)}
            </select>
          </label>
        )}
        <div class="rangee">
          <button class="bouton" type="submit">Renommer</button>
          <button class="bouton" type="button" onClick={() => void exporter()}>Exporter le son</button>
        </div>
        {message && <p class="message" role="status">{message}</p>}
      </form>
      <section class="carte">
        {confirme ? (
          <>
            <p>Supprimer définitivement cette prise ?</p>
            <div class="rangee">
              <button class="bouton danger" onClick={() => void supprimer()}>Confirmer la suppression</button>
              <button class="bouton" onClick={() => setConfirme(false)}>Annuler</button>
            </div>
          </>
        ) : <div class="rangee"><button class="bouton danger" onClick={() => setConfirme(true)}>Supprimer…</button></div>}
      </section>
    </>
  );
}

function Comparaison({ prises, retour }: { prises: Prise[]; retour: () => void }) {
  const [ecoutee, setEcoutee] = useState(0);
  const traces = useMemo(() => prises.map((p) => ({ courbe: p.analyse.courbe, debutS: debutVoix(p.analyse.courbe) })), []);
  const lignes = prises.map((p) => mesures(p.analyse));
  return (
    <div class="pile" data-test="comparaison">
      <button class="retour" onClick={retour}><Icone.retour /> Mes enregistrements</button>
      <h1>Comparaison</h1>
      <section class="carte">
        <Courbe traces={traces} dureeS={Math.max(...prises.map((p, i) => p.dureeS - traces[i]!.debutS))} />
        <p class="discret">Les courbes sont alignées sur la première note de chaque prise.</p>
        <table>
          <thead><tr><th />{prises.map((p, i) => <th key={p.id} style={`color:${COULEURS[i]}`}>Prise {i + 1}</th>)}</tr></thead>
          <tbody>{lignes[0]!.map(([nom], k) => <tr key={nom}><th>{nom}</th>{lignes.map((l, i) => <td key={i}>{l[k]![1]}</td>)}</tr>)}</tbody>
        </table>
      </section>
      <section class="carte">
        <h2>Écouter</h2>
        <div class="rangee">
          {prises.map((p, i) => <button key={p.id} class="bouton" aria-pressed={i === ecoutee} style={`color:${COULEURS[i]}`} onClick={() => setEcoutee(i)}>Prise {i + 1}</button>)}
        </div>
        <p>{prises[ecoutee]!.titre}</p>
        <Lecteur key={prises[ecoutee]!.id} prise={prises[ecoutee]!} />
      </section>
    </div>
  );
}
