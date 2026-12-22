# ETAT — VOCAL COACH

Mise à jour : 2026-12-22 · Dépôt : github.com/sophy200508/vocal-coach (main) · v0.5.0
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 4 : VALIDÉES (2, 3 et 4 sur iPhone par Sophy).
- PHASE 5 (respiration, étendue, échauffement) : développée, testée Chromium, À VALIDER SUR IPHONE.
- PHASES 6 à 10 : non commencées.

## Phase 5 — ce qui existe
- Souffle : `src/audio/breath/souffle.ts` (bruit de la pièce, début/fin, régularité), `src/coach/souffle.ts`
  (objectif = médiane des 5 derniers essais + 10 %, plafond 25 s). Respiration guidée sans micro.
- Étendue : `src/audio/pitch/etendue.ts`, `src/coach/etendue.ts`. Glissade puis paliers d'un demi-ton,
  3 au plus par séance. La zone ne grandit que si la note est mesurée ET ressentie « Facile ».
- La justesse reste dans la zone confortable mesurée. Échauffement : 5 étapes minutées, sans micro.
- Code partagé des écrans : `src/ui/useMicro.ts`, `src/ui/commun.tsx` (Justesse et Direct ne l'utilisent pas).

## Tests réellement effectués
- Vitest 52/52. Chromium : 34/34 (général), 10/10 (justesse), 11/11 (phase 5).
- Simulés seulement : refus du micro, coupures pendant les exercices.
- iPhone : phase 3 (3 sons à moins de 1 cent, reprise après verrouillage), phase 4 (confirmée globalement).
- Validé iPhone pour la phase 5 : RIEN.

## Reste à tester sur iPhone (Sophy)
- Scénarios 5.1 à 5.7 de docs/tests-manuels.md. Risque principal : iOS peut réduire le « sss » comme du bruit.
- Jamais testés sur iPhone : sauvegarde/restauration, effacement, vrai refus du micro.

## Décisions
- Seuils du souffle (régulier ≤ 3 dB, faiblit ≤ -5 dB) : choix de départ, à ajuster avec de vrais essais.
- Un essai avec le mauvais son n'est pas enregistré. Aucune mesure de capacité pulmonaire.
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Retour iPhone de Sophy sur la phase 5, corrections, puis PHASE 6 (enregistrements et analyses).
