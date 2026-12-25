// Chansons du domaine public (airs et textes antérieurs à 1870). Accompagnement écrit pour l'application.
// Ne rien ajouter ici sans avoir vérifié l'air ET le texte : une traduction récente peut être protégée.
import type { Partition } from '../audio/partition';

export interface Morceau {
  id: string;
  titre: string;
  origine: string;
  niveau: 1 | 2 | 3;
  partition: Partition;
}

const TONS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** « C4/1=Au » : note, durée en temps, syllabe. « Bb4 » accepté. */
function lireNote(x: string) {
  const m = /^([A-G])(b?)(\d)\/([\d.]+)(?:=(.*))?$/.exec(x);
  if (!m) throw new Error(`Note illisible : ${x}`);
  return { midi: 12 * (Number(m[3]) + 1) + TONS[m[1]!]! - (m[2] ? 1 : 0), temps: Number(m[4]), syl: (m[5] ?? '').replace('_', ' ') };
}

/** « Dm/4 » : accord et durée en temps. Rendu : basse puis accord plaqué à chaque temps. */
function lireAccord(x: string) {
  const m = /^([A-G])(b?)(m?)\/([\d.]+)$/.exec(x);
  if (!m) throw new Error(`Accord illisible : ${x}`);
  const f = TONS[m[1]!]! - (m[2] ? 1 : 0);
  const sons = [0, m[3] ? 3 : 4, 7].map((i) => 48 + ((f + i) % 12)).map((n) => (n < 52 ? n + 12 : n));
  return { basse: 36 + f, sons, temps: Number(m[4]) };
}

function composer(tempo: number, phrases: [melodie: string, accords: string][]): Partition {
  const s = 60 / tempo;
  const p: Partition = { notes: [], lignes: [], accomp: [] };
  let debut = 0;
  for (const [melodie, accords] of phrases) {
    p.lignes.push(p.notes.length);
    let t = debut;
    for (const n of melodie.split(' ').map(lireNote)) {
      p.notes.push({ t: t * s, d: n.temps * s, midi: n.midi, syl: n.syl });
      t += n.temps;
    }
    let a = debut;
    for (const c of accords.split(' ').map(lireAccord)) {
      p.accomp.push({ t: a * s, d: c.temps * s, midi: c.basse });
      for (let k = 0; k < c.temps; k++) for (const midi of c.sons) p.accomp.push({ t: (a + k) * s, d: Math.min(1, c.temps - k) * s * 0.9, midi });
      a += c.temps;
    }
    if (Math.abs(a - t) > 1e-6) throw new Error(`Mélodie et accords de durées différentes : ${melodie}`);
    debut = t;
  }
  return p;
}

const la = (s: string) => s.split(' ').map((x) => `${x}=la`).join(' ');

export const REPERTOIRE: Morceau[] = [
  { id: 'ode', titre: 'Ode à la joie', origine: 'Beethoven, 1824 · sur « la »', niveau: 1, partition: composer(92, [
    [la('E4/1 E4/1 F4/1 G4/1 G4/1 F4/1 E4/1 D4/1'), 'C/4 G/4'],
    [la('C4/1 C4/1 D4/1 E4/1 E4/1.5 D4/0.5 D4/2'), 'C/4 G/4'],
    [la('E4/1 E4/1 F4/1 G4/1 G4/1 F4/1 E4/1 D4/1'), 'C/4 G/4'],
    [la('C4/1 C4/1 D4/1 E4/1 D4/1.5 C4/0.5 C4/2'), 'C/4 G/2 C/2'],
  ]) },
  { id: 'clair', titre: 'Au clair de la lune', origine: 'Traditionnel, XVIIIe siècle', niveau: 1, partition: composer(100, [
    ['C4/1=Au C4/1=clair C4/1=de D4/1=la E4/2=lu- D4/2=ne, C4/1=mon E4/1=a- D4/1=mi D4/1=Pier- C4/4=rot,', 'C/6 G/2 C/2 G/2 C/4'],
    ['C4/1=Prê- C4/1=te- C4/1=moi D4/1=ta E4/2=plu- D4/2=me C4/1=pour E4/1=é- D4/1=crire D4/1=un C4/4=mot.', 'C/6 G/2 C/2 G/2 C/4'],
    ['D4/1=Ma D4/1=chan- D4/1=delle D4/1=est A3/2=mor- A3/2=te, D4/1=je C4/1=n’ai B3/1=plus A3/1=de G3/4=feu.', 'G/4 Dm/4 G/8'],
    ['C4/1=Ou- C4/1=vre- C4/1=moi D4/1=ta E4/2=por- D4/2=te, C4/1=pour E4/1=l’a- D4/1=mour D4/1=de C4/4=Dieu.', 'C/6 G/2 C/2 G/2 C/4'],
  ]) },
  { id: 'jingle', titre: 'Jingle Bells (refrain)', origine: 'J. Pierpont, 1857 · en anglais', niveau: 1, partition: composer(108, [
    ['E4/1=Jin- E4/1=gle E4/2=bells, E4/1=jin- E4/1=gle E4/2=bells, E4/1=jin- G4/1=gle C4/1.5=all D4/0.5=the E4/4=way!', 'C/16'],
    ['F4/1=Oh F4/1=what F4/1.5=fun F4/0.5=it F4/1=is E4/1=to E4/1=ride E4/0.5=in E4/0.5=a E4/1=one- D4/1=horse D4/1=o- E4/1=pen D4/2=sleigh, G4/2=hey!', 'F/4 C/4 Dm/4 G/4'],
    ['E4/1=Jin- E4/1=gle E4/2=bells, E4/1=jin- E4/1=gle E4/2=bells, E4/1=jin- G4/1=gle C4/1.5=all D4/0.5=the E4/4=way!', 'C/16'],
    ['F4/1=Oh F4/1=what F4/1.5=fun F4/0.5=it F4/1=is E4/1=to E4/1=ride E4/0.5=in E4/0.5=a G4/1=one- G4/1=horse F4/1=o- D4/1=pen C4/4=sleigh.', 'F/4 C/4 G/4 C/4'],
  ]) },
  { id: 'maman', titre: 'Ah ! vous dirai-je, maman', origine: 'Traditionnel, XVIIIe siècle', niveau: 2, partition: composer(96, [
    ['C4/1=Ah C4/1=vous G4/1=di- G4/1=rai- A4/1=je, A4/1=ma- G4/2=man,', 'C/4 F/2 C/2'],
    ['F4/1=ce F4/1=qui E4/1=cau- E4/1=se D4/1=mon D4/1=tour- C4/2=ment?', 'F/2 C/2 G/2 C/2'],
    ['G4/1=Pa- G4/1=pa F4/1=veut F4/1=que E4/1=je E4/1=rai- D4/2=sonne', 'C/2 G/2 C/2 G/2'],
    ['G4/1=com- G4/1=me_u- F4/1=ne F4/1=gran- E4/1=de E4/1=per- D4/2=sonne.', 'C/2 G/2 C/2 G/2'],
    ['C4/1=Moi, C4/1=je G4/1=dis G4/1=que A4/1=les A4/1=bon- G4/2=bons', 'C/4 F/2 C/2'],
    ['F4/1=va- F4/1=lent E4/1=mieux E4/1=que D4/1=la D4/1=rai- C4/2=son.', 'F/2 C/2 G/2 C/2'],
  ]) },
  { id: 'avignon', titre: 'Sur le pont d’Avignon', origine: 'Traditionnel', niveau: 2, partition: composer(132, [
    ['F4/1=Sur F4/1=le F4/2=pont G4/1=d’A- G4/1=vi- G4/2=gnon,', 'F/4 C/4'],
    ['A4/1=l’on Bb4/1=y C5/1=dan- F4/1=se, E4/1=l’on F4/1=y G4/1=dan- C4/1=se,', 'F/4 C/4'],
    ['F4/1=sur F4/1=le F4/2=pont G4/1=d’A- G4/1=vi- G4/2=gnon,', 'F/4 C/4'],
    ['A4/1=l’on Bb4/1=y C5/1=dan- F4/1=se G4/1=tous E4/1=en F4/2=rond.', 'F/4 C/2 F/2'],
  ]) },
  { id: 'grace', titre: 'Amazing Grace', origine: 'Hymne, 1779 et 1835 · en anglais', niveau: 2, partition: composer(84, [
    ['D4/1=A- G4/2=ma- B4/0.5=zing G4/0.5 B4/2=grace, A4/1=how G4/2=sweet E4/1=the D4/2=sound', 'G/7 C/3 G/2'],
    ['D4/1=that G4/2=saved B4/0.5=a G4/0.5 B4/2=wretch A4/1=like D5/5=me.', 'G/7 D/5'],
    ['B4/1=I D5/2=once B4/0.5=was G4/0.5 B4/2=lost, A4/1=but G4/2=now E4/1=am D4/2=found,', 'G/7 C/3 G/2'],
    ['D4/1=was G4/2=blind, B4/0.5=but G4/0.5 B4/2=now A4/1=I G4/5=see.', 'G/4 D/3 G/5'],
  ]) },
  { id: 'jacques', titre: 'Frère Jacques', origine: 'Traditionnel, XVIIIe siècle', niveau: 3, partition: composer(100, [
    ['C4/1=Frè- D4/1=re E4/1=Jac- C4/1=ques, C4/1=frè- D4/1=re E4/1=Jac- C4/1=ques,', 'C/8'],
    ['E4/1=dor- F4/1=mez- G4/2=vous? E4/1=Dor- F4/1=mez- G4/2=vous?', 'C/8'],
    ['G4/0.5=Son- A4/0.5=nez G4/0.5=les F4/0.5=ma- E4/1=ti- C4/1=nes! G4/0.5=Son- A4/0.5=nez G4/0.5=les F4/0.5=ma- E4/1=ti- C4/1=nes!', 'C/8'],
    ['C4/1=Ding, G3/1=daing, C4/2=dong! C4/1=Ding, G3/1=daing, C4/2=dong!', 'C/1 G/1 C/2 C/1 G/1 C/2'],
  ]) },
  { id: 'syne', titre: 'Auld Lang Syne (couplet)', origine: 'R. Burns, 1788 · en écossais', niveau: 3, partition: composer(88, [
    ['C4/1=Should F4/1.5=auld F4/0.5=ac- F4/1=quain- A4/1=tance G4/1.5=be F4/0.5=for- G4/1=got,', 'F/5 C/3'],
    ['A4/1=and F4/1.5=ne- F4/0.5=ver A4/1=brought C5/1=to D5/3=mind?', 'F/5 Bb/3'],
    ['D5/1=Should C5/1.5=auld A4/0.5=ac- A4/1=quain- F4/1=tance G4/1.5=be F4/0.5=for- G4/1=got,', 'Bb/1 F/4 C/3'],
    ['A4/1=and F4/1.5=days D4/0.5=of D4/1=auld C4/1=lang F4/3=syne!', 'F/1 Bb/2 C/2 F/3'],
  ]) },
  { id: 'silent', titre: 'Silent Night (Douce nuit)', origine: 'F. X. Gruber, 1818 · texte anglais, 1859', niveau: 3, partition: composer(88, [
    ['G4/1.5=Si- A4/0.5 G4/1=lent E4/3=night, G4/1.5=ho- A4/0.5 G4/1=ly E4/3=night,', 'C/12'],
    ['D5/2=all D5/1=is B4/3=calm, C5/2=all C5/1=is G4/3=bright', 'G/6 C/6'],
    ['A4/2=round A4/1=yon C5/1.5=vir- B4/0.5=gin A4/1=mo- G4/1.5=ther A4/0.5 G4/1=and E4/3=child,', 'F/6 C/6'],
    ['A4/2=ho- A4/1=ly C5/1.5=in- B4/0.5=fant A4/1=so G4/1.5=ten- A4/0.5=der G4/1=and E4/3=mild,', 'F/6 C/6'],
    ['D5/2=sleep D5/1=in F5/1.5=hea- D5/0.5=ven- B4/1=ly C5/3=peace, E5/3', 'G/6 C/6'],
    ['C5/1.5=sleep G4/0.5 E4/1=in G4/1.5=hea- F4/0.5=ven- D4/1=ly C4/3=peace.', 'C/3 G/3 C/3'],
  ]) },
];
