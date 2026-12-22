import { useEffect, useRef } from 'preact/hooks';
import { PAS_COURBE_S } from '../audio/pitch/analyse';
import { nomNote } from '../audio/pitch/notes';

export const COULEURS = ['#e9b872', '#6aa9ff', '#6fd49a'];
const MARGE = 36;

export interface Trace {
  courbe: (number | null)[];
  /** Décalage à retirer, en secondes (pour aligner les débuts). */
  debutS?: number;
}

/** Courbe(s) de hauteur d'une ou plusieurs prises. Toucher la courbe déplace la lecture. */
export function Courbe({ traces, dureeS, positionS, surPosition }: { traces: Trace[]; dureeS: number; positionS?: number; surPosition?: (s: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const dpr = window.devicePixelRatio || 1;
    const l = c.clientWidth;
    const h = c.clientHeight;
    c.width = Math.round(l * dpr);
    c.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    let min = Infinity;
    let max = -Infinity;
    for (const t of traces) for (const m of t.courbe) if (m !== null) { min = Math.min(min, m); max = Math.max(max, m); }
    if (min > max) { min = 52; max = 62; }
    let bas = Math.floor(min) - 1;
    let haut = Math.ceil(max) + 1;
    if (haut - bas < 8) { bas -= 2; haut = bas + 8; }
    const y = (m: number) => h - ((m - bas) / (haut - bas)) * h;
    const x = (s: number) => MARGE + (s / Math.max(0.1, dureeS)) * (l - MARGE);

    g.font = '11px -apple-system, system-ui, sans-serif';
    g.textBaseline = 'middle';
    const pas = haut - bas > 24 ? 4 : haut - bas > 12 ? 2 : 1;
    for (let m = bas + 1; m < haut; m += pas) {
      g.strokeStyle = '#2a231f';
      g.beginPath();
      g.moveTo(MARGE, y(m));
      g.lineTo(l, y(m));
      g.stroke();
      g.fillStyle = '#8d8176';
      g.fillText(nomNote(m), 3, y(m));
    }
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    traces.forEach((t, i) => {
      g.strokeStyle = COULEURS[i % COULEURS.length]!;
      g.beginPath();
      let avant: number | null = null;
      t.courbe.forEach((m, k) => {
        const s = k * PAS_COURBE_S - (t.debutS ?? 0);
        if (m !== null && s >= 0) {
          // On ne relie pas deux notes éloignées : ce trait n'a pas été chanté.
          if (avant !== null && Math.abs(m - avant) < 3) g.lineTo(x(s), y(m));
          else { g.moveTo(x(s), y(m)); g.lineTo(x(s) + 0.5, y(m)); }
        }
        avant = m;
      });
      g.stroke();
    });
    if (positionS !== undefined) {
      g.strokeStyle = '#f4ede4';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x(positionS), 0);
      g.lineTo(x(positionS), h);
      g.stroke();
    }
  }, [traces, dureeS, positionS]);

  const toucher = (e: MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    surPosition?.(Math.max(0, Math.min(1, (e.clientX - r.left - MARGE) / (r.width - MARGE))) * dureeS);
  };
  return <canvas ref={ref} class="trace" data-test="courbe" onClick={surPosition && toucher} />;
}
