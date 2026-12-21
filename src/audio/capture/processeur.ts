// Processeur AudioWorklet : reçoit le micro par blocs de 128 échantillons, fait tourner le
// moteur de hauteur et envoie les trames au fil principal. S'exécute hors du fil d'affichage.
import { MoteurYin } from '../pitch/moteur';

declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(nom: string, classe: unknown): void;

class ProcesseurHauteur extends AudioWorkletProcessor {
  private readonly moteur = new MoteurYin(sampleRate);

  process(entrees: Float32Array[][]): boolean {
    const canal = entrees[0]?.[0];
    if (canal && canal.length > 0) {
      const trames = this.moteur.pousser(canal);
      if (trames.length > 0) this.port.postMessage(trames);
    }
    return true;
  }
}

registerProcessor('vocal-coach-hauteur', ProcesseurHauteur);
