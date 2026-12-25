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

Résultat phase 2 (21/12/2026, iPhone de Sophy) : ouverture Safari, 5 onglets, installation écran
d'accueil, prénom conservé, mode avion → OK. Non testés : 2.10 à 2.13 (sauvegarde, effacement, stockage).

## Phase 3 — micro et détection des notes

Dans l'app : onglet Exercices → « Analyse en direct ». Pièce calme, micro intégré, sans écouteurs.

| N° | Action | Résultat attendu |
|---|---|---|
| 3.1 | Toucher « Activer le micro » | L'iPhone demande l'autorisation ; après « Autoriser », l'écran de mesure apparaît |
| 3.2 | Rester silencieuse 5 secondes | Pas de note affichée (« — »), message « Son trop faible » |
| 3.3 | Tenir un « aaa » confortable 3 secondes | Une note s'affiche et reste la même ; la courbe dorée est à peu près plate |
| 3.4 | Glisser lentement du grave vers l'aigu sur « ou » | La note monte, la courbe monte sans sauts brusques |
| 3.5 | Faire « sss » (souffle seul) 3 secondes | Aucune note affichée, ou très brièvement |
| 3.6 | Toucher « Lancer la vérification », volume fort, silence | 3 lignes de résultat ; noter si elles sont vertes (« correct ») ou rouges |
| 3.7 | Pendant l'analyse : revenir à l'écran d'accueil de l'iPhone 5 s, puis rouvrir l'app | L'analyse reprend seule, ou un cadre « Analyse en pause » avec « Reprendre » qui fonctionne |
| 3.8 | Verrouiller l'iPhone 5 s pendant l'analyse, déverrouiller | Idem 3.7 |
| 3.9 | Toucher « Arrêter » | Retour au bouton « Activer le micro » ; le point orange du micro disparaît en haut de l'écran |
| 3.10 | Toucher « Copier le rapport » (après 3.6) et coller le texte à Claude | Le texte se colle ; il contient la fréquence d'échantillonnage et les réglages du micro |
| 3.11 | Refaire 3.1 à 3.3 dans l'app installée sur l'écran d'accueil | Même comportement que dans Safari |

Résultat phase 3 (22/12/2026) : rapport 0.3.0 conforme (330/440/660 Hz à moins de 1 cent, 49 mesures/s) ;
reprise après verrouillage OK en 0.3.1. Refus réel du micro : non testé.

## Phase 4 — exercice de justesse

| N° | Action | Résultat attendu |
|---|---|---|
| 4.1 | Exercices → Justesse → « Trouver ma note », chanter un « a » facile 3 s | Une note de départ s'affiche et te paraît confortable |
| 4.2 | « Commencer » | La note modèle s'entend bien au haut-parleur, puis « À toi, chante ! » |
| 4.3 | Chanter la note | Le point bouge avec la voix ; un résultat et une consigne s'affichent |
| 4.4 | Chanter exprès trop bas, puis trop haut (« Recommencer ») | « Trop grave », puis « Trop aiguë » |
| 4.5 | Ne pas chanter après le modèle | « Pas assez de voix captée », aucun score |
| 4.6 | Finir les 5 notes | Le bilan correspond à ce que tu as chanté |
| 4.7 | Fermer et rouvrir l'app | La série est dans « Tes dernières séries » et dans Progrès |

Résultat phase 4 (22/12/2026) : Sophy confirme que l'exercice de justesse marche (pas de détail par scénario).

## Phase 5 — respiration, étendue, échauffement

| N° | Action | Résultat attendu |
|---|---|---|
| 5.1 | Respiration → SSS, téléphone à 15-20 cm | Le chrono démarre avec le son et s'arrête à la fin ; durée crédible |
| 5.2 | Refaire SSS en laissant le son faiblir | Le conseil parle du son qui faiblit ou varie |
| 5.3 | ZZZ, puis Voyelle | Même fonctionnement ; faire SSS à la place de ZZZ doit être refusé |
| 5.4 | Respiration guidée | Le cercle suit 5 respirations, l'écran reste allumé |
| 5.5 | Notes graves et aiguës → glissade | Les notes détectées semblent réalistes |
| 5.6 | Vers les aigus | Note modèle audible, « Facile » élargit la zone d'un demi-ton |
| 5.7 | Échauffement | Les 5 étapes s'enchaînent, l'écran reste allumé |

Résultat phase 5 (22/12/2026) : Sophy confirme que la phase 5 marche (pas de détail par scénario).

## Phase 6 — enregistrements, analyses, chansons

| N° | Action | Résultat attendu |
|---|---|---|
| 6.1 | Studio → Mes enregistrements → « Enregistrer ma voix », chanter 15 s, « Arrêter et garder » | La fiche de la prise s'ouvre avec sa courbe |
| 6.2 | « Écouter », puis « Pause » | On entend sa voix, assez fort, par le haut-parleur |
| 6.3 | Toucher le milieu de la courbe, puis « Écouter » | La lecture part de cet endroit |
| 6.4 | Fermer complètement l'app, rouvrir la prise | La prise est là et se lit |
| 6.5 | Verrouiller l'iPhone pendant un enregistrement | Ce qui précède est gardé |
| 6.6 | Deux prises du même passage → « Comparer des prises » | Deux courbes superposées, écoute de chacune |
| 6.7 | « Choisir un fichier audio » (dictaphone, m4a, mp3) | Le fichier est analysé et se lit |
| 6.8 | « Exporter le son » → Enregistrer dans Fichiers | Le fichier se lit hors de l'app |
| 6.9 | Mes chansons → ajouter, enregistrer une prise | Les paroles restent lisibles pendant l'enregistrement |

Résultat phase 6 (22/12/2026) : Sophy confirme que la phase 6 marche (pas de détail par scénario).

## Phase 7 — coach, voix, placement, styles

| N° | Action | Résultat attendu |
|---|---|---|
| 7.1 | Réglages → « Tester la voix » (mode silencieux désactivé, volume monté) | Une voix française parle |
| 7.2 | Onglet Coach | Séance du jour et constats correspondant aux vrais résultats |
| 7.3 | Justesse : faire 3 notes de suite avec la voix activée | Le conseil est lu, puis la note suivante est bien captée |
| 7.4 | Notes graves et aiguës : enchaîner 3 paliers | Idem : le micro continue de capter |
| 7.5 | Toucher « Note suivante » pendant que le coach parle | La voix se tait aussitôt |
| 7.6 | Placement → voyelles tenues | « i, é, a, o, ou » défilent, stabilité mesurée |
| 7.7 | Styles → Ballade puis Jazz | Motif entendu, note éclairée, résultat note par note |
| 7.8 | Réglages → « Couper la voix », refaire un exercice | Plus de lecture automatique |

Résultat phase 7 (22/12/2026) : Sophy confirme que la phase 7 marche (pas de détail par scénario).

## Phase 8 — miroir et posture

| N° | Action | Résultat attendu |
|---|---|---|
| 8.1 | Exercices → Miroir et posture | Aucune demande de caméra à l'ouverture |
| 8.2 | « Allumer la caméra », accepter | Son image s'affiche dans la page (pas en plein écran), comme dans un miroir |
| 8.3 | « Commencer la liste », répondre aux 6 points | Image et boutons visibles ensemble, bilan exact |
| 8.4 | Changer d'onglet | Le point vert de l'iPhone disparaît |
| 8.5 | Rallumer, passer dans une autre app, revenir | Caméra coupée, bouton pour la rallumer |
| 8.6 | Ensuite, faire une note en Justesse | Le micro fonctionne toujours |

Résultat phase 8 (22/12/2026) : Sophy confirme que la phase 8 marche (pas de détail par scénario).

## Phase 9 — progrès, objectifs, parcours

| N° | Action | Résultat attendu |
|---|---|---|
| 9.1 | Onglet Progrès | Les séances des jours passés sont là, les chiffres semblent justes |
| 9.2 | Glisser le doigt sur une courbe | La valeur et la date changent, la page défile encore normalement |
| 9.3 | Faire une série de justesse, revenir dans Progrès | Objectif « justesse », courbe et notes mis à jour |
| 9.4 | Accueil → Ton parcours | Étape en cours et critères cohérents avec ce qui a été fait |
| 9.5 | Réglages → Créer une sauvegarde → Enregistrer dans Fichiers | Un fichier est créé (jamais testé jusqu'ici) |

Résultat phase 9 (22/12/2026) : Sophy confirme que la phase 9 marche (pas de détail par scénario).

## Phase 10 — contrôle final avant la version 1.0

| N° | Action | Résultat attendu |
|---|---|---|
| 10.1 | Placement → Crescendo doux, essai normal puis essai sans monter | « Crescendo maîtrisé », puis « Le volume change peu » (dépend du réglage micro d'iOS) |
| 10.2 | Créer une sauvegarde dans Fichiers, changer le prénom, restaurer | L'ancien prénom et les séances reviennent, les enregistrements restent |
| 10.3 | Mode avion, app fermée puis rouverte, une note en Justesse | Tout marche sans réseau |
| 10.4 | Réglages iPhone → refuser le micro, ouvrir Justesse, puis réautoriser | Message d'aide clair, puis reprise normale |
| 10.5 | Séance complète du jour depuis Coach | Aucune coupure, étapes marquées « Fait » |

Résultat phase 10 (confirmé le 23/12/2026 UTC) : Sophy confirme que les 5 scénarios 10.1 à 10.5 passent sur iPhone. Version 1.0.0.

## Version 1.0.1 — parcours

| N° | Action | Résultat attendu |
|---|---|---|
| 11.1 | Noter l'étape en cours à l'accueil, créer une sauvegarde, supprimer une prise, revenir à l'accueil | La sauvegarde se crée normalement, l'étape n'a pas reculé |

Résultat 1.0.1 (23/12/2026 UTC) : Sophy confirme « OK », l'étape n'a pas bougé sur son iPhone.

## Version 1.1.0 — oreille et tonalité

| N° | Action | Résultat attendu |
|---|---|---|
| 12.1 | iPhone en mode silencieux, volume monté : Exercices → Oreille → Commencer | Les deux notes s'entendent (sinon, réessayer sans le mode silencieux et le noter) |
| 12.2 | Finir une série de 10, rouvrir Oreille | Le résultat est dans Progrès, le niveau est conservé |
| 12.3 | Pendant une question, verrouiller l'iPhone puis revenir, toucher « Écouter » | Le son repart |
| 12.4 | Juste après, faire une note en Justesse | Le micro fonctionne normalement |
| 12.5 | Studio → ouvrir une prise d'au moins cinq notes tenues | « Tonalité pour ta voix » donne un conseil cohérent avec la zone confortable |

Résultat 1.1.0 (23/12/2026 UTC) : Sophy confirme « OK, tout marche » sur son iPhone (pas de détail par scénario).

## Version 1.2.0 — vocalises

| N° | Action | Résultat attendu |
|---|---|---|
| 13.1 | Exercices → Vocalises | Les airs proposés restent dans ta zone confortable (limites affichées) |
| 13.2 | Trois notes, chanter le palier 1 en suivant les notes éclairées | Modèle audible, rythme suivable, résultat cohérent avec ce que tu as chanté |
| 13.3 | Palier suivant, deux ou trois fois | Le modèle monte d'un demi-ton à chaque fois, sans coupure du micro |
| 13.4 | Sur l'écran de résultat, verrouiller l'iPhone, revenir, toucher « Palier suivant » | Le modèle se joue et le micro t'entend |
| 13.5 | Arrêter là, puis ouvrir Progrès | Bilan affiché, une seule ligne « Vocalises » dans l'historique |

## Version 1.3.0 — chanter une chanson

| N° | Action | Résultat attendu |
|---|---|---|
| 14.1 | Studio → Chanter une chanson → Au clair de la lune → Écouter d'abord | Musique audible, notes et paroles synchronisées |
| 14.2 | Chanter, sans écouteurs | Première note, décompte, défilement fluide, résultat cohérent |
| 14.3 | Te réécouter, puis Garder cette prise | Lecture correcte, prise dans Mes enregistrements |
| 14.4 | Toucher une phrase | Modèle, puis chant de la phrase seule |
| 14.5 | « Oui, dans mes écouteurs » SANS écouteurs, volume moyen | Message « Le micro entend la musique » |
| 14.6 | Même réglage avec écouteurs filaires, puis Bluetooth | Musique dans les écouteurs, voix notée correctement |
| 14.7 | Verrouiller l'iPhone pendant le chant, revenir, Reprendre | Pause claire, puis reprise |
| 14.8 | Mes chansons → une chanson → Choisir un fichier (.mid ou .kar) | Mélodie importée, chantable |
