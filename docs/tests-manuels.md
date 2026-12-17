# Tests manuels sur iPhone

Appareil de référence : iPhone 18 Pro Max, iOS 27.3, Safari, micro intégré.
Adresse : https://sophy200508.github.io/vocal-coach/
Pour chaque ligne, noter : OK / KO + ce qui s'est passé. Un test Chromium ne remplace aucune de ces lignes.

## Phase 2 — structure, installation, données

| N° | Action | Résultat attendu |
|---|---|---|
| 2.1 | Ouvrir l'adresse dans Safari | L'accueil s'affiche, fond sombre, texte lisible, rien ne dépasse de l'écran |
| 2.2 | Toucher chacun des 5 onglets du bas | Chaque écran s'ouvre, l'onglet actif passe en doré |
| 2.3 | Exercices → ouvrir les 6 fiches ; Studio → les 2 fiches | Chaque fiche s'ouvre avec « À venir », le lien retour fonctionne |
| 2.4 | Roue en haut à droite | Les paramètres s'ouvrent |
| 2.5 | Saisir un prénom → Enregistrer → fermer Safari → rouvrir | Le prénom est conservé et l'accueil dit « Bonjour + prénom » |
| 2.6 | Partager → « Sur l'écran d'accueil » | L'icône Vocal Coach apparaît ; l'app s'ouvre en plein écran, sans barre Safari |
| 2.7 | Dans l'app installée : vérifier le haut et le bas de l'écran | Rien n'est caché par l'encoche ni par la barre du bas |
| 2.8 | Dans l'app installée : ressaisir le prénom si besoin | Noter si le prénom saisi dans Safari est repris ou non (les données peuvent être séparées) |
| 2.9 | Mode avion → fermer puis rouvrir l'app installée | L'app s'ouvre et fonctionne sans réseau |
| 2.10 | Paramètres → « Créer une sauvegarde » | La feuille de partage s'ouvre ; « Enregistrer dans Fichiers » crée un fichier .json |
| 2.11 | Paramètres → « Tout effacer… » → Confirmer | Message de confirmation ; le prénom a disparu |
| 2.12 | Paramètres → « Restaurer un fichier » → choisir la sauvegarde → « Remplacer mes données » | Message « Sauvegarde restaurée » ; le prénom revient |
| 2.13 | Paramètres → bloc Stockage | Noter l'état affiché (« active » / « non active ») et la réponse si le bouton est proposé |

## Phase 3 — micro et détection (à écrire avec la phase 3)
