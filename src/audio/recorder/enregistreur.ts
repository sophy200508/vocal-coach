/** Formats essayés dans l'ordre. iOS produit du mp4/AAC. */
const FORMATS = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];

export function choisirFormat(supporte: (f: string) => boolean): string | null {
  return FORMATS.find(supporte) ?? null;
}

export function extension(type: string): string {
  if (/mp4|m4a|aac/.test(type)) return 'm4a';
  if (/webm/.test(type)) return 'webm';
  if (/wav/.test(type)) return 'wav';
  if (/mpeg|mp3/.test(type)) return 'mp3';
  return 'audio';
}

/** Enregistre un flux audio en gardant les morceaux au fur et à mesure (rien n'est perdu en cas de coupure). */
export class Enregistreur {
  private readonly rec: MediaRecorder;
  private readonly morceaux: Blob[] = [];
  private readonly fin: Promise<void>;

  constructor(flux: MediaStream) {
    const type = typeof MediaRecorder === 'undefined' ? null : choisirFormat((f) => MediaRecorder.isTypeSupported(f));
    if (typeof MediaRecorder === 'undefined') throw new Error('enregistrement-non-supporte');
    this.rec = new MediaRecorder(flux, type ? { mimeType: type, audioBitsPerSecond: 128000 } : undefined);
    this.rec.ondataavailable = (e) => {
      if (e.data.size > 0) this.morceaux.push(e.data);
    };
    this.fin = new Promise((r) => (this.rec.onstop = () => r()));
  }

  demarrer(): void {
    this.rec.start(1000);
  }

  /** Arrête et renvoie l'audio, ou null si rien n'a été capté. */
  async arreter(): Promise<Blob | null> {
    if (this.rec.state !== 'inactive') this.rec.stop();
    await Promise.race([this.fin, new Promise((r) => setTimeout(r, 3000))]);
    if (this.morceaux.length === 0) return null;
    return new Blob(this.morceaux, { type: (this.rec.mimeType || this.morceaux[0]!.type).split(';')[0] });
  }
}
