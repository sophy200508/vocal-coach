import { useEffect, useRef, useState } from 'preact/hooks';

export type EtatCamera = 'eteinte' | 'demarrage' | 'allumee' | 'interrompue';

const AIDES: Record<string, string> = {
  NotAllowedError: 'L’accès à la caméra est refusé. Ouvre Réglages de l’iPhone → Apps → Safari → Appareil photo et choisis « Autoriser » ou « Demander », puis réessaie.',
  NotFoundError: 'Aucune caméra trouvée sur cet appareil.',
  NotReadableError: 'La caméra est déjà utilisée par une autre application. Ferme-la, puis réessaie.',
};

/**
 * Caméra avant, affichée seulement. Rien n'est enregistré, analysé ni envoyé, et le micro n'est pas demandé.
 * Elle s'éteint dès que l'écran est quitté ou que l'application passe en arrière-plan.
 */
export function useCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const flux = useRef<MediaStream | null>(null);
  const jeton = useRef(0);
  const [etat, setEtat] = useState<EtatCamera>('eteinte');
  const [erreur, setErreur] = useState('');

  const couper = (suite: EtatCamera) => {
    jeton.current++;
    flux.current?.getTracks().forEach((p) => {
      p.onended = null;
      p.stop();
    });
    flux.current = null;
    if (video.current) video.current.srcObject = null;
    setEtat(suite);
  };

  const allumer = async () => {
    couper('demarrage');
    const id = jeton.current;
    setErreur('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Caméra non prise en charge par ce navigateur.');
      const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } });
      // Écran quitté pendant la demande d'autorisation : ne pas laisser la caméra allumée.
      if (id !== jeton.current) return f.getTracks().forEach((p) => p.stop());
      flux.current = f;
      f.getVideoTracks()[0]!.onended = () => couper('interrompue');
      video.current!.srcObject = f;
      await video.current!.play();
      if (id === jeton.current) setEtat('allumee');
    } catch (e) {
      if (id !== jeton.current) return;
      couper('eteinte');
      setErreur(AIDES[(e as Error).name] ?? `La caméra n’a pas pu démarrer. Réessaie. (${(e as Error).message})`);
    }
  };

  useEffect(() => {
    const cachee = () => {
      if (document.hidden && flux.current) couper('interrompue');
    };
    document.addEventListener('visibilitychange', cachee);
    return () => {
      document.removeEventListener('visibilitychange', cachee);
      couper('eteinte');
    };
  }, []);

  return { video, etat, erreur, allumer, eteindre: () => couper('eteinte') };
}
