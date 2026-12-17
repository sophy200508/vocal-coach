# ETAT — VOCAL COACH

Mise à jour : 2026-12-17 · Dépôt : github.com/sophy200508/vocal-coach (branche main)

## Avancement
- PHASE 1 : validée par Sophy.
- PHASE 2 (structure, interface, PWA, données) : développée, testée Chromium, À VALIDER SUR IPHONE.
- PHASES 3 à 10 : non commencées. Aucun code audio.

## Ce qui existe (v0.2.0)
- Navigation : 5 onglets + paramètres ; 8 fiches d'espaces « À venir », sans bouton factice.
- Données IndexedDB : profil (prénom), séances (vide tant qu'il n'y a pas d'exercice).
- Paramètres : prénom, état du stockage, sauvegarde/restauration JSON, effacement.
- PWA : manifeste, icônes, hors ligne, bandeau de mise à jour.

## Tests réellement effectués
- Vitest : 7/7 (réglages, séances, export/import, fichiers refusés).
- Chromium (viewport iPhone, `npm run e2e`) : 26/26 — onglets, 8 fiches, chaque bouton des
  paramètres, persistance après rechargement, hors ligne, pas de débordement à 320/430 px.
- Validé iPhone : RIEN pour l'instant.

## Reste à tester (iPhone, par Sophy)
- Scénarios 2.1 à 2.13 de `docs/tests-manuels.md` : affichage, installation écran d'accueil,
  hors ligne, sauvegarde par la feuille de partage, restauration, protection du stockage.
- Non testé du tout : bandeau « nouvelle version » (demande un 2e déploiement).
- BLOQUANT : site pas encore en ligne. Sophy doit activer Pages (Settings → Pages →
  Source : GitHub Actions), puis relancer le déploiement. Tests et build passent sur GitHub.

## Décisions
- Hébergement GitHub Pages (dépôt public), déploiement automatique à chaque push sur main.
- Routage par ancre (#/…). Export : feuille de partage si disponible, sinon téléchargement.
- Règle absolue : phase 3 validée sur le vrai iPhone avant tout développement dépendant
  du moteur audio. Chromium ne vaut jamais validation iOS.

## Fichiers importants
- CLAUDE.md, ETAT.md, docs/tests-manuels.md, src/data/ (db.ts, sauvegarde.ts), src/ui/espaces.ts, src/app.tsx, tests/

## Prochaine étape exacte
PHASE 3 : capture micro + AudioWorklet + YIN (`src/audio/`), écran de test « accordeur »,
tests sur signaux synthétiques, puis scénarios iPhone 3.x à faire valider par Sophy.
