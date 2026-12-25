# ETAT — VOCAL COACH

Mise à jour : 2026-12-25 · Dépôt : github.com/sophy200508/vocal-coach (main) · v1.2.0 en ligne, 1.3.0 prête
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 10 : VALIDÉES (2 à 10 sur iPhone par Sophy ; 4 à 9 confirmées globalement).

## Version 1.3.0 — chanter (EN ATTENTE : fusion, puis test iPhone 14.1 à 14.8)
- Demande de Sophy (25/12) : les fonctions de Simply Sing. `src/ui/screens/Chanter.tsx`, `src/coach/chant.ts`, `src/audio/partition.ts`.
- Tonalité adaptée, défilement, justesse, rythme, notes tenues, réécoute, phrase seule, XP, 3 niveaux, listes, type de voix indicatif (`typeVoix.ts`), échauffement du jour.
- `src/coach/repertoire.ts` : 9 airs du domaine public. `src/audio/midi.ts` : import MIDI/KAR personnel, attaché à la chanson.
- Musique pendant le chant seulement avec écouteurs, après un contrôle : si le micro entend le son test, refus.
- Non repris : catalogue commercial et voix originales (droits d'auteur), profils multiples, synchronisation (demande un serveur).

## Versions précédentes
- 1.2.0 : vocalises par paliers dans la zone confortable (en ligne, PAS encore validée iPhone).
- 1.1.0 : oreille (sans micro) et conseil de tonalité sur chaque prise. 1.0.1 : étape du parcours conservée.

## Tests réellement effectués
- Testé Chromium (1.3.0) : Vitest 136/136 ; 30 général, 10 justesse, 11/13/13/10/8 phases 5 à 9, 28 contrôle final, 11 enrichissement, 10 vocalises, 13 chanter, tout réussi.
- npm audit : 0 alerte sur le code livré ; 9 modérées dans les outils de compilation seulement.
- Validé iPhone : 1.1.0 (« tout marche », confirmation globale de 12.1 à 12.5) ; 11.1 (v1.0.1, étape conservée après suppression d'une prise) ; 10.1 à 10.5, dont sauvegarde/restauration, hors ligne et vrai refus du micro.

## Reste à tester sur iPhone
- Vocalises : 13.1 à 13.5. Chanter : 14.1 à 14.8.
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
Publier la 1.3.0 avec l’accord de Sophy et la valider sur iPhone. Ensuite : usage réel pendant deux semaines (à partir du 23/12/2026), puis ajuster les seuils du parcours d'après le retour de Sophy.
Portée : étapes 1 et 2, peut-être 3 ; l'étape 4 demande 16 jours de pratique.
