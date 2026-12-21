// Générateurs de signaux synthétiques pour les tests du moteur.

/** Générateur pseudo-aléatoire déterministe (tests reproductibles). */
export function aleatoire(graine: number): () => number {
  let s = graine >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface OptionsSignal {
  sampleRate: number;
  dureeS: number;
  /** Fréquence en Hz, fixe ou fonction du temps. */
  f: number | ((t: number) => number);
  /** Amplitudes des harmoniques 1, 2, 3… (défaut : sinus pur). */
  harmoniques?: number[];
  amplitude?: number;
  /** Rapport signal/bruit en dB (bruit blanc). Absent = pas de bruit. */
  snrDb?: number;
}

export function signal(o: OptionsSignal): Float32Array {
  const n = Math.round(o.sampleRate * o.dureeS);
  const x = new Float32Array(n);
  const h = o.harmoniques ?? [1];
  const norme = h.reduce((a, b) => a + Math.abs(b), 0);
  const amp = (o.amplitude ?? 0.3) / norme;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const f = typeof o.f === 'number' ? o.f : o.f(i / o.sampleRate);
    phase += (2 * Math.PI * f) / o.sampleRate;
    let v = 0;
    for (let k = 0; k < h.length; k++) v += h[k]! * Math.sin((k + 1) * phase);
    x[i] = amp * v;
  }
  if (o.snrDb !== undefined) {
    let p = 0;
    for (let i = 0; i < n; i++) p += x[i]! * x[i]!;
    const sigma = Math.sqrt(p / n / 10 ** (o.snrDb / 10));
    const r = aleatoire(42);
    // Bruit quasi gaussien (somme de 4 uniformes centrées).
    for (let i = 0; i < n; i++) x[i] = x[i]! + sigma * (r() + r() + r() + r() - 2) * Math.sqrt(3);
  }
  return x;
}

export function bruitBlanc(sampleRate: number, dureeS: number, amplitude = 0.2): Float32Array {
  const r = aleatoire(7);
  return Float32Array.from({ length: Math.round(sampleRate * dureeS) }, () => amplitude * (2 * r() - 1));
}
