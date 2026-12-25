import { useEffect, useRef, useState } from 'preact/hooks';
import { ligneDe, type NoteChant, type Partition } from '../audio/partition';
import { nomNote } from '../audio/pitch/notes';
import { NOTE_LONGUE_S, TOLERANCE_CHANT } from '../coach/chant';

export interface Vue {
  p: Partition;
  /** Position dans la partition, en secondes ; négative pendant le décompte. */
  temps: () => number;
  /** Notes chantées (MIDI), dans le temps de la partition. */
  voix: { t: number; midi: number }[];
}

const FENETRE_S = 5;
const POSITION = 0.28;

const mot = (n: NoteChant) => (n.syl.endsWith('-') ? n.syl.slice(0, -1) : n.syl && `${n.syl} `);

/** Notes qui défilent, voix par-dessus, et paroles qui s'éclairent. */
export function Defilement({ vue }: { vue: Vue }) {
  const ref = useRef<HTMLCanvasElement>(null);
  /** Dernière note commencée ; -1 avant le début. */
  const [rang, setRang] = useState(-1);
  const [decompte, setDecompte] = useState(0);

  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext('2d')!;
    const { p, voix } = vue;
    const bas = Math.min(...p.notes.map((n) => n.midi)) - 3;
    const haut = Math.max(...p.notes.map((n) => n.midi)) + 3;
    let image = 0;
    const dessiner = () => {
      const t = vue.temps();
      const dpr = window.devicePixelRatio || 1;
      const l = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== Math.round(l * dpr)) {
        c.width = Math.round(l * dpr);
        c.height = Math.round(h * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, l, h);
      const x = (s: number) => l * POSITION + ((s - t) / FENETRE_S) * l;
      const y = (m: number) => h - ((m - bas) / (haut - bas)) * h;
      const e = Math.max(8, h / (haut - bas));
      let r = -1;
      g.font = '11px -apple-system, system-ui, sans-serif';
      p.notes.forEach((n, i) => {
        if (n.t <= t) r = i;
        const a = x(n.t);
        const b = x(n.t + n.d);
        if (b < 0 || a > l) return;
        g.fillStyle = n.t <= t && t < n.t + n.d ? '#e9b872' : '#6b5640';
        g.beginPath();
        g.roundRect(a + 1, y(n.midi) - e / 2, Math.max(4, b - a - 2), e, e / 2);
        g.fill();
        if (b - a > 34) {
          g.fillStyle = '#b9aca0';
          g.fillText(n.d >= NOTE_LONGUE_S ? `${nomNote(n.midi)} · tiens` : nomNote(n.midi), a + 4, y(n.midi) - e / 2 - 4);
        }
      });
      // Une respiration avant chaque phrase.
      g.fillStyle = '#8fb8e8';
      for (const d of p.lignes) {
        const a = x(p.notes[d]!.t);
        if (a < 0 || a > l + 60) continue;
        g.fillRect(a - 1, 18, 1, h - 18);
        g.textAlign = 'center';
        g.fillText('respire', a, 11);
        g.textAlign = 'left';
      }
      // Voix : ramenée à l'octave de la note demandée, verte quand elle est juste.
      let k = Math.max(0, voix.length - 200);
      let i = 0;
      for (; k < voix.length; k++) {
        const v = voix[k]!;
        if (x(v.t) < 0) continue;
        while (i + 1 < p.notes.length && p.notes[i + 1]!.t <= v.t) i++;
        const cible = p.notes[i]!.midi;
        const m = v.midi - 12 * Math.round((v.midi - cible) / 12);
        g.fillStyle = Math.abs(m - cible) * 100 <= TOLERANCE_CHANT ? '#6fd49a' : m < cible ? '#6aa9ff' : '#ff9d6a';
        g.beginPath();
        g.arc(x(v.t), Math.max(3, Math.min(h - 3, y(m))), 3, 0, 7);
        g.fill();
      }
      g.fillStyle = '#f4ede4';
      g.fillRect(l * POSITION - 0.75, 0, 1.5, h);
      setRang(r);
      setDecompte(t < 0 ? Math.min(3, Math.ceil(-t)) : 0);
      image = requestAnimationFrame(dessiner);
    };
    dessiner();
    return () => cancelAnimationFrame(image);
  }, [vue]);

  const { p } = vue;
  const l = ligneDe(p, Math.max(0, rang));
  const debut = p.lignes[l]!;
  return (
    <div class="defilement">
      <canvas ref={ref} class="trace" aria-hidden="true" data-test="defilement" />
      <span class="chiffre decompte" data-test="decompte">{decompte || ''}</span>
      <p class="karaoke" data-test="karaoke">
        {p.notes.slice(debut, p.lignes[l + 1]).map((n, i) => <span key={debut + i} class={debut + i === rang ? 'actif' : debut + i < rang ? 'passe' : ''}>{mot(n)}</span>)}
      </p>
      <p class="karaoke suivante">{l + 1 < p.lignes.length && p.notes.slice(p.lignes[l + 1], p.lignes[l + 2]).map(mot).join('')}</p>
    </div>
  );
}
