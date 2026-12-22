/** Harmoniques du son modèle : sans elles, une note grave est presque inaudible sur un haut-parleur de téléphone. */
const TIMBRE_MODELE = [0, 1, 0.7, 0.5, 0.3, 0.2, 0.1];

/** Note modèle à reproduire, avec un timbre riche. */
export function jouerModele(ctx: AudioContext, hz: number, dureeS: number): Promise<void> {
  const onde = ctx.createPeriodicWave(new Float32Array(TIMBRE_MODELE.length), Float32Array.from(TIMBRE_MODELE));
  return jouerTon(ctx, hz, dureeS, 0.7, onde);
}

/** Joue un son simple (onde triangulaire par défaut) avec attaque et extinction douces. Renvoie une promesse résolue à la fin. */
export function jouerTon(ctx: AudioContext, hz: number, dureeS: number, volume = 0.5, onde?: PeriodicWave): Promise<void> {
  return new Promise((fini) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (onde) osc.setPeriodicWave(onde);
    else osc.type = 'triangle';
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
