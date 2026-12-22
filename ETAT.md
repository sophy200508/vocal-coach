# ETAT — VOCAL COACH

Mise à jour : 2026-12-22 · Dépôt : github.com/sophy200508/vocal-coach (main) · v0.6.0
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASES 1 à 5 : VALIDÉES (2 à 5 sur iPhone par Sophy ; 4 et 5 confirmées globalement).
- PHASE 6 (enregistrements, analyses, chansons) : développée, testée Chromium, À VALIDER SUR IPHONE.
- PHASES 7 à 10 : non commencées.

## Phase 6 — ce qui existe
- `src/audio/recorder/` : MediaRecorder (mp4 d'abord), import décodé à 24 kHz (10 min, 60 Mo au maximum).
- `src/audio/pitch/analyse.ts` : courbe, étendue, notes tenues, écart à la gamme (diapason propre), variation.
- `src/ui/Prises.tsx` (enregistrer, lire, lister), `Courbe.tsx`, écrans Enregistrements et Chansons.
- IndexedDB version 2 : `prises`, `audios` (ArrayBuffer), `chansons`. Migration depuis v1 testée.

## Tests réellement effectués
- Vitest 62/62. Chromium : 32/32 général, 10/10 justesse, 11/11 phase 5, 13/13 phase 6.
- Simulés seulement : refus du micro, coupures. Validé iPhone pour la phase 6 : RIEN.

## Reste à tester sur iPhone (Sophy)
- Scénarios 6.1 à 6.9 de docs/tests-manuels.md. Risques : lecture du mp4 de Safari, déplacement
  dans le son, volume de lecture après usage du micro, formats importés.
- Jamais testés sur iPhone : sauvegarde/restauration, effacement, vrai refus du micro.

## Décisions
- Une prise est sauvegardée dès l'arrêt, y compris après une coupure ou en quittant l'écran.
- L'analyse d'une prise au micro utilise les mesures du direct ; seul l'import est décodé.
- Écart à la gamme : plafonné par nature à ~25 cents ; ne dit pas si la mélodie est la bonne.
- La sauvegarde JSON contient profil, séances et chansons, PAS l'audio (export prise par prise).
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Retour iPhone de Sophy sur la phase 6, corrections, puis PHASE 7 (coach, synthèse vocale, placement, styles).
