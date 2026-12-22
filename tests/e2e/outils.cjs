// Outils communs aux tests Chromium.
const fs = require('fs');
const path = require('path');

/** Écrit 8 s de son riche en harmoniques ; f(t) donne la fréquence, 0 = silence. `brut(t)` fournit directement les échantillons (-1 à 1). */
const ecrireWav = (dossier, nom, f, brut) => {
  const sr = 48000, n = sr * 8, harmo = [1, 0.6, 0.45, 0.3, 0.2];
  const pcm = Buffer.alloc(n * 2);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const hz = f(i / sr);
    phase += (2 * Math.PI * hz) / sr;
    let v = 0;
    if (hz > 0) harmo.forEach((a, k) => (v += a * Math.sin((k + 1) * phase)));
if (brut) pcm.writeInt16LE(Math.round(brut(i / sr) * 32767), i * 2);
    else pcm.writeInt16LE(Math.round((v / 2.55) * 0.5 * 32767), i * 2);
  }
  const e = Buffer.alloc(44);
  e.write('RIFF', 0); e.writeUInt32LE(36 + pcm.length, 4); e.write('WAVEfmt ', 8); e.writeUInt32LE(16, 16);
  e.writeUInt16LE(1, 20); e.writeUInt16LE(1, 22); e.writeUInt32LE(sr, 24); e.writeUInt32LE(sr * 2, 28);
  e.writeUInt16LE(2, 32); e.writeUInt16LE(16, 34); e.write('data', 36); e.writeUInt32LE(pcm.length, 40);
  const chemin = path.join(dossier, nom);
  fs.writeFileSync(chemin, Buffer.concat([e, pcm]));
  return chemin;
};

module.exports = { ecrireWav };
