import type { Partition } from '../partition';
import { midiVersHz } from '../pitch/notes';

const AVANCE_S = 1.2;

/** Joue une partition au fil de l'eau, calée sur l'horloge audio. `guide` : volume de la mélodie (0 à 1). */
export class Orchestre {
  private readonly sortie: GainNode;
  private readonly minuteur: ReturnType<typeof setInterval>;
  private readonly file: { t: number; d: number; midi: number; vol: number }[];
  private i = 0;

  constructor(private readonly ctx: AudioContext, p: Partition, private readonly t0: number, guide: number, accomp = 1) {
    // Limiteur : plusieurs notes ensemble ne doivent pas saturer.
    const limiteur = ctx.createDynamicsCompressor();
    this.sortie = ctx.createGain();
    this.sortie.gain.value = 0.8;
    this.sortie.connect(limiteur).connect(ctx.destination);
    this.file = [
      ...(guide > 0 ? p.notes.map((n) => ({ ...n, vol: 0.5 * guide })) : []),
      ...(accomp > 0 ? p.accomp.map((n) => ({ ...n, vol: 0.1 * accomp })) : []),
    ].sort((a, b) => a.t - b.t);
    this.planifier();
    this.minuteur = setInterval(() => this.planifier(), 250);
  }

  private planifier(): void {
    const limite = this.ctx.currentTime + AVANCE_S;
    for (; this.i < this.file.length && this.t0 + this.file[this.i]!.t < limite; this.i++) {
      const n = this.file[this.i]!;
      const debut = this.t0 + n.t;
      if (debut < this.ctx.currentTime - 0.05) continue;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = midiVersHz(n.midi);
      const fin = debut + Math.max(0.08, n.d);
      g.gain.setValueAtTime(0, debut);
      g.gain.linearRampToValueAtTime(n.vol, debut + 0.02);
      g.gain.setValueAtTime(n.vol, fin - 0.05);
      g.gain.linearRampToValueAtTime(0, fin);
      osc.connect(g).connect(this.sortie);
      osc.onended = () => g.disconnect();
      osc.start(debut);
      osc.stop(fin + 0.02);
    }
  }

  arreter(): void {
    clearInterval(this.minuteur);
    this.sortie.disconnect();
  }
}
