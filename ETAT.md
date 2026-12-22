# ETAT — VOCAL COACH

Mise à jour : 2026-12-22 · Dépôt : github.com/sophy200508/vocal-coach (main) · v0.3.1
Site : https://sophy200508.github.io/vocal-coach/

## Avancement
- PHASE 1 : validée. PHASE 2 : VALIDÉE IPHONE le 21/12 (ouverture, onglets, installation,
  prénom conservé, mode avion). Non testés sur iPhone : sauvegarde/restauration, effacement, stockage.
- PHASE 3 (micro + détection) : détection VALIDÉE IPHONE ; reprise après interruption À REVALIDER.
- PHASES 4 à 10 : NON COMMENCÉES — bloquées tant que la phase 3 n'est pas validée sur iPhone.

## Phase 3 — ce qui existe
- Moteur YIN (`src/audio/pitch/`), dans un AudioWorklet (`src/audio/capture/processeur.ts`).
- Capture micro (`micro.ts`) : erreurs de permission, interruptions, reprise, écran maintenu allumé.
- Écran « Analyse en direct » (`src/ui/screens/Direct.tsx`) : note, Hz, cents, confiance, niveau,
  courbe 8 s, stabilité, étendue observée, vérification par 3 sons (330/440/660 Hz), rapport à copier.

## Tests réellement effectués
- Vitest 30/30 : erreur < 5 cents de 65 à 1046 Hz (44,1 et 48 kHz, sinus et sons riches),
  bruit 20 dB, 16 kHz, silence/bruit refusés, glissando, vibrato, lissage, vérification.
- Chromium 38/38 (`npm run e2e`) : faux micro 220 → 330 Hz reconnu (La2, Mi3), ~50 mesures/s,
  silence, refus et micro muet SIMULÉS, arrêt/redémarrage, rapport copié + toute la phase 2.
- Coût mesuré sur ce serveur : ~1,2 ms par mesure (budget AudioWorklet : 2,7 ms). iPhone : non mesuré ;
  indice à lire dans le rapport : « Mesures par seconde » doit rester proche de 50.
- iPhone (rapport v0.3.0, app installée, 22/12) : micro à 48 kHz, 49 mesures/s, 330/440/660 Hz
  mesurés à 0,6 cent près au plus. Écho désactivé ; réduction de bruit et gain auto : non indiqués par iOS.

## Défauts trouvés par ce rapport, corrigés en 0.3.1 (testés Chromium seulement)
- « Reprendre » sans effet si le micro restait muet : relance désormais une vraie capture.
- Les sons de vérification entraient dans l'étendue (Mi4 = 660 Hz) : ils sont exclus.

## Reste à tester sur iPhone (Sophy)
- Verrouillage 5 s puis reprise (3.8), étendue avec la voix seule. Vrai refus de micro : jamais testé.

## Décisions
- Notation française (La3 = 440 Hz) avec Hz affichés. Seuils : clarté ≥ 0,8, niveau ≥ −50 dB.
- Pages est resté en mode « branche » : le déploiement attend la publication automatique et passe après.

## Prochaine étape exacte
Sophy revérifie la reprise après verrouillage (v0.3.1). Corriger si besoin.
Seulement après validation : PHASE 4 (exercices de justesse, note cible, écouter → chanter).
