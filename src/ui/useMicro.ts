import { useEffect, useRef, useState } from 'preact/hooks';
import { CaptureMicro, ErreurMicro, type CodeErreurMicro } from '../audio/capture/micro';
import type { Trame } from '../audio/pitch/types';

/** Micro partagé par les écrans d'exercice : ouverture, erreurs, interruption, libération en quittant. */
export function useMicro(surTrames: (t: Trame[]) => void, surInterruption: (raison: string) => void) {
  const [erreur, setErreur] = useState<{ code: CodeErreurMicro; detail: string } | null>(null);
  const capture = useRef<CaptureMicro | null>(null);
  const rappels = useRef({ surTrames, surInterruption });
  rappels.current = { surTrames, surInterruption };
  useEffect(() => () => void capture.current?.arreter(), []);

  const essayer = async (action: (c: CaptureMicro) => Promise<unknown>): Promise<boolean> => {
    setErreur(null);
    capture.current ??= new CaptureMicro({
      trames: (t) => rappels.current.surTrames(t),
      etat: (e, raison) => {
        if (e === 'interrompu') rappels.current.surInterruption(raison ?? 'L’audio a été interrompu.');
      },
    });
    try {
      await action(capture.current);
      return true;
    } catch (e) {
      const err = e instanceof ErreurMicro ? e : new ErreurMicro('inconnu', (e as Error)?.message);
      setErreur({ code: err.code, detail: err.code === 'inconnu' ? err.message : '' });
      return false;
    }
  };

  return {
    erreur,
    /** À appeler depuis un geste. Renvoie false si le micro n'a pas pu démarrer. */
    ouvrir: () => essayer(async (c) => (c.pret ? undefined : c.demarrer())),
    /** Micro prêt pour l'étape suivante ? Le relance si la voix du coach ou iOS l'a coupé. */
    pret: async () => capture.current?.pret || essayer((c) => c.reprendre()),
    reprendre: () => essayer((c) => c.reprendre()),
    arreter: () => void capture.current?.arreter(),
    flux: () => capture.current?.fluxMicro ?? null,
    contexte: () => capture.current?.contexte ?? null,
  };
}

/** Garde l'écran allumé pendant un exercice guidé sans micro. */
export function useEcranAllume(actif: boolean): void {
  useEffect(() => {
    if (!actif || !('wakeLock' in navigator)) return;
    let verrou: WakeLockSentinel | null = null;
    let fini = false;
    const demander = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (v) => (fini ? void v.release() : (verrou = v)),
        () => undefined, // non bloquant
      );
    };
    demander();
    document.addEventListener('visibilitychange', demander);
    return () => {
      fini = true;
      document.removeEventListener('visibilitychange', demander);
      void verrou?.release().catch(() => undefined);
    };
  }, [actif]);
}
