# ETAT — VOCAL COACH

Mise à jour : 2026-12-23 · Dépôt : github.com/sophy200508/vocal-coach (main) · v1.0.1 en ligne, v1.1.0 en attente de fusion
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 10 : VALIDÉES (2 à 10 sur iPhone par Sophy ; 4 à 9 confirmées globalement).

## Version 1.1.0 — enrichissement (seuils du parcours et séance du jour inchangés)
- Oreille (`src/coach/oreille.ts`) : seconde note plus haute ou plus basse, 5 niveaux de 400 à 25 cents, sans micro. Compte comme pratique.
- `src/audio/synth/sortie.ts` : écoute sans micro, session iOS « playback » rendue à « auto » en quittant.
- Tonalité (`src/coach/tonalite.ts`) : sur chaque prise, décalage en demi-tons pour tenir dans la zone confortable.

## Version 1.0.1
- Corrigé : supprimer des prises (ou restaurer sur un autre iPhone) faisait reculer un parcours terminé. L'étape acquise est retenue dans les réglages (`src/data/parcours.ts`) et dans la sauvegarde.

## Tests réellement effectués
- Testé Chromium (1.1.0) : Vitest 104/104 ; 30 général, 10 justesse, 11/13/13/10/8 phases 5 à 9, 25 contrôle final, 11 enrichissement, tout réussi.
- npm audit : 0 alerte sur le code livré ; 9 modérées dans les outils de compilation seulement.
- Validé iPhone : 11.1 (v1.0.1, étape conservée après suppression d'une prise) ; 10.1 à 10.5, dont sauvegarde/restauration, hors ligne et vrai refus du micro.

## Reste à tester sur iPhone
- Version 1.1.0 : scénarios 12.1 à 12.5 de `docs/tests-manuels.md`.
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
Fusionner puis valider la 1.1.0 sur iPhone. En parallèle :
Usage réel pendant deux semaines (à partir du 23/12/2026), puis ajuster les seuils du parcours d'après le retour de Sophy.
Portée : étapes 1 et 2, peut-être 3 ; l'étape 4 demande 16 jours de pratique.
