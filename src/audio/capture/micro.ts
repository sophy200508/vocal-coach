import type { Trame } from '../pitch/types';
import urlProcesseur from './processeur.ts?worker&url';

export type EtatCapture = 'arret' | 'demarrage' | 'actif' | 'interrompu';
export type CodeErreurMicro = 'non-supporte' | 'refuse' | 'absent' | 'occupe' | 'inconnu';

export class ErreurMicro extends Error {
  constructor(readonly code: CodeErreurMicro, detail?: string) {
    super(detail ?? code);
  }
}

/** Ce que l'appareil applique réellement (peut différer de ce qui est demandé). */
export interface InfosCapture {
  sampleRate: number;
  micro: string;
  annulationEcho: boolean | null;
  reductionBruit: boolean | null;
  gainAuto: boolean | null;
}

interface Rappels {
  trames: (t: Trame[]) => void;
  etat: (e: EtatCapture, raison?: string) => void;
}

function traduireErreur(e: unknown): ErreurMicro {
  const nom = (e as DOMException)?.name;
  if (nom === 'NotAllowedError' || nom === 'SecurityError') return new ErreurMicro('refuse');
  if (nom === 'NotFoundError' || nom === 'OverconstrainedError') return new ErreurMicro('absent');
  if (nom === 'NotReadableError' || nom === 'AbortError') return new ErreurMicro('occupe');
  return new ErreurMicro('inconnu', (e as Error)?.message);
}

const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);

/** Capture du micro et analyse en direct. Une instance par écran ; `arreter()` libère tout. */
export class CaptureMicro {
  private ctx: AudioContext | null = null;
  private flux: MediaStream | null = null;
  private noeud: AudioWorkletNode | null = null;
  private verrou: WakeLockSentinel | null = null;
  private etat: EtatCapture = 'arret';

  constructor(private readonly rappels: Rappels) {}

  /** Contexte audio en cours (pour jouer un son de vérification). */
  get contexte(): AudioContext | null {
    return this.ctx;
  }

  /** Micro réellement exploitable : audio actif, piste vivante et non muette. */
  get pret(): boolean {
    const piste = this.flux?.getAudioTracks()[0];
    return this.ctx?.state === 'running' && piste?.readyState === 'live' && !piste.muted;
  }

  /** Flux du micro en cours, pour l'enregistrer pendant l'analyse. */
  get fluxMicro(): MediaStream | null {
    return this.flux;
  }

  private changer(e: EtatCapture, raison?: string): void {
    if (this.etat === e) return;
    this.etat = e;
    this.rappels.etat(e, raison);
  }

  /** À appeler depuis un geste de l'utilisatrice (obligatoire sur iOS). */
  async demarrer(): Promise<InfosCapture> {
    await this.arreter();
    const Contexte = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !Contexte || typeof AudioWorkletNode === 'undefined') {
      throw new ErreurMicro('non-supporte');
    }
    this.changer('demarrage');
    try {
      // Traitements désactivés : ils déforment la hauteur et effacent les sons de souffle.
      this.flux = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
        video: false,
      });
      const ctx = new Contexte({ latencyHint: 'interactive' });
      this.ctx = ctx;
      await ctx.audioWorklet.addModule(urlProcesseur);
      if (ctx.state !== 'running') await ctx.resume();

      const source = ctx.createMediaStreamSource(this.flux);
      const noeud = new AudioWorkletNode(ctx, 'vocal-coach-hauteur', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
      noeud.port.onmessage = (ev: MessageEvent<Trame[]>) => this.rappels.trames(ev.data);
      // Safari ne fait tourner un nœud que s'il mène à la sortie : on le relie via un gain nul (silence).
      const muet = ctx.createGain();
      muet.gain.value = 0;
      source.connect(noeud).connect(muet).connect(ctx.destination);
      this.noeud = noeud;

      const piste = this.flux.getAudioTracks()[0]!;
      // `this.ctx === ctx` : on ignore les événements tardifs d'une capture déjà remplacée.
      piste.addEventListener('ended', () => {
        if (this.ctx === ctx) this.changer('interrompu', 'Le micro a été coupé.');
      });
      piste.addEventListener('mute', () => {
        if (this.ctx === ctx) this.changer('interrompu', 'Le micro est momentanément indisponible.');
      });
      piste.addEventListener('unmute', () => {
        if (this.ctx === ctx && ctx.state === 'running') this.changer('actif');
      });
      ctx.addEventListener('statechange', () => {
        if (this.ctx !== ctx) return;
        if (ctx.state === 'running') {
          if (piste.readyState === 'live' && !piste.muted) this.changer('actif');
        } else if (ctx.state !== 'closed') {
          this.changer('interrompu', 'L’audio a été interrompu (appel, autre application ou écran verrouillé).');
        }
      });
      document.addEventListener('visibilitychange', this.surVisibilite);
      void this.garderEcranAllume();

      this.changer('actif');
      const r = piste.getSettings();
      return {
        sampleRate: ctx.sampleRate,
        micro: piste.label || 'Micro',
        annulationEcho: bool(r.echoCancellation),
        reductionBruit: bool(r.noiseSuppression),
        gainAuto: bool(r.autoGainControl),
      };
    } catch (e) {
      await this.arreter();
      throw e instanceof ErreurMicro ? e : traduireErreur(e);
    }
  }

  private readonly surVisibilite = (): void => {
    if (document.visibilityState === 'visible') {
      void this.garderEcranAllume();
      if (this.ctx && this.ctx.state !== 'running' && this.etat === 'actif') {
        this.changer('interrompu', 'L’analyse s’est arrêtée pendant que l’application était en arrière-plan.');
      }
    }
  };

  private async garderEcranAllume(): Promise<void> {
    try {
      if (this.ctx && 'wakeLock' in navigator && (!this.verrou || this.verrou.released)) {
        this.verrou = await navigator.wakeLock.request('screen');
      }
    } catch {
      // Non bloquant : l'écran pourra simplement se mettre en veille.
    }
  }

  /** Reprise après interruption, à appeler depuis un geste. Redémarre tout si le micro est perdu. */
  async reprendre(): Promise<InfosCapture | null> {
    const piste = this.flux?.getAudioTracks()[0];
    // Piste perdue ou restée muette (iOS après un verrouillage) : seule une nouvelle capture la rétablit.
    if (!this.ctx || !piste || piste.readyState !== 'live' || piste.muted) return this.demarrer();
    try {
      await this.ctx.resume();
    } catch {
      return this.demarrer();
    }
    if (this.ctx.state !== 'running' || piste.muted) return this.demarrer();
    this.changer('actif');
    return null;
  }

  async arreter(): Promise<void> {
    document.removeEventListener('visibilitychange', this.surVisibilite);
    if (this.noeud) this.noeud.port.onmessage = null;
    this.noeud?.disconnect();
    this.noeud = null;
    this.flux?.getTracks().forEach((p) => p.stop());
    this.flux = null;
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== 'closed') await ctx.close().catch(() => undefined);
    await this.verrou?.release().catch(() => undefined);
    this.verrou = null;
    this.changer('arret');
  }
}
