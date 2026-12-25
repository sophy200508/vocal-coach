import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { adapter, dureePartition, etendueChant, extraireLigne, texteLigne, type Partition } from '../../audio/partition';
import { analyserPrise } from '../../audio/pitch/analyse';
import { ecartCents, hzVersMidi, midiVersHz, nomNote } from '../../audio/pitch/notes';
import { LissageMedian } from '../../audio/pitch/stats';
import type { Trame } from '../../audio/pitch/types';
import { Enregistreur } from '../../audio/recorder/enregistreur';
import { Orchestre } from '../../audio/synth/orchestre';
import { SortieAudio } from '../../audio/synth/sortie';
import { jouerModele } from '../../audio/synth/ton';
import { ACQUIS, commenterChant, etoiles, evaluerChant, meilleursScores, niveauChant, points, tonaliteChant, type Passage, type ResultatChant } from '../../coach/chant';
import { REPERTOIRE } from '../../coach/repertoire';
import { parler, taire } from '../../coach/voix';
import { ajouterPrise, ajouterSeance, ecrireReglages, lireReglages, listerChansons, listerSeances } from '../../data/db';
import type { Etendue, Prise, Reglages, Seance } from '../../data/models';
import { CarteErreurMicro, CartePause, formatDate, nouvelId, pause } from '../commun';
import { Defilement, type Vue } from '../Defilement';
import { Icone } from '../icones';
import { useMicro } from '../useMicro';

interface Titre {
  id: string;
  titre: string;
  origine: string;
  /** 0 = chanson ajoutée par l'utilisatrice. */
  niveau: number;
  partition: Partition;
}

const NIVEAUX = ['Mes chansons', 'Facile', 'Moyen', 'Plus difficile'];
const DECOMPTE_S = 3;
const TON_CONTROLE_HZ = 440;
/** Choix gardés d'une chanson à l'autre, le temps de la session. */
const choix = { ecouteurs: false, guide: 0.4, vitesse: 1 };

const demiTons = (n: number) => `${Math.abs(n)} demi-ton${Math.abs(n) > 1 ? 's' : ''}`;
const dessinEtoiles = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

type Listes = NonNullable<Reglages['listes']>;

/** Texte sans accents ni majuscules, pour la recherche. */
const simple = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function Chanter({ id }: { id: string | null }) {
  const [donnees, setDonnees] = useState<{ titres: Titre[]; zone?: Etendue; seances: Seance[]; listes: Listes } | null>(null);
  const [recherche, setRecherche] = useState('');
  const [liste, setListe] = useState('');
  useEffect(() => void Promise.all([listerChansons(), lireReglages(), listerSeances()]).then(([c, r, s]) => setDonnees({
    titres: [...REPERTOIRE, ...c.flatMap((x) => (x.partition ? [{ id: x.id, titre: x.titre, origine: 'Ajoutée par toi', niveau: 0, partition: x.partition }] : []))],
    zone: r.etendue, seances: s, listes: r.listes ?? [],
  })), [id]);
  if (!donnees) return <p>Lecture des données…</p>;
  const { titres, zone, seances, listes } = donnees;
  const scores = meilleursScores(seances);
  const { ouvert, suivant } = niveauChant(seances, REPERTOIRE);
  const enregistrerListes = async (l: Listes) => {
    await ecrireReglages({ ...(await lireReglages()), listes: l });
    setDonnees({ ...donnees, listes: l });
  };

  if (id) {
    const t = titres.find((x) => x.id === id);
    if (!t) return <div class="carte"><h2>Chanson introuvable</h2><a class="bouton" href="#/espace/chanter">Voir les chansons</a></div>;
    if (t.niveau > ouvert) {
      return (
        <>
          <a class="retour" href="#/espace/chanter"><Icone.retour /> Chansons</a>
          <section><h1>{t.titre}</h1><p class="intro">Cette chanson s’ouvre au niveau « {NIVEAUX[t.niveau]} ».</p></section>
          <Etape p={suivant!} />
        </>
      );
    }
    return <Morceau key={id} t={t} zone={zone} seances={seances} pied={<MesListes id={id} listes={listes} surChange={enregistrerListes} />} />;
  }

  const choisie = listes.find((l) => l.nom === liste);
  const visibles = titres.filter((t) => simple(t.titre).includes(simple(recherche.trim())) && (!choisie || choisie.chansons.includes(t.id)));
  const ouvertes = titres.filter((t) => t.niveau <= ouvert && zone && tonaliteChant(t.partition, zone).tient);
  const conseillee = ouvertes.find((t) => (scores.get(t.id) ?? 0) < ACQUIS) ?? [...ouvertes].sort((a, b) => scores.get(a.id)! - scores.get(b.id)!)[0];
  return (
    <>
      <a class="retour" href="#/studio"><Icone.retour /> Studio</a>
      <section><h1>Chanter une chanson</h1><p class="intro">Les notes et les paroles défilent, dans la tonalité qui convient à ta voix.</p></section>
      {!zone && <SansZone />}
      <section class="carte" data-test="xp">
        <span class="sur-titre">Niveau {NIVEAUX[ouvert]}</span>
        <h2>{points(seances)} XP</h2>
        <p class="discret">Gagnés en chantant juste et en rythme, et avec tes échauffements.</p>
        {conseillee && <a class="bouton principal" href={`#/espace/chanter/${conseillee.id}`}>Pour toi : {conseillee.titre}</a>}
      </section>
      <section class="carte" data-test="recherche">
        <label>Chercher un titre<input type="text" name="recherche" value={recherche} onInput={(e) => setRecherche(e.currentTarget.value)} /></label>
        {listes.length > 0 && (
          <label>Liste
            <select name="liste" value={liste} onChange={(e) => setListe(e.currentTarget.value)}>
              <option value="">Toutes les chansons</option>
              {listes.map((l) => <option key={l.nom} value={l.nom}>{l.nom} ({l.chansons.length})</option>)}
            </select>
          </label>
        )}
        {choisie && <div class="rangee"><button class="bouton" onClick={() => { setListe(''); void enregistrerListes(listes.filter((l) => l !== choisie)); }}>Supprimer cette liste</button></div>}
        {visibles.length === 0 && <p>Aucune chanson trouvée.</p>}
      </section>
      {[0, 1, 2, 3].filter((n) => visibles.some((t) => t.niveau === n)).map((n) => (
        <div class="pile" key={n} data-test={`niveau-${n}`}>
          <h2>{NIVEAUX[n]}{n > ouvert ? ' · à débloquer' : ''}</h2>
          {visibles.filter((t) => t.niveau === n).map((t) => {
            const s = scores.get(t.id);
            return (
              <a class="carte lien" key={t.id} href={`#/espace/chanter/${t.id}`}>
                <span class="texte">
                  <h3>{t.titre}</h3>
                  <span class="discret">{t.origine}</span>
                  {zone && <span class="discret">{tonaliteChant(t.partition, zone).tient ? 'Tient dans ta zone confortable' : 'Plus large que ta zone confortable'}</span>}
                </span>
                {s === undefined ? <span class="chevron"><Icone.chevron /></span> : <span class="badge pret">{s} %</span>}
              </a>
            );
          })}
        </div>
      ))}
      {suivant && <Etape p={suivant} />}
      <section class="carte">
        <h2>Tes chansons préférées</h2>
        <p>Les chansons récentes sont protégées par le droit d’auteur : l’app ne peut pas les fournir. Si tu as leur fichier MIDI ou KAR, ajoute-le à une chanson dans « Mes chansons » pour la chanter ici.</p>
        <div class="rangee"><a class="bouton" href="#/espace/chansons">Mes chansons</a></div>
      </section>
    </>
  );
}

function Etape({ p }: { p: Passage }) {
  return (
    <section class="carte" data-test="passage">
      <h2>Passer au niveau « {NIVEAUX[p.niveau]} »</h2>
      <ul>{p.lecon.map((x) => <li key={x}>{x}</li>)}</ul>
      <h3>Pour l’ouvrir</h3>
      <ul class="criteres">{p.criteres.map((c) => <li key={c.texte} class={c.atteint ? 'ok' : ''}><span aria-hidden="true">{c.atteint ? '✓' : '○'}</span><a href={c.href}>{c.texte}</a><span>{c.atteint ? 'fait' : ''}</span></li>)}</ul>
    </section>
  );
}

function MesListes({ id, listes, surChange }: { id: string; listes: Listes; surChange: (l: Listes) => Promise<void> }) {
  const [nom, setNom] = useState('');
  const [message, setMessage] = useState('');
  const basculer = (l: Listes[number]) => void surChange(listes.map((x) => (x !== l ? x : { ...x, chansons: x.chansons.includes(id) ? x.chansons.filter((c) => c !== id) : [...x.chansons, id] })));
  const creer = (e: Event) => {
    e.preventDefault();
    const n = nom.trim();
    if (!n) return setMessage('Donne un nom à ta liste.');
    if (listes.some((l) => l.nom === n)) return setMessage('Cette liste existe déjà.');
    setMessage('');
    setNom('');
    void surChange([...listes, { nom: n, chansons: [id] }]);
  };
  return (
    <form class="carte" onSubmit={creer} data-test="listes">
      <h2>Mes listes</h2>
      {listes.length > 0 && <div class="rangee">{listes.map((l) => <button type="button" class="bouton" key={l.nom} aria-pressed={l.chansons.includes(id)} onClick={() => basculer(l)}>{l.chansons.includes(id) ? '✓ ' : '+ '}{l.nom}</button>)}</div>}
      <label>Nouvelle liste<input type="text" name="nouvelle-liste" maxLength={40} value={nom} onInput={(e) => setNom(e.currentTarget.value)} /></label>
      {message && <p class="message erreur" role="alert">{message}</p>}
      <div class="rangee"><button class="bouton" type="submit">Créer et y ajouter la chanson</button></div>
    </form>
  );
}

function SansZone() {
  return (
    <section class="carte" data-test="sans-zone">
      <p>Mesure d’abord ta zone confortable : c’est elle qui permet d’adapter chaque chanson à ta voix.</p>
      <a class="bouton principal" href="#/espace/etendue">Mesurer ma zone</a>
    </section>
  );
}

type Phase = 'accueil' | 'ecoute' | 'demarrage' | 'controle' | 'modele' | 'chante' | 'resultat' | 'pause' | 'stop';

function Morceau({ t, zone, seances, pied }: { t: Titre; zone?: Etendue; seances: Seance[]; /** Affiché seulement hors chant. */ pied: ComponentChildren }) {
  /** Résultats de cette chanson, du plus ancien au plus récent. */
  const [essais, setEssais] = useState(() => seances.filter((s) => s.mesures.chanson === t.id && typeof s.mesures.score === 'number'));
  const conseil = useMemo(() => (zone ? tonaliteChant(t.partition, zone) : { demiTons: 0, tient: true }), []);
  const [phase, setPhase] = useState<Phase>('accueil');
  const [ton, setTon] = useState(conseil.demiTons);
  const [reglage, setReglage] = useState({ ...choix });
  const [vue, setVue] = useState<Vue | null>(null);
  /** Ligne travaillée seule, null = chanson entière. */
  const [ligne, setLigne] = useState<number | null>(null);
  const [resultat, setResultat] = useState<ResultatChant | null>(null);
  const [prise, setPrise] = useState<{ audio: Blob; url: string; fiche: Prise; gardee: boolean } | null>(null);
  const [message, setMessage] = useState('');
  const [raison, setRaison] = useState('');
  const jeton = useRef(0);
  const sortie = useRef<SortieAudio | null>(null);
  sortie.current ??= new SortieAudio();
  const vif = useRef({
    orchestre: null as Orchestre | null, rec: null as Enregistreur | null, url: '',
    /** Trames du micro ; `decalage` ramène leur horloge à celle de la partition. */
    trames: [] as Trame[], ecoute: false, horloge: Infinity, t0: 0, fin: 0, vue: null as Vue | null, lissage: new LissageMedian(5), debut: 0,
  });

  const regler = (r: Partial<typeof choix>) => {
    Object.assign(choix, r);
    setReglage({ ...choix });
  };

  const couper = () => {
    jeton.current++;
    taire();
    const v = vif.current;
    v.ecoute = false;
    v.orchestre?.arreter();
    v.orchestre = null;
    void v.rec?.arreter();
    v.rec = null;
    sortie.current?.fermer();
  };
  const oublierPrise = () => {
    if (vif.current.url) URL.revokeObjectURL(vif.current.url);
    vif.current.url = '';
    setPrise(null);
  };

  useEffect(() => {
    const surVisibilite = () => {
      if (document.visibilityState === 'hidden' && sonSeul.current) quitter();
    };
    document.addEventListener('visibilitychange', surVisibilite);
    return () => {
      document.removeEventListener('visibilitychange', surVisibilite);
      couper();
      if (vif.current.url) URL.revokeObjectURL(vif.current.url);
    };
  }, []);
  const sonSeul = useRef(false);
  sonSeul.current = phase === 'ecoute';

  const micro = useMicro(
    (trames) => {
      const v = vif.current;
      const ctx = micro.contexte();
      if (!v.ecoute || !ctx) return;
      for (const x of trames) {
        // L'horloge du moteur part de l'ouverture du micro : la livraison la plus rapide donne le bon écart.
        v.horloge = Math.min(v.horloge, ctx.currentTime - x.t);
        v.trames.push(x);
        const hz = v.lissage.ajouter(x);
        if (hz !== null && v.vue) v.vue.voix.push({ t: x.t + v.horloge - v.t0, midi: hzVersMidi(hz) });
      }
      if (v.vue && ctx.currentTime - v.t0 >= v.fin) void finir();
    },
    (r) => {
      if (phase !== 'demarrage' && phase !== 'controle' && phase !== 'modele' && phase !== 'chante') return;
      couper();
      setRaison(r);
      setPhase('pause');
    },
  );

  const partition = (l: number | null) => adapter(l === null ? t.partition : extraireLigne(t.partition, l), ton, reglage.vitesse);
  const attendre = async (ctx: AudioContext, jusque: number, id: number) => {
    while (id === jeton.current && ctx.currentTime < jusque && ctx.state === 'running') await pause(50);
    return id === jeton.current;
  };

  const ecouter = async () => {
    couper();
    setMessage('');
    const id = jeton.current;
    const ctx = await sortie.current!.ouvrir();
    if (id !== jeton.current) return;
    if (!ctx) return setMessage('Le son n’a pas pu être joué. Réessaie.');
    const p = partition(null);
    const t0 = ctx.currentTime + 0.3;
    vif.current.orchestre = new Orchestre(ctx, p, t0, 1);
    setVue({ p, temps: () => ctx.currentTime - t0, voix: [] });
    setPhase('ecoute');
    if (!(await attendre(ctx, t0 + dureePartition(p) + 0.5, id))) return;
    if (ctx.state !== 'running') setMessage('Le son a été interrompu.');
    quitter();
  };

  const chanter = async (l: number | null) => {
    couper();
    oublierPrise();
    setMessage('');
    setLigne(l);
    setPhase('demarrage');
    const id = jeton.current;
    const { ecouteurs, guide } = reglage;
    const v = vif.current;
    if (!(await micro.pret())) return setPhase('accueil');
    if (id !== jeton.current) return;
    const ctx = micro.contexte()!;
    v.trames = [];
    v.vue = null;
    v.horloge = Infinity;

    if (ecouteurs) {
      // Musique pendant le chant : seulement si le micro ne l'entend pas, sinon on noterait la musique.
      setPhase('controle');
      v.ecoute = true;
      await Promise.race([jouerModele(ctx, TON_CONTROLE_HZ, 1), pause(2000)]);
      await pause(200);
      if (id !== jeton.current) return;
      v.ecoute = false;
      const captees = v.trames.filter((x) => x.voiced && x.f0 !== null && Math.abs(ecartCents(x.f0, TON_CONTROLE_HZ)) < 50).length;
      if (v.trames.length === 0 || captees >= 5) {
        couper();
        micro.arreter();
        setMessage(captees ? 'Le micro entend la musique : tes écouteurs ne sont pas branchés, ou le son est trop fort. Baisse le volume, ou chante sans écouteurs.' : 'Le micro n’a rien transmis. Réessaie.');
        return setPhase('accueil');
      }
    }
    const p = partition(l);
    if (l !== null) {
      // Une phrase s'écoute toujours avant de se chanter.
      const m0 = ctx.currentTime + 0.2;
      v.orchestre = new Orchestre(ctx, p, m0, 1);
      setVue({ p, temps: () => ctx.currentTime - m0, voix: [] });
      setPhase('modele');
      if (!(await attendre(ctx, m0 + dureePartition(p) + 0.3, id))) return;
      v.orchestre.arreter();
    } else {
      setPhase('modele');
      setVue(null);
      await Promise.race([jouerModele(ctx, midiVersHz(p.notes[0]!.midi), 1.2), pause(2500)]);
    }
    if (id !== jeton.current) return;
    v.t0 = ctx.currentTime + DECOMPTE_S;
    v.fin = dureePartition(p) + 0.7;
    v.orchestre = ecouteurs ? new Orchestre(ctx, p, v.t0, guide) : null;
    if (l === null) {
      try {
        v.rec = new Enregistreur(micro.flux()!);
        v.rec.demarrer();
      } catch {
        v.rec = null; // sans enregistrement, le résultat reste possible
      }
    }
    v.lissage.vider();
    v.trames = [];
    v.debut = Date.now();
    v.vue = { p, temps: () => ctx.currentTime - v.t0, voix: [] };
    setVue(v.vue);
    setPhase('chante');
    // La fin de la note de départ ne doit pas être prise pour la voix.
    await pause(400);
    if (id === jeton.current) v.ecoute = true;
  };

  const finir = async () => {
    const v = vif.current;
    const p = v.vue!.p;
    const trames = v.trames.map((x) => ({ ...x, t: x.t + v.horloge - v.t0 }));
    const rec = v.rec;
    v.rec = null;
    couper();
    const id = jeton.current;
    const r = evaluerChant(trames, p);
    setResultat(r);
    setPhase('resultat');
    if (r.score !== null) {
      const s: Seance = {
        id: nouvelId(), date: new Date().toISOString(), espace: 'chanter', exercice: ligne === null ? t.titre : `${t.titre}, phrase ${ligne + 1}`, dureeS: Math.round((Date.now() - v.debut) / 1000),
        mesures: { chanson: t.id, entiere: ligne === null ? 1 : 0, ligne, score: r.score, rythme: r.rythme, notesTotal: r.notes.length, notesEntendues: r.entendues, demiTons: ton, vitesse: reglage.vitesse, musique: reglage.ecouteurs ? 1 : 0 },
      };
      setEssais([...essais, s]);
      ajouterSeance(s).catch(() => setMessage('Ce résultat n’a pas pu être enregistré sur l’appareil.'));
    }
    const audio = await rec?.arreter();
    micro.arreter();
    if (id !== jeton.current) return;
    if (audio) {
      const url = URL.createObjectURL(audio);
      v.url = url;
      const perso = t.niveau === 0;
      setPrise({ audio, url, gardee: false, fiche: { id: nouvelId(), date: new Date().toISOString(), titre: `${t.titre} · ${formatDate.format(new Date())}`, source: 'micro', dureeS: trames.length ? trames.at(-1)!.t - trames[0]!.t : 0, chansonId: perso ? t.id : null, analyse: analyserPrise(trames) } });
    }
    parler(`${r.score === null ? '' : `${r.score} pour cent de notes justes. `}${commenterChant(r)}`);
  };

  const quitter = () => {
    couper();
    micro.arreter();
    oublierPrise();
    setVue(null);
    setPhase('accueil');
  };
  const garder = () => {
    ajouterPrise(prise!.fiche, prise!.audio).then(() => setPrise({ ...prise!, gardee: true }), () => setMessage('Pas assez de place sur l’appareil pour garder cette prise.'));
  };
  const gene = () => {
    quitter();
    ajouterSeance({ id: nouvelId(), date: new Date().toISOString(), espace: 'chanter', exercice: t.titre, dureeS: 0, mesures: { chanson: t.id, entiere: 0, ressenti: 'gene' } }).catch(() => undefined);
    setPhase('stop');
  };

  const e = etendueChant(t.partition);
  const depasse = zone ? e.aigu + ton - Math.floor(zone.aiguConf) : 0;
  const nomLigne = (l: number) => texteLigne(t.partition, l) || `Phrase ${l + 1}`;
  const phrasesAcquises = new Set(essais.filter((s) => typeof s.mesures.ligne === 'number' && Number(s.mesures.score) >= ACQUIS).map((s) => s.mesures.ligne)).size;
  const entiers = essais.filter((s) => s.mesures.entiere === 1).map((s) => Number(s.mesures.score));
  const phrases = (lignes?: ResultatChant['lignes']) => (
    <section class="carte" data-test="phrases">
      <h2>{lignes ? 'Phrase par phrase' : 'Travailler une phrase'}</h2>
      <p class="discret">Touche une phrase pour l’écouter, puis la chanter seule.</p>
      {t.partition.lignes.map((_, l) => (
        <button class="bouton large phrase" key={l} onClick={() => void chanter(l)}>
          <span>{nomLigne(l)}</span>{lignes && <span class="badge">{lignes[l]!.justes}/{lignes[l]!.total}</span>}
        </button>
      ))}
    </section>
  );

  return (
    <>
      <a class="retour" href="#/espace/chanter"><Icone.retour /> Chansons</a>
      <section><h1>{t.titre}</h1>{phase === 'accueil' && <p class="intro">{t.origine}</p>}</section>
      <CarteErreurMicro erreur={micro.erreur} />
      {message && <p class="message erreur" role="alert" data-test="message">{message}</p>}

      {phase === 'accueil' && (zone ? (
        <>
          <section class="carte" data-test="tonalite">
            <h2>Ta tonalité</h2>
            <p>De {nomNote(e.grave + ton)} à {nomNote(e.aigu + ton)}. {ton === 0 ? 'Tonalité d’origine.' : `${demiTons(ton)} plus ${ton < 0 ? 'bas' : 'haut'} que l’original.`}</p>
            <p>{depasse > 0 ? `Attention : ${demiTons(depasse)} au-dessus de ta zone confortable. Ne force pas, arrête au moindre inconfort.` : conseil.tient ? 'La chanson peut tenir dans ta zone confortable.' : 'La chanson est plus large que ta zone : les aigus sont dans ta zone, mais certaines notes graves en sortent. Laisse-les passer sans appuyer.'}</p>
            <div class="rangee">
              <button class="bouton" disabled={ton <= conseil.demiTons - 6} onClick={() => setTon(ton - 1)}>Plus bas</button>
              <button class="bouton" disabled={ton >= conseil.demiTons + 6} onClick={() => setTon(ton + 1)}>Plus haut</button>
              {ton !== conseil.demiTons && <button class="bouton" onClick={() => setTon(conseil.demiTons)}>Tonalité conseillée</button>}
            </div>
          </section>
          <section class="carte" data-test="reglages">
            <label>Vitesse
              <select name="vitesse" value={reglage.vitesse} onChange={(x) => regler({ vitesse: Number(x.currentTarget.value) })}>
                <option value={1}>Normale</option><option value={0.8}>Lente (80 %)</option><option value={0.6}>Très lente (60 %)</option>
              </select>
            </label>
            <label>Musique pendant que tu chantes
              <select name="ecouteurs" value={reglage.ecouteurs ? 1 : 0} onChange={(x) => regler({ ecouteurs: x.currentTarget.value === '1' })}>
                <option value={0}>Non, je n’ai pas d’écouteurs</option><option value={1}>Oui, dans mes écouteurs</option>
              </select>
            </label>
            {reglage.ecouteurs ? (
              <label>Mélodie guide
                <select name="guide" value={reglage.guide} onChange={(x) => regler({ guide: Number(x.currentTarget.value) })}>
                  <option value={1}>Forte</option><option value={0.4}>Douce</option><option value={0}>Coupée</option>
                </select>
              </label>
            ) : <p class="discret">Sans écouteurs, le micro noterait la musique au lieu de ta voix. Tu chantes donc a cappella, en suivant le défilement.</p>}
            <div class="rangee">
              <button class="bouton principal" onClick={() => void chanter(null)}>Chanter</button>
              <button class="bouton" onClick={() => void ecouter()}>Écouter d’abord</button>
            </div>
          </section>
          <section class="carte" data-test="etapes">
            <h2>Apprendre pas à pas</h2>
            <ol>
              <li>Lis les paroles à voix haute, plus bas sur cet écran.</li>
              <li>Touche « Écouter d’abord » et suis la mélodie en silence.</li>
              <li>Chante chaque phrase seule : {phrasesAcquises} sur {t.partition.lignes.length} à {ACQUIS} % ou plus.</li>
              <li>Chante la chanson entière{entiers.length ? ` : meilleur résultat ${Math.max(...entiers)} %.` : '.'}</li>
            </ol>
            {entiers.length > 1 && <p>Tes derniers essais : {entiers.slice(-5).map((x) => `${x} %`).join(' → ')}</p>}
          </section>
          {phrases()}
          {pied}
        </>
      ) : <SansZone />)}

      {(phase === 'demarrage' || phase === 'controle') && <section class="carte"><p role="status">{phase === 'demarrage' ? 'Démarrage du micro…' : 'Je vérifie tes écouteurs. Reste silencieuse un instant…'}</p></section>}
      {phase === 'pause' && <CartePause raison={raison} reprendre={() => void chanter(ligne)} arreter={quitter} />}

      {(phase === 'ecoute' || phase === 'modele' || phase === 'chante') && (
        <section class="carte" data-test="scene">
          <span class="sur-titre">{phase === 'chante' ? 'À toi' : phase === 'ecoute' ? 'Écoute' : vue ? 'Écoute, ne chante pas encore' : 'Ta première note…'}</span>
          {vue && <Defilement vue={vue} />}
          <div class="rangee"><button class="bouton" onClick={quitter}>Arrêter</button></div>
        </section>
      )}

      {phase === 'resultat' && resultat && (
        <>
          <section class="carte" data-test="resultat" role="status">
            <span class="sur-titre">{ligne === null ? 'Chanson entière' : nomLigne(ligne)}</span>
            {resultat.score === null ? <h2>Pas assez de voix captée</h2> : (
              <>
                <span class="chiffre">{resultat.score} %</span>
                <p><span class="etoiles" role="img" aria-label={`${etoiles(resultat.score)} étoiles sur 3`}>{dessinEtoiles(etoiles(resultat.score))}</span> {resultat.justes} notes justes sur {resultat.notes.length}, à un quart de ton près.</p>
                <p>{resultat.rythme === null ? 'Rythme : pas assez de changements de note pour le mesurer.' : `Rythme : ${resultat.rythme} % des départs à l’heure.`}</p>
              </>
            )}
            <p>{commenterChant(resultat)}</p>
            <div class="rangee">
              <button class="bouton principal" onClick={() => void chanter(ligne)}>Rechanter</button>
              {ligne !== null && <button class="bouton" onClick={() => void chanter(null)}>Chanson entière</button>}
              <button class="bouton" onClick={quitter}>Réglages</button>
              <button class="bouton" onClick={gene}>Ça me gêne</button>
            </div>
            <p class="discret">Étoiles : 50, 70 et 90 % de notes justes. C’est la hauteur des notes qui est mesurée, pas ton interprétation.</p>
          </section>
          {prise && (
            <section class="carte" data-test="prise">
              <h2>Te réécouter</h2>
              <audio controls src={prise.url} />
              <p class="discret">Ta voix seule, sans la musique.</p>
              {prise.gardee ? <p class="message" role="status">Prise gardée dans « Mes enregistrements ».</p> : <div class="rangee"><button class="bouton" onClick={garder}>Garder cette prise</button></div>}
            </section>
          )}
          {phrases(ligne === null && resultat.score !== null ? resultat.lignes : undefined)}
        </>
      )}

      {phase === 'stop' && (
        <section class="carte" data-test="stop" role="alert">
          <h2>On arrête pour aujourd’hui</h2>
          <p>Repose ta voix et bois un peu d’eau. Si la gêne dure plusieurs jours ou si ta voix reste enrouée, consulte un médecin ou un phoniatre.</p>
          <div class="rangee"><a class="bouton principal" href="#/coach">D’accord</a></div>
        </section>
      )}
    </>
  );
}
