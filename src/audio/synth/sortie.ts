/** Sortie audio sans micro (écoute seule). */
type SessionAudio = { type: string };
const session = (): SessionAudio | undefined => (navigator as { audioSession?: SessionAudio }).audioSession;

export class SortieAudio {
  private ctx: AudioContext | null = null;

  /**
   * À appeler depuis un geste. Renvoie null si le son ne peut pas démarrer.
   * Sur iOS, « playback » permet d'entendre le son même en mode silencieux.
   */
  async ouvrir(): Promise<AudioContext | null> {
    const Contexte = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Contexte) return null;
    const s = session();
    if (s) s.type = 'playback';
    if (!this.ctx || this.ctx.state === 'closed') this.ctx = new Contexte();
    const ctx = this.ctx;
    if (ctx.state !== 'running') {
      // Safari peut laisser resume() sans réponse après une interruption.
      await Promise.race([ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 1000))]);
    }
    if (this.ctx !== ctx) return null; // écran quitté entre-temps
    if (ctx.state === 'running') return ctx;
    this.ctx = null; // contexte bloqué : le prochain essai en crée un neuf
    void ctx.close().catch(() => undefined);
    return null;
  }

  /** Rend la main au micro : le mode « playback » interdit la capture sur iOS. */
  fermer(): void {
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
    const s = session();
    if (s) s.type = 'auto';
  }
}
