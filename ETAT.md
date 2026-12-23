# ETAT — VOCAL COACH

Mise à jour : 2026-12-23 · Dépôt : github.com/sophy200508/vocal-coach (main) · v1.0.1
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 10 : VALIDÉES (2 à 10 sur iPhone par Sophy ; 4 à 9 confirmées globalement).

## Phase 10 — ce qui a changé
- `src/coach/puissance.ts` : crescendo doux (volume relatif + stabilité), critère de l'étape 3 du parcours.
- `tests/e2e/finale.cjs` : 18 écrans (accessibilité, zones tactiles, hors ligne), chaque bouton, mise à jour, 2 000 séances.
- Calcul du parcours : un bilan par jour, environ 3 fois plus rapide sur un long historique.

## Version 1.0.1
- Corrigé : supprimer des prises (ou restaurer sur un autre iPhone) faisait reculer un parcours terminé. L'étape acquise est retenue dans les réglages (`src/data/parcours.ts`) et dans la sauvegarde.

## Tests réellement effectués
- Vitest 94/94. Chromium, tout réussi : 30 général, 10 justesse, 11/13/13/10/8 phases 5 à 9, 24 contrôle final.
- npm audit : 0 alerte sur le code livré ; 9 modérées dans les outils de compilation seulement.
- Validé iPhone : 11.1 (v1.0.1, étape conservée après suppression d'une prise) ; 10.1 à 10.5, dont sauvegarde/restauration, hors ligne et vrai refus du micro.

## Reste à tester sur iPhone
- Effacement total des données, vrai refus de la caméra, écouteurs filaires et Bluetooth.

## Décisions
- Seuils du parcours (80 % de justesse, ±3 dB, une octave…) : choix pédagogiques à ajuster à l'usage.
- Caméra : ni enregistrement, ni analyse d'image, ni envoi, ni micro. Jamais allumée sans action.
- Nasalité, tension, placement : auto-évaluation seulement, jamais présentés comme mesurés.
- Sans mesure, le coach propose de mesurer ; il n'affirme rien.
- Styles : motifs techniques originaux, limités à la zone confortable, sinon refusés.
- La sauvegarde JSON contient profil, séances et chansons, PAS l'audio.
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Usage réel pendant deux semaines (à partir du 23/12/2026), puis ajuster les seuils du parcours d'après le retour de Sophy.
Portée : étapes 1 et 2, peut-être 3 ; l'étape 4 demande 16 jours de pratique.
