# ETAT — VOCAL COACH

Mise à jour : 2026-12-22 · Dépôt : github.com/sophy200508/vocal-coach (main) · v0.8.0
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 7 : VALIDÉES (2 à 7 sur iPhone par Sophy ; 4 à 7 confirmées globalement).
- PHASE 8 (miroir et liste de contrôle) : développée, testée Chromium, À VALIDER SUR IPHONE.
- PHASES 9 et 10 : non commencées.

## Phase 8 — ce qui existe
- `src/ui/useCamera.ts` : caméra avant affichée seulement, éteinte en quittant l'écran ou en arrière-plan.
- `src/coach/posture.ts`, `src/ui/screens/Miroir.tsx` : 6 points auto-évalués, utilisables sans caméra.

## Tests réellement effectués
- Vitest 73/73. Chromium : 30 général, 10 justesse, 11 phase 5, 13 phase 6, 13 phase 7, 10 phase 8 (tout réussi).
- Fausse caméra et refus SIMULÉS. Validé iPhone pour la phase 8 : RIEN.

## Reste à tester sur iPhone (Sophy)
- Scénarios 8.1 à 8.6 de docs/tests-manuels.md. Risques : affichage de la vidéo dans l'app installée,
  micro encore utilisable après la caméra.
- Jamais testés sur iPhone : sauvegarde/restauration, effacement, vrai refus du micro ou de la caméra.

## Décisions
- Caméra : ni enregistrement, ni analyse d'image, ni envoi, ni micro. Jamais allumée sans action.
- Nasalité, tension, placement : auto-évaluation seulement, jamais présentés comme mesurés.
- Sans mesure, le coach propose de mesurer ; il n'affirme rien.
- Styles : motifs techniques originaux, limités à la zone confortable, sinon refusés.
- La sauvegarde JSON contient profil, séances et chansons, PAS l'audio.
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Retour iPhone de Sophy sur la phase 8, corrections, puis PHASE 9 (progression, objectifs, parcours adapté).
