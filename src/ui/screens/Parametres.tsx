import { useEffect, useRef, useState } from 'preact/hooks';
import { compterSeances, ecrireReglages, lireReglages, toutEffacer } from '../../data/db';
import type { Reglages } from '../../data/models';
import { parler, reglerVoix, voixDisponible } from '../../coach/voix';
import { exporter, importer } from '../../data/sauvegarde';

type Msg = { texte: string; erreur?: boolean } | null;

function Message({ m }: { m: Msg }) {
  return m ? <p class={m.erreur ? 'message erreur' : 'message'} role="status">{m.texte}</p> : null;
}

function Profil() {
  const [reglages, setReglages] = useState<Reglages | null>(null);
  const [prenom, setPrenom] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  const saisi = useRef(false); // ne pas écraser ce qui est tapé avant la fin de la lecture

  useEffect(() => {
    void lireReglages().then((r) => {
      setReglages(r);
      if (!saisi.current) setPrenom(r.prenom);
    });
  }, []);

  const enregistrer = async (e: Event) => {
    e.preventDefault();
    if (!reglages) return;
    try {
      const neufs = { ...(await lireReglages()), prenom: prenom.trim().slice(0, 40) };
      await ecrireReglages(neufs);
      setReglages(neufs);
      setPrenom(neufs.prenom);
      setMsg({ texte: 'Prénom enregistré.' });
    } catch {
      setMsg({ texte: 'Enregistrement impossible sur cet appareil.', erreur: true });
    }
  };

  return (
    <form class="carte" onSubmit={enregistrer}>
      <h2>Profil</h2>
      <label>
        Ton prénom
        <input type="text" name="prenom" autocomplete="given-name" maxLength={40} value={prenom} onInput={(e) => { saisi.current = true; setPrenom(e.currentTarget.value); setMsg(null); }} />
      </label>
      <div class="rangee">
        <button class="bouton principal" type="submit" disabled={!reglages}>Enregistrer</button>
      </div>
      <Message m={msg} />
    </form>
  );
}

function Voix() {
  const [active, setActive] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => void lireReglages().then((r) => setActive(r.voix ?? true)), []);
  const basculer = async () => {
    const oui = !active;
    try {
      await ecrireReglages({ ...(await lireReglages()), voix: oui });
      reglerVoix(oui);
      setActive(oui);
      setMsg({ texte: oui ? 'Voix du coach activée.' : 'Voix du coach coupée. Les consignes restent écrites.' });
    } catch {
      setMsg({ texte: 'Enregistrement impossible sur cet appareil.', erreur: true });
    }
  };
  return (
    <section class="carte" data-test="voix">
      <h2>Voix du coach</h2>
      {!voixDisponible() ? <p>La synthèse vocale n’est pas disponible sur cet appareil.</p> : (
        <>
          <p>Le coach lit ses consignes à voix haute, jamais pendant que le micro t’écoute. État : <strong>{active === null ? '…' : active ? 'activée' : 'coupée'}</strong></p>
          <div class="rangee">
            <button class="bouton" disabled={active === null} onClick={() => void basculer()}>{active ? 'Couper la voix' : 'Activer la voix'}</button>
            <button class="bouton" onClick={() => parler('Bonjour, je suis ton coach vocal. On y va doucement.', true)}>Tester la voix</button>
          </div>
        </>
      )}
      <Message m={msg} />
    </section>
  );
}

function Stockage() {
  const [protege, setProtege] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const dispo = typeof navigator.storage?.persisted === 'function';

  useEffect(() => {
    if (!dispo) return;
    void navigator.storage.persisted().then(setProtege);
    void navigator.storage.estimate?.().then((e) => {
      if (typeof e.usage === 'number') setUsage(`${(e.usage / 1_048_576).toFixed(1)} Mo utilisés`);
    });
  }, []);

  const proteger = async () => {
    const ok = await navigator.storage.persist();
    setProtege(ok);
    setMsg(ok
      ? { texte: 'Protection accordée par le navigateur.' }
      : { texte: 'Le navigateur n’a pas accordé la protection. Installe l’application sur l’écran d’accueil et fais des sauvegardes régulières.', erreur: true });
  };

  return (
    <section class="carte" data-test="stockage">
      <h2>Stockage sur l’appareil</h2>
      <p>Tes données restent sur cet appareil. Rien n’est envoyé sur Internet.</p>
      {!dispo ? (
        <p>Ce navigateur ne permet pas de vérifier la protection du stockage.</p>
      ) : (
        <>
          <p>
            Protection contre l’effacement automatique :{' '}
            <strong>{protege === null ? 'vérification…' : protege ? 'active' : 'non active'}</strong>
            {usage ? ` · ${usage}` : ''}
          </p>
          {protege === false && (
            <div class="rangee">
              <button class="bouton" onClick={proteger}>Demander la protection</button>
            </div>
          )}
        </>
      )}
      <Message m={msg} />
    </section>
  );
}

function Sauvegarde() {
  const [msg, setMsg] = useState<Msg>(null);
  const [enAttente, setEnAttente] = useState<{ nom: string; texte: string } | null>(null);
  const fichier = useRef<HTMLInputElement>(null);

  const sauvegarder = async () => {
    try {
      const donnees = await exporter();
      const nom = `vocal-coach-sauvegarde-${donnees.exporteLe.slice(0, 10)}.json`;
      const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' });
      const f = new File([blob], nom, { type: 'application/json' });
      if (navigator.canShare?.({ files: [f] })) {
        try {
          await navigator.share({ files: [f], title: 'Sauvegarde Vocal Coach' });
          setMsg({ texte: 'Sauvegarde transmise. Choisis « Enregistrer dans Fichiers » pour la conserver.' });
        } catch (e) {
          if ((e as DOMException).name !== 'AbortError') throw e;
          setMsg({ texte: 'Sauvegarde annulée.', erreur: true });
        }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nom;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMsg({ texte: `Fichier ${nom} créé (${donnees.seances.length} séance(s)).` });
    } catch {
      setMsg({ texte: 'La sauvegarde a échoué.', erreur: true });
    }
  };

  const choisir = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    setMsg(null);
    setEnAttente({ nom: f.name, texte: await f.text() });
  };

  const restaurer = async () => {
    if (!enAttente) return;
    try {
      const n = await importer(enAttente.texte);
      setMsg({ texte: `Sauvegarde restaurée : ${n} séance(s).` });
    } catch (e) {
      setMsg({ texte: (e as Error).message, erreur: true });
    }
    setEnAttente(null);
  };

  return (
    <section class="carte" data-test="sauvegarde">
      <h2>Sauvegarde</h2>
      <p>Crée un fichier contenant ton profil, tes séances et tes chansons, à garder dans Fichiers ou iCloud. Les enregistrements audio n’y sont pas : exporte-les un par un depuis Mes enregistrements.</p>
      <div class="rangee">
        <button class="bouton principal" onClick={sauvegarder}>Créer une sauvegarde</button>
        <button class="bouton" onClick={() => fichier.current?.click()}>Restaurer un fichier</button>
        <input ref={fichier} type="file" accept="application/json,.json" hidden onChange={choisir} />
      </div>
      {enAttente && (
        <div class="pile">
          <p>Restaurer « {enAttente.nom} » remplacera le profil, les séances et les chansons de cet appareil. Tes enregistrements audio ne changent pas.</p>
          <div class="rangee">
            <button class="bouton danger" onClick={restaurer}>Remplacer mes données</button>
            <button class="bouton" onClick={() => setEnAttente(null)}>Annuler</button>
          </div>
        </div>
      )}
      <Message m={msg} />
    </section>
  );
}

function Effacement() {
  const [confirme, setConfirme] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const effacer = async () => {
    try {
      await toutEffacer();
      const reste = await compterSeances();
      setMsg(reste === 0 ? { texte: 'Toutes les données ont été effacées.' } : { texte: 'Effacement incomplet.', erreur: true });
    } catch {
      setMsg({ texte: 'L’effacement a échoué.', erreur: true });
    }
    setConfirme(false);
  };

  return (
    <section class="carte" data-test="effacement">
      <h2>Effacer mes données</h2>
      <p>Supprime de cet appareil le profil, les séances, les chansons et tous les enregistrements audio. Cette action est définitive.</p>
      {!confirme ? (
        <div class="rangee">
          <button class="bouton danger" onClick={() => { setConfirme(true); setMsg(null); }}>Tout effacer…</button>
        </div>
      ) : (
        <div class="rangee">
          <button class="bouton danger" onClick={effacer}>Confirmer l’effacement</button>
          <button class="bouton" onClick={() => setConfirme(false)}>Annuler</button>
        </div>
      )}
      <Message m={msg} />
    </section>
  );
}

export function Parametres() {
  return (
    <>
      <section>
        <p class="sur-titre">Paramètres</p>
        <h1>Réglages et données</h1>
      </section>
      <Profil />
      <Voix />
      <Stockage />
      <Sauvegarde />
      <Effacement />
      <p class="discret">Vocal Coach · version {__APP_VERSION__}</p>
    </>
  );
}
