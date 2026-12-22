# ETAT — VOCAL COACH

Mise à jour : 2026-12-22 · Dépôt : github.com/sophy200508/vocal-coach (main) · v0.10.0 (candidate 1.0)
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 9 : VALIDÉES (2 à 9 sur iPhone par Sophy ; 4 à 9 confirmées globalement).
- PHASE 10 (contrôle final) : faite côté ordinateur, À VALIDER SUR IPHONE avant de passer en 1.0.

## Phase 10 — ce qui a changé
- `src/coach/puissance.ts` : crescendo doux (volume relatif + stabilité), critère de l'étape 3 du parcours.
- `tests/e2e/finale.cjs` : 18 écrans (accessibilité, zones tactiles, hors ligne), chaque bouton, mise à jour, 2 000 séances.
- Calcul du parcours : un bilan par jour, environ 3 fois plus rapide sur un long historique.

## Tests réellement effectués
- Vitest 89/89. Chromium, tout réussi : 30 général, 10 justesse, 11/13/13/10/7 phases 5 à 9, 24 contrôle final.
- npm audit : 0 alerte sur le code livré ; 9 modérées dans les outils de compilation seulement.
- Validé iPhone pour la phase 10 : RIEN.

## Reste à tester sur iPhone (Sophy)
- Scénarios 10.1 à 10.5 de docs/tests-manuels.md, dont restauration et vrai refus du micro (jamais confirmés).

## Décisions
- Seuils du parcours (80 % de justesse, ±3 dB, une octave…) : choix pédagogiques à ajuster à l'usage.
- Caméra : ni enregistrement, ni analyse d'image, ni envoi, ni micro. Jamais allumée sans action.
- Nasalité, tension, placement : auto-évaluation seulement, jamais présentés comme mesurés.
- Sans mesure, le coach propose de mesurer ; il n'affirme rien.
- Styles : motifs techniques originaux, limités à la zone confortable, sinon refusés.
- La sauvegarde JSON contient profil, séances et chansons, PAS l'audio.
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Retour iPhone de Sophy sur 10.1 à 10.5, corrections, puis version 1.0.0.
