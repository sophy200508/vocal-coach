import type { CodeErreurMicro } from '../audio/capture/micro';

export const ERREURS_MICRO: Record<CodeErreurMicro, { titre: string; aide: string }> = {
  refuse: {
    titre: 'Accès au micro refusé',
    aide: 'Ouvre Réglages de l’iPhone → Apps → Safari → Micro et choisis « Autoriser » ou « Demander ». Reviens ensuite ici et réessaie.',
  },
  absent: { titre: 'Aucun micro trouvé', aide: 'Vérifie qu’aucun accessoire audio défectueux n’est branché, puis réessaie.' },
  occupe: { titre: 'Micro indisponible', aide: 'Une autre application utilise peut-être le micro (appel, dictaphone). Ferme-la puis réessaie.' },
  'non-supporte': { titre: 'Navigateur non compatible', aide: 'L’analyse demande Safari à jour sur iPhone, ouvert en https.' },
  inconnu: { titre: 'Le micro n’a pas pu démarrer', aide: 'Réessaie. Si le problème continue, copie le rapport ci-dessous et transmets-le.' },
};
