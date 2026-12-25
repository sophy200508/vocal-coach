import { useRef, useState } from 'preact/hooks';
import { lireMidi, TAILLE_MIDI_MAX, versPartition, voieConseillee, type FichierMidi } from '../audio/midi';
import { dureePartition, etendueChant } from '../audio/partition';
import { nomNote } from '../audio/pitch/notes';
import { ecrireChanson } from '../data/db';
import type { Chanson } from '../data/models';

/** Associe à une chanson la mélodie d'un fichier MIDI ou KAR, pour la chanter avec le défilement. */
export function ImportMelodie({ chanson, surChange }: { chanson: Chanson; surChange: () => Promise<void> }) {
  const choix = useRef<HTMLInputElement>(null);
  const [fichier, setFichier] = useState<FichierMidi | null>(null);
  const [voie, setVoie] = useState(0);
  const [message, setMessage] = useState('');

  const lire = async (f: File | undefined) => {
    if (!f) return;
    setMessage('');
    setFichier(null);
    try {
      if (f.size > TAILLE_MIDI_MAX) throw new Error('Ce fichier est trop lourd pour un fichier MIDI.');
      const m = lireMidi(await f.arrayBuffer());
      setVoie(voieConseillee(m));
      setFichier(m);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  const enregistrer = async (c: Chanson) => {
    try {
      await ecrireChanson(c);
      setFichier(null);
      await surChange();
    } catch {
      setMessage('Enregistrement impossible sur cet appareil.');
    }
  };
  const apercu = fichier && versPartition(fichier, voie);
  const e = apercu && apercu.notes.length > 0 ? etendueChant(apercu) : null;

  return (
    <section class="carte" data-test="melodie">
      <h2>Mélodie à chanter</h2>
      {chanson.partition && !fichier && <a class="bouton principal" href={`#/espace/chanter/${chanson.id}`}>Chanter avec le défilement</a>}
      {!fichier && <p>{chanson.partition ? 'Une mélodie est associée à cette chanson.' : 'Ajoute un fichier MIDI ou KAR (karaoké) de cette chanson : l’app fera défiler les notes et les paroles, dans ta tonalité. Un MP3 ne convient pas, car il ne contient pas les notes.'}</p>}
      {fichier && (
        <>
          <label>Piste chantée
            <select name="voie" value={voie} onChange={(x) => setVoie(Number(x.currentTarget.value))}>
              {fichier.voies.map((v, i) => <option key={i} value={i}>{v.nom || `Piste ${i + 1}`} · {v.notes.length} notes</option>)}
            </select>
          </label>
          {e ? <p>{apercu!.notes.length} notes, de {nomNote(e.grave)} à {nomNote(e.aigu)}, {Math.round(dureePartition(apercu!))} secondes. {apercu!.notes.some((n) => n.syl) ? 'Paroles trouvées dans le fichier.' : 'Pas de paroles dans le fichier.'}</p> : <p>Cette piste ne contient pas de mélodie utilisable.</p>}
          <p class="discret">Si tu ne reconnais pas l’air à l’écoute, reviens ici et choisis une autre piste.</p>
        </>
      )}
      {message && <p class="message erreur" role="alert">{message}</p>}
      <input ref={choix} type="file" name="midi" hidden onChange={(x) => { void lire(x.currentTarget.files?.[0]); x.currentTarget.value = ''; }} />
      <div class="rangee">
        {fichier && <button class="bouton principal" disabled={!e} onClick={() => void enregistrer({ ...chanson, partition: apercu! })}>Utiliser cette piste</button>}
        {fichier ? <button class="bouton" onClick={() => setFichier(null)}>Annuler</button> : <button class="bouton" onClick={() => choix.current?.click()}>{chanson.partition ? 'Changer de fichier' : 'Choisir un fichier'}</button>}
        {chanson.partition && !fichier && <button class="bouton" onClick={() => { const { partition: _, ...c } = chanson; void enregistrer(c); }}>Retirer la mélodie</button>}
      </div>
      <p class="discret">Le fichier reste sur ton appareil.</p>
    </section>
  );
}
