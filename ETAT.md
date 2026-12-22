# ETAT — VOCAL COACH

Mise à jour : 2026-12-22 · Dépôt : github.com/sophy200508/vocal-coach (main) · v0.7.0
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 6 : VALIDÉES (2 à 6 sur iPhone par Sophy ; 4, 5 et 6 confirmées globalement).
- PHASE 7 (coach, voix, placement, styles) : développée, testée Chromium, À VALIDER SUR IPHONE.
- PHASES 8 à 10 : non commencées.

## Phase 7 — ce qui existe
- `src/coach/bilan.ts` : constats tirés des séances et séance du jour (stable dans la journée, repos si gêne).
- `src/coach/voix.ts` : synthèse vocale de l'appareil, coupée avant chaque modèle ou écoute, désactivable.
- `src/coach/placement.ts` : 3 exercices auto-évalués ; voyelles tenues mesurées (stabilité).
- `src/coach/styles.ts`, `src/audio/pitch/motif.ts` : 5 motifs originaux, évalués note par note.

## Tests réellement effectués
- Vitest 73/73. Chromium : 30/30 général, 10/10 justesse, 11/11 phase 5, 13/13 phase 6, 13/13 phase 7.
- Voix : SIMULÉE dans les tests, jamais entendue. Validé iPhone pour la phase 7 : RIEN.

## Reste à tester sur iPhone (Sophy)
- Scénarios 7.1 à 7.8 de docs/tests-manuels.md. Risque principal : la synthèse vocale d'iOS peut couper
  ou rendre muet le micro ; il est relancé avant la note suivante, mais cela reste à prouver.
- Jamais testés sur iPhone : sauvegarde/restauration, effacement, vrai refus du micro.

## Décisions
- Nasalité, tension, placement : auto-évaluation seulement, jamais présentés comme mesurés.
- Sans mesure, le coach propose de mesurer ; il n'affirme rien.
- Styles : motifs techniques originaux, limités à la zone confortable, sinon refusés.
- La sauvegarde JSON contient profil, séances et chansons, PAS l'audio.
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Retour iPhone de Sophy sur la phase 7, corrections, puis PHASE 8 (caméra miroir et liste de contrôle).
