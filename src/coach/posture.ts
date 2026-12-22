// Liste de contrôle devant le miroir. C'est l'utilisatrice qui observe et répond :
// l'application n'analyse pas l'image et ne déduit rien de la vidéo.
export interface PointPosture {
  id: string;
  titre: string;
  consigne: string;
  question: string;
  correction: string;
}

export const POINTS_POSTURE: PointPosture[] = [
  { id: 'appuis', titre: 'Appuis', consigne: 'Debout, pieds écartés de la largeur des hanches, genoux souples.', question: 'Te sens-tu stable, sans genoux bloqués ?', correction: 'Balance-toi doucement d’un pied à l’autre, puis arrête-toi au milieu en pliant très légèrement les genoux.' },
  { id: 'epaules', titre: 'Épaules', consigne: 'Regarde tes deux épaules, bras relâchés.', question: 'Sont-elles basses et à la même hauteur ?', correction: 'Monte-les vers les oreilles en inspirant, puis laisse-les tomber en soufflant. Recommence trois fois.' },
  { id: 'cou', titre: 'Tête et cou', consigne: 'Regarde droit devant toi, le téléphone à hauteur des yeux.', question: 'Ton menton est-il ni levé ni rentré ?', correction: 'Imagine un fil qui tire le haut de ton crâne vers le plafond. Relève le téléphone si tu baisses la tête.' },
  { id: 'souffle', titre: 'Inspiration', consigne: 'Inspire doucement par la bouche et observe le haut de ton corps.', question: 'Tes épaules restent-elles basses quand tu inspires ?', correction: 'Pose une main sur ton ventre et laisse l’air l’écarter, sans remplir en force.' },
  { id: 'machoire', titre: 'Mâchoire', consigne: 'Chante un « a » confortable et regarde ta mâchoire.', question: 'S’ouvre-t-elle vers le bas, sans se crisper ni avancer ?', correction: 'Masse tes joues, laisse ta bouche s’entrouvrir, puis reprends le « a » moins fort.' },
  { id: 'aigu', titre: 'En montant', consigne: 'Glisse doucement vers une note un peu plus haute, sans forcer.', question: 'Ton cou et ton menton restent-ils immobiles ?', correction: 'Redescends d’un ou deux tons et garde le regard à l’horizontale. Si le cou se tend encore, la note est trop haute pour aujourd’hui.' },
];
