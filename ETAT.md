# ETAT — VOCAL COACH

Mise à jour : 2026-12-22 · Dépôt : github.com/sophy200508/vocal-coach (main) · v0.9.0
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 8 : VALIDÉES (2 à 8 sur iPhone par Sophy ; 4 à 8 confirmées globalement).
- PHASE 9 (progrès, objectifs, parcours) : développée, testée Chromium, À VALIDER SUR IPHONE.
- PHASE 10 (tests complets, finitions) : non commencée.

## Phase 9 — ce qui existe
- `src/coach/progres.ts` : évolution (6 mesures au minimum), notes maîtrisées, objectifs fixés chaque lundi.
- `src/coach/programme.ts` : critères mesurés par étape ; une étape acquise le reste.
- `src/ui/MiniCourbe.tsx`, `src/ui/Parcours.tsx`, écran Progression.

## Tests réellement effectués
- Vitest 86/86. Chromium, tout réussi : 30 général, 10 justesse, puis 11, 13, 13, 10 et 7 pour les phases 5 à 9.
- Validé iPhone pour la phase 9 : RIEN.

## Reste à tester sur iPhone (Sophy)
- Scénarios 9.1 à 9.5 de docs/tests-manuels.md.
- Jamais testés sur iPhone : sauvegarde/restauration, effacement, vrai refus du micro ou de la caméra.

## Décisions
- Seuils du parcours (80 % de justesse, ±3 dB, une octave…) : choix pédagogiques à ajuster à l'usage.
- Caméra : ni enregistrement, ni analyse d'image, ni envoi, ni micro. Jamais allumée sans action.
- Nasalité, tension, placement : auto-évaluation seulement, jamais présentés comme mesurés.
- Sans mesure, le coach propose de mesurer ; il n'affirme rien.
- Styles : motifs techniques originaux, limités à la zone confortable, sinon refusés.
- La sauvegarde JSON contient profil, séances et chansons, PAS l'audio.
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Retour iPhone de Sophy sur la phase 9, corrections, puis PHASE 10 (tests complets, finitions, v1.0).
