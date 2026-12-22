// Éléments partagés par « Mes enregistrements » et « Mes chansons » : enregistrer, lire, lister.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { analyserPrise, type AnalysePrise } from '../audio/pitch/analyse';
import { hzVersMidi, nomNote } from '../audio/pitch/notes';
import { LissageMedian } from '../audio/pitch/stats';
import type { Trame } from '../audio/pitch/types';
import { Enregistreur, extension } from '../audio/recorder/enregistreur';
import { ajouterPrise, lireAudio } from '../data/db';
import type { Prise } from '../data/models';
import { CarteErreurMicro, formatDate, nouvelId } from './commun';
import { Courbe } from './Courbe';
import { Icone } from './icones';
import { transmettre } from './partage';
import { useMicro } from './useMicro';

const DUREE_MAX_S = 600;

export const minutes = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const nomFichier = (p: Prise, type: string) => `${p.titre.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'prise'}.${extension(type)}`;

/** Bouton d'enregistrement. La prise est sauvegardée dès l'arrêt, même en cas d'interruption. */
export function Enregistrer({ titre, chansonId, surFin }: { titre: string; chansonId: string | null; surFin: (p: Prise) => void }) {
  const [etat, setEtat] = useState<'pret' | 'demarrage' | 'enregistre' | 'sauve'>('pret');
  const [duree, setDuree] = useState(0);
  const [note, setNote] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [secours, setSecours] = useState<File | null>(null);
  const vif = useRef({ rec: null as Enregistreur | null, trames: [] as Trame[], lissage: new LissageMedian(5) });

  const micro = useMicro(
    (trames) => {
      const v = vif.current;
      if (!v.rec) return;
      for (const t of trames) {
        v.trames.push(t);
        const hz = v.lissage.ajouter(t);
        if (v.trames.length % 5 === 0) setNote(hz === null ? null : hzVersMidi(hz));
      }
      const d = v.trames[v.trames.length - 1]!.t - v.trames[0]!.t;
      setDuree(Math.floor(d));
      if (d >= DUREE_MAX_S) void arreter('Durée maximale de 10 minutes atteinte.');
    },
    (raison) => {
      if (vif.current.rec) void arreter(`${raison} Ce qui précède est gardé.`);
      else setEtat('pret');
    },
  );

  // Quitter l'écran pendant l'enregistrement : on sauvegarde au lieu de perdre la prise.
  const arreterRef = useRef<(m?: string) => Promise<void>>(async () => undefined);
  useEffect(() => () => void (vif.current.rec && arreterRef.current()), []);

  const demarrer = async () => {
    setMessage('');
    setSecours(null);
    setEtat('demarrage');
    if (!(await micro.ouvrir())) return setEtat('pret');
    try {
      const v = vif.current;
      const rec = new Enregistreur(micro.flux()!);
      v.trames = [];
      v.lissage.vider();
      setDuree(0);
      setNote(null);
      rec.demarrer();
      v.rec = rec;
      setEtat('enregistre');
    } catch {
      micro.arreter();
      setMessage('L’enregistrement n’est pas possible avec ce navigateur.');
      setEtat('pret');
    }
  };

  const arreter = async (info = '') => {
    const v = vif.current;
    const rec = v.rec;
    if (!rec) return;
    v.rec = null;
    setEtat('sauve');
    const audio = await rec.arreter();
    micro.arreter();
    setEtat('pret');
    const trames = v.trames;
    const d = trames.length ? trames[trames.length - 1]!.t - trames[0]!.t : 0;
    if (!audio || d < 0.5) return setMessage('Rien n’a été enregistré : la prise était trop courte.');
    const prise: Prise = {
      id: nouvelId(), date: new Date().toISOString(), titre: `${titre} · ${formatDate.format(new Date())}`,
      source: 'micro', dureeS: d, chansonId, analyse: analyserPrise(trames),
    };
    try {
      await ajouterPrise(prise, audio);
    } catch {
      setSecours(new File([audio], nomFichier(prise, audio.type), { type: audio.type }));
      return setMessage('Pas assez de place sur l’appareil pour garder cette prise dans l’application. Exporte-la maintenant.');
    }
    setMessage(info);
    surFin(prise);
  };
  arreterRef.current = arreter;

  return (
    <>
      <CarteErreurMicro erreur={micro.erreur} />
      <section class="carte centre" data-test="enregistreur">
        {etat === 'enregistre' ? (
          <>
            <span class="sur-titre rouge">● Enregistrement</span>
            <span class="chiffre" data-test="chrono">{minutes(duree)}</span>
            <p>{note === null ? 'Je t’écoute.' : `Note entendue : ${nomNote(note)}`}</p>
            <button class="bouton principal" onClick={() => void arreter()}>Arrêter et garder</button>
          </>
        ) : (
          <>
            <button class="bouton principal" disabled={etat !== 'pret'} onClick={() => void demarrer()}>
              {etat === 'demarrage' ? 'Démarrage…' : etat === 'sauve' ? 'Sauvegarde…' : 'Enregistrer ma voix'}
            </button>
            <p>La prise reste sur ton iPhone. 10 minutes au maximum.</p>
          </>
        )}
        {message && <p class="message" role="status" data-test="info">{message}</p>}
        {secours && <button class="bouton" onClick={() => void transmettre(secours).catch(() => setMessage('L’export a échoué.'))}>Exporter la prise</button>}
      </section>
    </>
  );
}

/** Lecture d'une prise, avec la position affichée sur la courbe. */
export function Lecteur({ prise }: { prise: Prise }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [lecture, setLecture] = useState(false);
  const [position, setPosition] = useState(0);
  const [erreur, setErreur] = useState('');
  const traces = useMemo(() => [{ courbe: prise.analyse.courbe }], [prise.id]);

  useEffect(() => {
    let u: string | null = null;
    let quitte = false;
    void lireAudio(prise.id).then((b) => {
      if (quitte) return;
      if (!b) return setErreur('Le son de cette prise est introuvable.');
      u = URL.createObjectURL(b);
      setUrl(u);
    }, () => setErreur('Le son de cette prise est illisible.'));
    return () => {
      quitte = true;
      audio.current?.pause();
      if (u) URL.revokeObjectURL(u);
    };
  }, [prise.id]);

  useEffect(() => {
    if (!lecture) return;
    const m = setInterval(() => setPosition(audio.current?.currentTime ?? 0), 100);
    return () => clearInterval(m);
  }, [lecture]);

  const basculer = () => {
    const a = audio.current!;
    if (a.paused) a.play().catch(() => setErreur('La lecture a échoué.'));
    else a.pause();
  };
  const aller = (s: number) => {
    if (audio.current) audio.current.currentTime = s;
    setPosition(s);
  };

  return (
    <div class="pile" data-test="lecteur">
      <Courbe traces={traces} dureeS={prise.dureeS} positionS={position} surPosition={aller} />
      {url && (
        <audio ref={audio} src={url} preload="auto" onPlay={() => setLecture(true)} onPause={() => setLecture(false)}
          onEnded={() => aller(0)} onError={() => setErreur('Ton appareil ne sait pas lire ce son.')} />
      )}
      <div class="rangee ligne">
        <button class="bouton principal" disabled={!url} onClick={basculer}>{lecture ? 'Pause' : 'Écouter'}</button>
        <span class="discret" data-test="position">{minutes(position)} / {minutes(prise.dureeS)}</span>
      </div>
      {erreur && <p class="message erreur" role="alert">{erreur}</p>}
    </div>
  );
}

export function ListePrises({ prises, selection, surSelection }: { prises: Prise[]; selection?: string[]; surSelection?: (id: string) => void }) {
  return (
    <div class="pile" data-test="prises">
      {prises.map((p) => {
        const contenu = (
          <span class="texte">
            <h3>{p.titre}</h3>
            <span class="discret">{minutes(p.dureeS)} · {p.source === 'import' ? 'importée' : 'enregistrée'} · {formatDate.format(new Date(p.date))}</span>
          </span>
        );
        return selection ? (
          <button class="carte lien choix" key={p.id} aria-pressed={selection.includes(p.id)} onClick={() => surSelection!(p.id)}>
            {contenu}<span aria-hidden="true">{selection.includes(p.id) ? '✓' : ''}</span>
          </button>
        ) : (
          <a class="carte lien" key={p.id} href={`#/espace/enregistrements/${p.id}`}>{contenu}<span class="chevron"><Icone.chevron /></span></a>
        );
      })}
    </div>
  );
}

const cents = (x: number | null) => (x === null ? 'pas assez de notes' : `${Math.round(x)} cents`);

/** Mesures d'une prise, sous forme de lignes réutilisées par la fiche et la comparaison. */
export function mesures(a: AnalysePrise): [string, string][] {
  return [
    ['Étendue chantée', a.grave === null ? 'aucune note nette' : `${nomNote(a.grave)} → ${nomNote(a.aigu!)}`],
    ['Notes tenues', String(a.notesTenues)],
    ['Écart à la gamme', cents(a.ecartGammeCents)],
    ['Variation en tenue', cents(a.stabiliteCents)],
    ['Temps chanté', `${Math.round(a.partVoisee * 100)} %`],
  ];
}
