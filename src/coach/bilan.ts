// Le coach : lit les séances enregistrées et en tire des constats, chacun appuyé sur une mesure,
// puis compose la séance du jour. Sans mesure, il le dit et propose de mesurer.
import { mediane } from '../audio/pitch/stats';
import type { Reglages, Seance } from '../data/models';
import { etatParcours } from './programme';

export interface Constat {
  id: 'repos' | 'justesse' | 'tendance' | 'stabilite' | 'souffle' | 'etendue';
  titre: string;
  constat: string;
  consigne: string;
  espace: string;
  action: string;
}

export interface EtapeJour {
  espace: string;
  titre: string;
  pourquoi: string;
  faite: boolean;
}

const JOUR_MS = 86_400_000;
const nombres = (s: Seance[], cle: string): number[] => s.map((x) => x.mesures[cle]).filter((v): v is number => typeof v === 'number');
const virgule = (x: number) => x.toFixed(1).replace('.', ',');

/** Écarts signés des notes d'une série, d'après le détail « midi:verdict:cents ». Octaves et notes non mesurées exclues. */
export function ecartsSignes(s: Seance): number[] {
  return String(s.mesures.detail ?? '').split(' ').map((n) => n.split(':')).filter(([, v, c]) => c !== undefined && v !== 'octave').map(([, , c]) => Number(c)).filter(Number.isFinite);
}

/** Réglages tels qu'ils étaient à une date : ignore une étendue mesurée pour la première fois depuis. */
export function reglagesAvant(seances: Seance[], reglages: Reglages, date: Date): Reglages {
  const mesures = seances.filter((s) => s.espace === 'etendue');
  return mesures.length && mesures.every((s) => new Date(s.date) >= date) ? { ...reglages, etendue: undefined } : reglages;
}

export function besoinRepos(seances: Seance[], maintenant: Date): boolean {
  const recentes = seances.filter((s) => maintenant.getTime() - Date.parse(s.date) < 2 * JOUR_MS);
  return recentes.some((s) => s.mesures.ressenti === 'gene' || s.mesures.ressenti === 'fatiguee');
}

/** Constats du plus important au moins important. */
export function analyserParcours(seances: Seance[], reglages: Reglages, maintenant = new Date()): Constat[] {
  const constats: Constat[] = [];
  if (besoinRepos(seances, maintenant)) {
    constats.push({
      id: 'repos', titre: 'Ta voix a besoin de repos',
      constat: 'Tu as signalé une gêne ou une fatigue dans les deux derniers jours.',
      consigne: 'Contente-toi de la respiration guidée aujourd’hui. Si la gêne dure plusieurs jours, consulte un médecin ou un phoniatre.',
      espace: 'respiration', action: 'Respirer avec le guide',
    });
    return constats;
  }

  const justesse = seances.filter((s) => s.espace === 'justesse').slice(-3);
  if (justesse.length === 0) {
    constats.push({
      id: 'justesse', titre: 'Mesurons ta justesse', constat: 'Je n’ai encore aucune série de justesse.',
      consigne: 'Commence par trouver ta note confortable, puis fais une première série de cinq notes.', espace: 'justesse', action: 'Faire une série',
    });
  } else {
    const ecarts = justesse.flatMap(ecartsSignes);
    const justes = nombres(justesse, 'notesJustes').reduce((a, b) => a + b, 0);
    const mesurees = nombres(justesse, 'notesMesurees').reduce((a, b) => a + b, 0);
    const milieu = ecarts.length >= 5 ? mediane(ecarts) : 0;
    const base = `Sur ${justesse.length > 1 ? `tes ${justesse.length} dernières séries` : 'ta dernière série'}, ${justes} ${justes > 1 ? 'notes justes' : 'note juste'} sur ${mesurees}.`;
    if (Math.abs(milieu) >= 15) {
      const grave = milieu < 0;
      constats.push({
        id: 'tendance', titre: grave ? 'Tu chantes souvent un peu trop bas' : 'Tu chantes souvent un peu trop haut',
        constat: `${base} Ton écart typique est de ${Math.abs(Math.round(milieu))} cents ${grave ? 'en dessous' : 'au-dessus'}.`,
        consigne: grave ? 'Écoute la note jusqu’au bout, imagine-la, puis pars doucement en visant un peu plus haut.' : 'Chante un peu moins fort et prends le temps d’imaginer la note avant de partir.',
        espace: 'justesse', action: 'Travailler la justesse',
      });
    } else if (mesurees > 0 && justes / mesurees < 0.8) {
      constats.push({
        id: 'justesse', titre: 'Ta justesse se construit', constat: `${base} Tes écarts vont dans les deux sens.`,
        consigne: 'Prends deux secondes de silence entre l’écoute et le chant, pour bien imaginer la note.', espace: 'justesse', action: 'Travailler la justesse',
      });
    }
    const stab = nombres(justesse, 'stabiliteMedianeCents');
    if (stab.length && mediane(stab) >= 25) {
      constats.push({
        id: 'stabilite', titre: 'Tes notes bougent pendant la tenue', constat: `La hauteur varie d’environ ±${Math.round(mediane(stab))} cents pendant tes notes.`,
        consigne: 'Travaille les voyelles tenues, sans chanter fort, en cherchant une ligne droite.', espace: 'placement', action: 'Travailler les voyelles',
      });
    }
  }

  const souffle = seances.filter((s) => s.espace === 'respiration' && typeof s.mesures.expirationS === 'number').slice(-5);
  if (souffle.length === 0) {
    constats.push({
      id: 'souffle', titre: 'Mesurons ton souffle', constat: 'Je n’ai encore aucune mesure de souffle.', consigne: 'Fais un « sss » régulier, sans chercher la durée.', espace: 'respiration', action: 'Mesurer mon souffle',
    });
  } else {
    const pentes = nombres(souffle, 'penteDb');
    const variations = nombres(souffle, 'variationDb');
    if (pentes.length && mediane(pentes) <= -5) {
      constats.push({
        id: 'souffle', titre: 'Ton souffle faiblit en route', constat: `En général, le son perd ${Math.round(-mediane(pentes))} dB entre le début et la fin.`,
        consigne: 'Pars plus doucement, pour garder de l’air jusqu’au bout.', espace: 'respiration', action: 'Travailler le souffle',
      });
    } else if (variations.length && mediane(variations) > 3) {
      constats.push({
        id: 'souffle', titre: 'Ton souffle est irrégulier', constat: `Le volume varie d’environ ±${virgule(mediane(variations))} dB sur tes derniers essais.`,
        consigne: 'Cherche un filet d’air bien égal. La régularité passe avant la durée.', espace: 'respiration', action: 'Travailler le souffle',
      });
    }
  }

  if (!reglages.etendue) {
    constats.push({
      id: 'etendue', titre: 'Repérons ta zone confortable', constat: 'Je ne connais pas encore tes notes graves et aiguës.', consigne: 'Après l’échauffement, fais une glissade douce sur « ou ».', espace: 'etendue', action: 'Faire une glissade',
    });
  }
  return constats;
}

const TITRES: Record<string, string> = {
  echauffement: 'Échauffement', justesse: 'Justesse', respiration: 'Respiration', placement: 'Placement vocal', etendue: 'Notes graves et aiguës', styles: 'Entraînement par style',
};

/** Séance du jour : échauffement, les deux priorités, le parcours, puis l'espace travaillé il y a le plus longtemps. */
export function seanceDuJour(seances: Seance[], reglages: Reglages, maintenant = new Date()): EtapeJour[] {
  const jour = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const estAujourdhui = (s: Seance) => jour(new Date(s.date)) === jour(maintenant);
  // Le plan se calcule sur les jours précédents : il ne change pas au fil de la séance.
  // Exception : une gêne signalée aujourd'hui compte tout de suite.
  const avant = seances.filter((s) => !estAujourdhui(s));
  const minuit = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const constats = besoinRepos(seances, maintenant) ? analyserParcours(seances, reglages, maintenant) : analyserParcours(avant, reglagesAvant(seances, reglages, minuit), maintenant);
  const faits = new Set(seances.filter(estAujourdhui).map((s) => s.espace));
  const etape = (espace: string, pourquoi: string): EtapeJour => ({ espace, titre: TITRES[espace]!, pourquoi, faite: faits.has(espace) });
  if (constats[0]?.id === 'repos') return [etape('respiration', 'Repos vocal : seulement la respiration guidée.')];

  const plan = [etape('echauffement', 'Toujours en premier, pour chanter sans forcer.')];
  for (const c of constats) {
    if (plan.length < 3 && !plan.some((e) => e.espace === c.espace)) plan.push(etape(c.espace, c.titre));
  }
  // Ensuite, ce qui manque pour l'étape en cours du parcours.
  for (const c of etatParcours(avant, []).criteres) {
    if (!c.atteint && c.espace in TITRES && plan.length < 4 && !plan.some((e) => e.espace === c.espace)) plan.push(etape(c.espace, `Pour ton parcours : ${c.texte.charAt(0).toLowerCase()}${c.texte.slice(1)}.`));
  }
  const derniere = (e: string) => Math.max(0, ...seances.filter((s) => s.espace === e && !estAujourdhui(s)).map((s) => Date.parse(s.date)));
  const reste = ['justesse', 'respiration', 'placement', 'styles', 'etendue'].filter((e) => !plan.some((p) => p.espace === e)).sort((a, b) => derniere(a) - derniere(b));
  while (plan.length < 4 && reste.length) {
    const e = reste.shift()!;
    plan.push(etape(e, derniere(e) ? 'Pour entretenir : c’est ce que tu as le moins travaillé récemment.' : 'Pour découvrir : tu ne l’as pas encore essayé.'));
  }
  return plan;
}
