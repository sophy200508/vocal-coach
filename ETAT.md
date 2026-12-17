# ETAT — VOCAL COACH

Mise à jour : 2026-12-17

## Avancement
- PHASE 1 (analyse, architecture, spécifications) : rédigée, EN ATTENTE DE VALIDATION.
- Phases 2 à 10 : non commencées. Aucun code écrit.

## Environnement constaté
- Dossier de départ vide, pas de dépôt Git. Node 22, npm 10, Chromium + Playwright disponibles.
- Conteneur éphémère : rien n'est conservé sans dépôt GitHub. Pas d'iPhone ni de Safari ici.

## Décisions proposées (à valider)
- PWA Vite + TypeScript + Preact, IndexedDB, hors ligne, 0 € (voir CLAUDE.md).
- Moteur de hauteur : YIN dans un AudioWorklet, contrat `PitchEngine` remplaçable.
- Coach : règles déterministes locales, pas d'IA payante.
- Hébergement HTTPS gratuit (GitHub Pages proposé).
- Caméra v1 : miroir + liste de contrôle posture, sans analyse automatique.

## Questions ouvertes pour Sophy
1. Créer un dépôt GitHub `vocal-coach` ? Code public acceptable (GitHub Pages gratuit) ?
2. Modèle d'iPhone et version d'iOS ? Écouteurs filaires disponibles ?
3. Caméra : liste de contrôle seule (v1) ou détection de posture automatique (plus lourd) ?
4. « Styles » et « Mes chansons » : exercices génériques + ses propres textes/audios (sans titres protégés) ?

## Fichiers importants
- CLAUDE.md : règles techniques et architecture.
- ETAT.md : ce fichier.

## Prochaine étape exacte
Après validation : créer le dépôt, puis PHASE 2 (squelette Vite/Preact, navigation des
12 espaces sans fonction factice, PWA installable, base IndexedDB, premiers tests).
Jalon décisif ensuite : PHASE 3, test du micro et de la détection sur le vrai iPhone.
