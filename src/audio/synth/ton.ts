/** Joue un son simple (onde triangulaire) avec attaque et extinction douces. Renvoie une promesse résolue à la fin. */
export function jouerTon(ctx: AudioContext, hz: number, dureeS: number, volume = 0.5): Promise<void> {
  return new Promise((fini) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = hz;
    const t0 = ctx.currentTime + 0.02;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.05);
    gain.gain.setValueAtTime(volume, t0 + dureeS - 0.08);
    gain.gain.linearRampToValueAtTime(0, t0 + dureeS);
    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => {
      gain.disconnect();
      fini();
    };
    osc.start(t0);
    osc.stop(t0 + dureeS + 0.02);
  });
}
