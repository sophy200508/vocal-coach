# VOCAL COACH — règles techniques du projet

Application web (PWA) de coaching vocal pour une chanteuse débutante à voix grave.
Cible prioritaire : iPhone / Safari iOS. Langue de l'interface et des échanges : français.

## Règles impératives
- Aucun bouton décoratif, aucun score fictif, aucun résultat inventé. Une fonction non terminée n'apparaît pas dans l'interface.
- Tout conseil du coach s'appuie sur une mesure réelle. Si le signal est insuffisant (confiance basse), l'app le dit et ne note pas.
- Jamais de diagnostic certain sur nasalité, tension, placement, capacité pulmonaire, cordes vocales : non mesurables de façon fiable avec un micro de téléphone. Ces sujets = exercices guidés + auto-évaluation.
- Santé vocale : ne jamais inciter à forcer. Toute consigne vers les aigus ou la puissance rappelle d'arrêter en cas de gêne ou douleur.
- Aucune API payante, aucun abonnement, aucun envoi de données hors de l'appareil sans validation de Sophy.
- Aucune chanson ou accompagnement sous droits d'auteur embarqué dans l'app.
- Ne pas déclarer une fonction terminée sans test réel. Ce qui dépend du matériel iPhone est « à valider sur appareil » tant que Sophy ne l'a pas testé.

## Règle absolue — validation iPhone
- La phase 3 (micro + détection) doit être validée par Sophy sur son vrai iPhone (iPhone 18 Pro Max, iOS 27.3, micro intégré) avant tout développement dépendant du moteur audio.
- Un test Chromium n'est JAMAIS une validation iOS Safari. Dans ETAT.md, toujours séparer : « testé Chromium », « validé iPhone », « reste à tester ».
- Dépôt GitHub : aucun enregistrement vocal, aucune donnée personnelle, aucun secret.

## Pile technique
- Vite + TypeScript strict + Preact. Styles CSS maison (pas de framework UI). Graphiques en canvas/SVG maison.
- PWA : vite-plugin-pwa (manifest + service worker, fonctionnement hors ligne).
- Données : IndexedDB (lib `idb`) — séances, mesures, enregistrements (Blob). Export/import de sauvegarde obligatoire.
- Tests : Vitest (moteur audio, sur signaux synthétiques) + Playwright Chromium avec faux micro (fichiers WAV). Scénarios manuels iPhone dans `docs/tests-manuels.md`.
- Dépendances au minimum ; toute nouvelle dépendance doit être justifiée.

## Structure
- `src/audio/` : moteur pur, sans DOM. `pitch/` (YIN), `capture/` (micro + AudioWorklet), `synth/` (notes de référence), `breath/`, `recorder/`.
- `src/coach/` : règles pédagogiques (entrée = mesures, sortie = consigne + exercice suivant), programme 8 semaines, synthèse vocale.
- `src/data/` : IndexedDB, modèles, export/import.
- `src/ui/` : écrans et composants. `tests/` : unitaires et e2e. `docs/` : décisions et tests manuels.

## Moteur d'analyse vocale (contrat)
- Interface `PitchEngine` : reçoit des blocs audio mono, renvoie par trame `{t, f0|null, clarity 0–1, rmsDb, voiced}`. L'UI et le coach ne dépendent que de ce contrat (un moteur IA pourra le remplacer plus tard).
- Implémentation v1 : YIN (différence, CMNDF, seuil absolu, interpolation parabolique), plage 65–1100 Hz, exécuté dans un AudioWorklet, pas de ~20 ms.
- Le même code analyse le direct et les enregistrements (une seule vérité).
- Notes affichées en notation française : La3 = 440 Hz (`src/audio/pitch/notes.ts`), toujours avec les Hz à côté.
- Le processeur AudioWorklet est empaqueté par Vite via `import url from './processeur.ts?worker&url'`.
- À partir de 32 kHz, le moteur réduit le signal de moitié avant YIN (coût divisé par 4, budget AudioWorklet).
- Lire `audioContext.sampleRate` ; ne jamais supposer 44,1 ou 48 kHz.
- Micro : `echoCancellation`, `noiseSuppression`, `autoGainControl` à false ; vérifier avec `getSettings()` ce que l'appareil applique réellement.

## Contraintes iOS à respecter dans le code
- AudioContext et synthèse vocale démarrés uniquement sur un geste utilisateur.
- Gérer `statechange` (dont `interrupted`), `visibilitychange`, fin de piste micro : pause propre + bouton « Reprendre ».
- MediaRecorder : choisir le format via `isTypeSupported` (mp4/AAC sur iOS). Ne pas coder en dur webm.
- Note de référence et consignes vocales : jamais pendant l'analyse (le micro les capterait). Séquence écouter → chanter.
- Permissions refusées : écran d'explication avec la marche à suivre, jamais d'écran vide.

## Méthode
- Avancer par phases (voir ETAT.md). Pas de phase suivante si un bloquant subsiste.
- Mettre à jour ETAT.md (40 lignes max) à chaque étape importante.
- Modifications ciblées ; ne pas réécrire un fichier entier sans nécessité ; vérifier un fichier avant de l'écraser.
- Ne pas modifier l'architecture ci-dessus sans accord de Sophy.
