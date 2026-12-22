// Voix du coach (synthèse vocale de l'appareil). Règle : ne parle jamais pendant une écoute,
// sinon le micro l'entendrait. Les écrans appellent taire() avant chaque modèle ou écoute.
let active = true;

export const voixDisponible = (): boolean => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

export function reglerVoix(oui: boolean): void {
  active = oui;
  if (!oui) taire();
}

export function taire(): void {
  if (voixDisponible()) speechSynthesis.cancel();
}

/** Rend un texte d'écran agréable à entendre. */
export function pourOral(texte: string): string {
  return texte.replace(/[«»]/g, '').replace(/±\s*/g, 'plus ou moins ').replace(/♯/g, ' dièse ').replace(/→/g, 'à').replace(/\bdB\b/g, 'décibels').replace(/\s+/g, ' ').trim();
}

/** Prononce un texte. `forcer` : bouton explicite, même si la voix automatique est coupée. */
export function parler(texte: string, forcer = false): void {
  if (!voixDisponible() || (!active && !forcer)) return;
  taire();
  const u = new SpeechSynthesisUtterance(pourOral(texte));
  u.lang = 'fr-FR';
  const voix = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('fr'));
  u.voice = voix.find((v) => v.lang.replace('_', '-') === 'fr-FR' && v.localService) ?? voix[0] ?? null;
  u.rate = 0.95;
  speechSynthesis.speak(u);
}
