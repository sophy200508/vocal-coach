import { useState } from 'preact/hooks';
import { nombre, type Indicateur } from '../coach/progres';

const L = 320, H = 96, M = 10;
const jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

/** Évolution d'une mesure. Toucher la courbe affiche la mesure la plus proche ; sinon, la dernière. */
export function MiniCourbe({ i }: { i: Indicateur }) {
  const pts = i.points.slice(-30);
  const [choix, setChoix] = useState<number | null>(null);
  if (pts.length === 0) return null;
  const v = pts.map((p) => p.valeur);
  const min = Math.min(...v), max = Math.max(...v);
  const x = (k: number) => (pts.length === 1 ? L / 2 : M + (k / (pts.length - 1)) * (L - 2 * M));
  const y = (a: number) => (max === min ? H / 2 : H - M - ((a - min) / (max - min)) * (H - 2 * M));
  const k = Math.min(choix ?? pts.length - 1, pts.length - 1);
  const p = pts[k]!;
  const viser = (e: PointerEvent) => {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    const pos = ((e.clientX - r.left) / r.width) * L;
    setChoix(pts.length === 1 ? 0 : Math.max(0, Math.min(pts.length - 1, Math.round(((pos - M) / (L - 2 * M)) * (pts.length - 1)))));
  };
  return (
    <div class="mini">
      <p class="valeur"><strong data-test="valeur">{nombre(p.valeur)} {i.unite}</strong> <span class="discret">{choix === null ? 'dernière mesure, ' : ''}{jour.format(new Date(p.date))}</span></p>
      {pts.length > 1 && (
        <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`${i.titre} : ${pts.length} mesures, de ${nombre(v[0]!)} à ${nombre(v.at(-1)!)} ${i.unite}`} onPointerDown={viser} onPointerMove={viser} onPointerLeave={() => setChoix(null)}>
          <line x1={M} x2={L - M} y1={H - 1} y2={H - 1} class="axe" />
          <line x1={x(k)} x2={x(k)} y1={0} y2={H} class="axe" />
          <polyline points={v.map((a, n) => `${x(n)},${y(a)}`).join(' ')} class="trait" />
          <circle cx={x(k)} cy={y(p.valeur)} r="5" class="point" />
        </svg>
      )}
    </div>
  );
}
