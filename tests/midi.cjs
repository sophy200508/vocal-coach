// Fabrique un petit fichier KAR pour les tests : accompagnement (piste 1), mélodie et paroles (piste 2), 120 à la noire.
const vlq = (n) => { const r = [n & 127]; while ((n >>= 7)) r.unshift((n & 127) | 128); return r; };
const meta = (type, o) => [0xff, type, ...vlq(o.length), ...o];
const txt = (s) => [...Buffer.from(s, 'utf8')];
const piste = (ev) => {
  ev.sort((a, b) => a[0] - b[0]);
  let t = 0;
  const o = [];
  for (const [tick, d] of ev) { o.push(...vlq(tick - t), ...d); t = tick; }
  o.push(0, 0xff, 0x2f, 0);
  return [...txt('MTrk'), (o.length >> 24) & 255, (o.length >> 16) & 255, (o.length >> 8) & 255, o.length & 255, ...o];
};
const NOTES = [60, 62, 64, 65, 67, 65, 64, 62];
const MOTS = ['\\Bon', 'jour', ' toi', ' là', '/Je', ' chan', 'te', ' bien'];
const fichier = () => {
  const tete = [...txt('MThd'), 0, 0, 0, 6, 0, 1, 0, 3, 0, 96];
  const tempo = piste([[0, meta(0x51, [0x07, 0xa1, 0x20])], [0, meta(1, txt('@TBonjour'))]]);
  const basse = piste([[0, meta(3, txt('Basse'))], ...[0, 1, 2, 3, 4].flatMap((i) => [[i * 192, [0x91, 36, 90]], [i * 192 + 180, [0x91, 36, 0]]])]);
  const chant = piste([[0, meta(3, txt('Voix'))], ...NOTES.flatMap((n, i) => [[192 + i * 96, meta(5, txt(MOTS[i]))], [192 + i * 96, [0x90, n, 100]], [192 + i * 96 + 90, [0x80, n, 0]]])]);
  return Buffer.from([...tete, ...tempo, ...basse, ...chant]);
};
module.exports = { fichier, NOTES };
