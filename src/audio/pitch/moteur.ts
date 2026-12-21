import { OPTIONS_DEFAUT, type OptionsMoteur, type PitchEngine, type Trame } from './types';
import { Yin } from './yin';

/** Fenêtre d'analyse interne : 1024 échantillons (~43 ms à 24 kHz), soit plus de deux périodes de la note la plus grave. */
const TAILLE = 1024;

// Filtre demi-bande (anti-repliement) utilisé avant de garder un échantillon sur deux.
const FILTRE = [-1 / 32, 0, 9 / 32, 16 / 32, 9 / 32, 0, -1 / 32];

/**
 * Moteur YIN en flux : on lui pousse des blocs de taille quelconque, il rend des trames régulières.
 * À partir de 32 kHz, le signal est d'abord ramené à la moitié de sa fréquence d'échantillonnage :
 * la voix chantée n'a pas besoin de plus et le calcul coûte quatre fois moins, ce qui le garde
 * très en dessous du budget temps d'un AudioWorklet.
 */
export class MoteurYin implements PitchEngine {
  private readonly o: OptionsMoteur;
  private readonly yin: Yin;
  private readonly taille = TAILLE;
  private readonly facteur: number;
  private readonly srInterne: number;
  private readonly pas: number;
  private readonly tampon = new Float32Array(TAILLE);
  private readonly historique = new Float32Array(FILTRE.length - 1);
  private phase = 1;
  private travail = new Float32Array(0);
  private reduit = new Float32Array(0);
  private rempli = 0;
  private depuisDerniere = 0;
  private total = 0;

  constructor(sampleRate: number, options: Partial<OptionsMoteur> = {}) {
    this.o = { ...OPTIONS_DEFAUT, ...options };
    this.facteur = sampleRate >= 32000 ? 2 : 1;
    this.srInterne = sampleRate / this.facteur;
    this.pas = Math.max(1, Math.round(this.o.pasS * this.srInterne));
    this.yin = new Yin(this.srInterne, this.taille, this.o.fMin, this.o.fMax, this.o.seuil);
  }

  reinitialiser(): void {
    this.rempli = 0;
    this.depuisDerniere = 0;
    this.total = 0;
    this.phase = 1;
    this.historique.fill(0);
  }

  /** Filtre passe-bas puis garde un échantillon sur deux. Conserve son état d'un bloc à l'autre. */
  private reduire(bloc: Float32Array): Float32Array {
    const k = FILTRE.length - 1; // 6 échantillons de mémoire
    const besoin = bloc.length + k;
    if (this.travail.length < besoin) {
      this.travail = new Float32Array(besoin);
      this.reduit = new Float32Array((bloc.length >> 1) + 1);
    }
    const x = this.travail;
    x.set(this.historique);
    x.set(bloc, k);
    const sortie = this.reduit;
    const a = FILTRE[0]!, b = FILTRE[2]!, c = FILTRE[3]!;
    let n = 0;
    // x[i + k] est le dernier échantillon reçu ; une sortie pour chaque échantillon de rang impair.
    for (let i = this.phase; i < bloc.length; i += 2) {
      sortie[n++] = a * (x[i]! + x[i + 6]!) + b * (x[i + 2]! + x[i + 4]!) + c * x[i + 3]!;
    }
    this.phase = (this.phase + bloc.length) & 1;
    this.historique.set(x.subarray(bloc.length, bloc.length + k));
    return sortie.subarray(0, n);
  }

  pousser(entree: Float32Array): Trame[] {
    const bloc = this.facteur === 2 ? this.reduire(entree) : entree;
    const trames: Trame[] = [];
    let i = 0;
    while (i < bloc.length) {
      const n = Math.min(bloc.length - i, this.pas - this.depuisDerniere);
      this.ajouter(bloc, i, n);
      i += n;
      this.depuisDerniere += n;
      this.total += n;
      if (this.depuisDerniere >= this.pas) {
        this.depuisDerniere = 0;
        if (this.rempli >= this.taille) trames.push(this.mesurer());
      }
    }
    return trames;
  }

  /** Fenêtre glissante : décale l'ancien contenu et ajoute les nouveaux échantillons à la fin. */
  private ajouter(bloc: Float32Array, debut: number, n: number): void {
    const t = this.tampon;
    if (n >= this.taille) {
      t.set(bloc.subarray(debut + n - this.taille, debut + n));
    } else {
      t.copyWithin(0, n);
      t.set(bloc.subarray(debut, debut + n), this.taille - n);
    }
    this.rempli = Math.min(this.taille, this.rempli + n);
  }

  private mesurer(): Trame {
    const x = this.tampon;
    let energie = 0;
    for (let j = 0; j < x.length; j++) energie += x[j]! * x[j]!;
    const rms = Math.sqrt(energie / x.length);
    const rmsDb = rms > 0 ? Math.max(-120, 20 * Math.log10(rms)) : -120;
    const t = this.total / this.srInterne;
    if (rmsDb < this.o.niveauMinDb) return { t, f0: null, clarity: 0, rmsDb, voiced: false };
    const { f0, clarity } = this.yin.analyser(x);
    const voiced = f0 !== null && clarity >= this.o.clarteMin;
    return { t, f0, clarity, rmsDb, voiced };
  }
}
