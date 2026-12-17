import type { JSX } from 'preact';

const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true } as const;

export const Icone: Record<string, () => JSX.Element> = {
  accueil: () => <svg {...base}><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /></svg>,
  coach: () => <svg {...base}><path d="M4 6h16v10H9l-5 4z" /><path d="M8 10h8M8 13h5" /></svg>,
  entrainement: () => <svg {...base}><path d="M3 12c2-6 4-6 6 0s4 6 6 0 3-4 6-2" /></svg>,
  studio: () => <svg {...base}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>,
  progression: () => <svg {...base}><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></svg>,
  reglages: () => <svg {...base}><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></svg>,
  chevron: () => <svg {...base} width={18} height={18}><path d="M9 6l6 6-6 6" /></svg>,
  retour: () => <svg {...base} width={18} height={18}><path d="M15 6l-6 6 6 6" /></svg>,
};
