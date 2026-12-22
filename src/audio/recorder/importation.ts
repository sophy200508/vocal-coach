import { MoteurYin } from '../pitch/moteur';
import type { Trame } from '../pitch/types';

export const DUREE_MAX_IMPORT_S = 600;
const TAILLE_MAX = 60 * 1024 * 1024;
/** Le moteur travaille de toute façon à cette cadence : décoder plus fin coûterait de la mémoire pour rien. */
const FREQUENCE = 24000;

function lireDuree(f: Blob): Promise<number> {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(f);
    const a = document.createElement('audio');
    const fin = (action: () => void) => {
      clearTimeout(delai);
      URL.revokeObjectURL(url);
      action();
    };
    const delai = setTimeout(() => fin(() => ko(new Error('format'))), 10000);
    a.preload = 'metadata';
    a.onloadedmetadata = () => fin(() => ok(a.duration));
    a.onerror = () => fin(() => ko(new Error('format')));
    a.src = url;
    a.load();
  });
}

/** Décode et analyse un fichier audio. Lève une erreur lisible si le fichier n'est pas utilisable. */
export async function analyserFichier(f: Blob, progres: (p: number) => void): Promise<{ trames: Trame[]; dureeS: number }> {
  if (f.size > TAILLE_MAX) throw new Error('Fichier trop lourd : 60 Mo au maximum.');
  const refus = 'Ce format audio n’est pas pris en charge par ton appareil. Essaie un fichier m4a, mp3 ou wav.';
  const annoncee = await lireDuree(f).catch(() => {
    throw new Error(refus);
  });
  if (Number.isFinite(annoncee) && annoncee > DUREE_MAX_IMPORT_S) throw new Error('Fichier trop long : 10 minutes au maximum.');
  let audio: AudioBuffer;
  try {
    audio = await new OfflineAudioContext(1, 1, FREQUENCE).decodeAudioData(await f.arrayBuffer());
  } catch {
    throw new Error(refus);
  }
  const canaux = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
  const moteur = new MoteurYin(audio.sampleRate);
  const trames: Trame[] = [];
  const bloc = Math.round(audio.sampleRate / 2);
  for (let i = 0; i < audio.length; i += bloc) {
    const n = Math.min(bloc, audio.length - i);
    const mono = new Float32Array(n);
    for (const c of canaux) for (let j = 0; j < n; j++) mono[j] = mono[j]! + c[i + j]! / canaux.length;
    trames.push(...moteur.pousser(mono));
    progres((i + n) / audio.length);
    await new Promise((r) => setTimeout(r, 0)); // laisse l'interface respirer
  }
  return { trames, dureeS: audio.duration };
}
