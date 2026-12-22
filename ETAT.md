# ETAT — VOCAL COACH

Mise à jour : 2026-12-22 · Dépôt : github.com/sophy200508/vocal-coach (main) · v0.4.0
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASE 1 : validée. PHASE 2 : VALIDÉE IPHONE (sauvegarde, effacement, stockage : non testés iPhone).
- PHASE 3 (micro + détection) : VALIDÉE IPHONE le 22/12.
- PHASE 4 (justesse) : développée, testée Chromium, À VALIDER SUR IPHONE.
- PHASES 5 à 10 : non commencées.

## Phase 3 — preuve iPhone
- Rapport 0.3.0 : 48 kHz, 49 mesures/s, 330/440/660 Hz à moins de 1 cent. Reprise après verrouillage OK (0.3.1).
- iOS n'indique pas l'état de la réduction de bruit ni du gain auto : à surveiller pour le souffle (SSS).

## Phase 4 — ce qui existe
- `src/audio/pitch/tenue.ts` : écoute d'une note, évaluation (écart médian, octave, stabilité, dérive).
- `src/coach/justesse.ts` : 4 niveaux (±35 → ±25 cents), conseils, adaptation (≥ 4 justes monte, ≤ 1 descend).
- `src/ui/screens/Justesse.tsx` : trouver sa note, écouter → chanter → résultat, bilan, historique.
- Notes à 5 demi-tons au plus de la note confortable mesurée ; toute note peut être passée.

## Tests réellement effectués
- Vitest 42/42. Chromium 37/37 (général) + 10/10 (justesse, faux micro La2 constant).
- Simulés seulement : refus du micro, coupure pendant l'exercice.
- Validé iPhone pour la phase 4 : RIEN.

## Reste à tester sur iPhone (Sophy)
- Scénarios 4.1 à 4.7 de docs/tests-manuels.md. Inconnues : volume du modèle au haut-parleur,
  confort des notes proposées, difficulté des tolérances pour une débutante.

## Décisions
- Notation française (La3 = 440 Hz). Une note chantée à l'octave est signalée à part, jamais « juste ».
- Une note non mesurée ou passée ne compte pas dans le score ni dans le niveau.
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Retour iPhone de Sophy sur la phase 4, corrections, puis PHASE 5 (respiration et étendue vocale).
