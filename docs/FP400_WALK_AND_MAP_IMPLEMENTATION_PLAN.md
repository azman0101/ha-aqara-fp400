# FP400 Walk & Map — Plan technique

**Statut** — Proposition de conception pour le [fork azman0101/ha-aqara-fp400](https://github.com/azman0101/ha-aqara-fp400). Aucune fonction de cartographie automatique n’est livrée par ce document.

## 1. Objectif et publication

Permettre à une personne de cartographier une pièce en longeant ses murs avec le suivi du FP400 activé. La carte Home Assistant affiche le trajet, propose une surface, permet de la corriger puis demande une confirmation avant de modifier la zone surveillée par le radar.

La marche renseigne sur les endroits traversés. Un mur derrière un meuble ou une partie inaccessible de la pièce reste une estimation. L’apprentissage du fond, lancé pièce vide avec **Learn**, reste une opération séparée.

Publier ce document en français sur la branche `docs/walk-and-map-plan`, par une PR en anglais ciblant explicitement `azman0101/ha-aqara-fp400:main`. Les exemples, captures et données de test publiés doivent être synthétiques. Ne publier ni lieu, ni installation réelle, ni identifiant d’appareil ou d’instance. Les fusions, releases et déploiements sont des décisions séparées.

## 2. Dépendances et ordre d’intégration

À la revue de `main` au commit `8d724ad`, les trois PR suivantes forment une chaîne. Les fonctions décrites dans leurs branches restent à confirmer après fusion.

| Ordre | PR et révision examinée | Base à la revue | Apport à préserver |
|---|---|---|---|
| 1 | [#9](https://github.com/azman0101/ha-aqara-fp400/pull/9) · `b3e50e4b` | `main` | Libellés des zones, erreurs Matter et arrêt du suivi |
| 2 | [#10](https://github.com/azman0101/ha-aqara-fp400/pull/10) · `7d3b2345` | `fix/matter-protocol` | Décodage des positions, zones matérielles et logicielles, repère plafond |
| 3 | [#11](https://github.com/azman0101/ha-aqara-fp400/pull/11) · `c2ad5cc9` | `feat/software-zones` | Éditeur de zones, redimensionnement, recadrage et vue plafond |

La documentation peut être publiée immédiatement. Pour le code, attendre la revue et la fusion de #9, puis de #10, puis de #11. Après chaque fusion, vérifier la cible de la suivante, la rediriger vers le `main` du fork et vérifier que son diff ne réintroduit aucun changement déjà intégré. Si une PR est remplacée ou abandonnée, réévaluer les prérequis avant de poursuivre.

Créer les branches fonctionnelles successives depuis le `main` consolidé. Conserver le domaine `aqara_fp400`, le composant `custom:aqara-fp400-zone-card`, les services existants et la configuration des cartes installées.

## 3. Architecture et parcours utilisateur

```mermaid
flowchart TD
    A[FP400] --> B[Matter Server]
    B --> C[Intégration Home Assistant]
    C --> D[Acquisition des positions]
    D --> E[Filtrage et segmentation]
    E --> F[Reconstruction du contour]
    F --> G[Prévisualisation et correction]
    G --> H{Validation humaine}
    H -->|Recommencer| D
    H -->|Annuler| X[Fin sans écriture]
    H -->|Appliquer| I[Relecture et sauvegarde]
    I --> J{Masque valide et inchangé}
    J -->|Non| O[Arrêt et diagnostic]
    J -->|Oui| K[Écriture Matter]
    K --> L[Relecture du radar]
    L --> M{Conforme}
    M -->|Oui| N[Surface confirmée]
    M -->|Non| P[Diagnostic et restauration proposée]
```

Le navigateur assure la capture, la géométrie et la prévisualisation. L’intégration Python assure les lectures fraîches, la sauvegarde, les contrôles de concurrence et la vérification des écritures. Aucun service supplémentaire, modèle IA ou appel cloud.

Dans **Monitoring**, ajouter **Apprendre les contours** à côté de l’édition manuelle. Prévoir des libellés français et anglais selon la convention de #11.

1. Afficher les prérequis et le montage détecté. Vérifier la hauteur, le suivi actif, la présence d’une seule personne et l’absence d’apprentissage du fond. En cas de suivi désactivé, expliquer comment l’activer séparément.
2. Inviter la personne à longer les murs accessibles puis à revenir au départ. Afficher le temps écoulé, les échantillons acceptés, les interruptions et la cible suivie.
3. Proposer **Pause**, **Reprendre**, **Terminer**, **Compléter**, **Supprimer ce tour**, **Recommencer** et **Annuler**.
4. Montrer le contour et la différence avec la surface actuelle. Permettre la correction cellule par cellule et le réglage de la marge.
5. Afficher **Appliquer** uniquement dans la troisième PR fonctionnelle. Expliquer tout blocage. Après confirmation, distinguer l’écriture en cours, la relecture, le succès et les erreurs.
6. Rendre **Restaurer la cartographie précédente** disponible si une sauvegarde vérifiée existe pour ce radar.

## 4. PR fonctionnelle 1 — Acquisition et diagnostic

Branche `feat/walk-map-recording`. Aucune écriture sur le radar.

### Contrat de capture

Utiliser le capteur de personnes suivies associé au même appareil que le capteur de zones. Lire ses attributs `targets` et `updated`. La limite de publication observée dans le code est de 0,5 s entre notifications, soit **2 Hz au maximum**. L’interface mesure la cadence réelle. Elle ne suppose jamais un échantillonnage régulier.

| Donnée | Usage |
|---|---|
| Horodatage de publication et temps relatif en ms | Déduplication, vitesse et ruptures |
| Identifiant de cible remappé, tour et segment | Continuité du suivi |
| X et Y natifs en cm | Reconstruction avant toute transformation d’affichage |
| Ligne et colonne calculées par l’intégration | Comparaison des repères Python et JavaScript |
| Acceptation et motif de rejet | Diagnostic des pertes, sauts et ambiguïtés |

Ignorer les mises à jour générales de Home Assistant quand `updated` est inchangé. Rejeter les observations non datées, désordonnées ou non numériques en indiquant le motif. Conserver les valeurs brutes séparément des positions dessinées. Ne jamais utiliser un point déjà recadré à l’écran pour reconstruire le contour.

### Suivi et interruptions

- Attendre trois observations consécutives d’une même cible unique avant de démarrer le segment.
- Suspendre dès qu’une seconde cible rend l’association ambiguë. En cas de changement d’identifiant, demander confirmation avant de repartir sur un nouveau segment.
- Marquer les pertes de suivi, les pauses, les déconnexions et le passage de la carte en arrière-plan. Ne pas relier automatiquement deux segments ambigus.
- Si l’appareil, la hauteur, le montage ou l’inversion des coordonnées change, interrompre la session et demander un nouveau parcours.
- Afficher la trajectoire, les échantillons écartés et les ruptures dans une couche SVG distincte. Préserver le zoom, le recadrage, les unités et l’édition de #11.

### Export et confidentialité

Conserver la session en mémoire uniquement. Ne pas écrire les trajectoires dans Recorder, le stockage du navigateur, les journaux ou la télémétrie. Effacer la session à l’annulation ou la fermeture. Avertir avant de quitter quand des observations n’ont pas été exportées.

Proposer un export JSON local volontaire, versionné avec `schema_version: 1`. Inclure les dimensions de grille, le montage générique, les temps relatifs, tours, segments, coordonnées et motifs de rejet. Exclure les dates absolues, noms de pièce, identifiants HA, numéros de série et identifiants natifs de cible. Prévoir un lecteur hors ligne validant ce format et refusant les données invalides.

Les trajectoires restent privées même après retrait des identifiants. Exclure `walk-map-private/` et `*.walk-map.private.json` de Git. Les jeux de tests publiés seront générés artificiellement. La PR doit permettre d’enregistrer puis de rejouer plusieurs tours sans connexion à une instance réelle.

## 5. Validation obligatoire du repère

La carte de #11 place le symbole du capteur dans un coin mais continue de projeter les cibles autour de l’axe central avec `AHEAD_COL - x / CELL_CM`. Cette différence ne suffit pas à prouver une erreur. Vérifier le repère natif avant de déplacer, tourner ou inverser les trajectoires.

Utiliser `cell_from_position` de #10 comme référence logicielle. Vérifier séparément la réalité physique. Les coordonnées hors domaine doivent être rejetées avant la limitation aux bords appliquée pour l’affichage. Couvrir les valeurs négatives, les égalités sur les frontières et les différences d’arrondi Python/JavaScript.

### Recette par montage

Relever au minimum cinq positions connues, dont une près du radar, deux sur son axe à des distances différentes et une près de chaque mur latéral. Ajouter le coin opposé si accessible. Mesurer les positions depuis le capteur, marquer les cases attendues indépendamment du logiciel puis comparer les coordonnées brutes, les cellules Python et la projection de la carte.

Exiger une correspondance exacte entre les conversions logicielles sur les vecteurs synthétiques. Sur les relevés physiques, exiger un écart médian d’au plus une cellule, mesuré par le maximum des écarts absolus de ligne et de colonne. Vérifier qu’aucun axe ne présente un décalage médian signé supérieur à une cellule en valeur absolue. Toute rotation ou inversion inexpliquée bloque l’écriture.

| Montage | Périmètre initial |
|---|---|
| Mural | Écriture après validation propre à ce montage |
| Angle gauche | Écriture après validation propre à ce montage |
| Angle droit | Validation indépendante du côté gauche |
| Plafond | Acquisition et diagnostic uniquement |

Publier uniquement les conclusions agrégées de la recette. Une liste explicite de montages validés, vide par défaut, doit conditionner le bouton et l’action Python. Refuser les montages inconnus ou incohérents avec le radar. Le plafond conserve la vue existante de 16 lignes, correspondant aux lignes natives 2 à 17. Ses coordonnées signées nécessitent une validation ultérieure. Aucun réglage propre à une habitation ne doit être inscrit dans le code.

## 6. PR fonctionnelle 2 — Reconstruction et prévisualisation

Branche `feat/walk-map-geometry`. Aucune écriture sur le radar. Les paramètres suivants sont des valeurs initiales à éprouver sur les essais privés.

| Paramètre | Valeur initiale |
|---|---:|
| Filtre médian par axe | 3 observations |
| Vitesse maximale admise | 2 m/s |
| Interruption interpolable | 1,5 s maximum |
| Distance interpolable | 1 m maximum |
| Durée minimale par tour | 10 s |
| Distance de fermeture automatique | 75 cm maximum |
| Tolérance de simplification Douglas-Peucker | 20 cm |

### Géométrie

1. Séparer les tours et les segments. Écarter les sauts incohérents en tenant compte du temps réel entre observations. Ne jamais lisser à travers une rupture.
2. Appliquer le filtre médian et interpoler linéairement les petits manques seulement si les deux limites de durée et de distance sont respectées, avec la même cible et sans ambiguïté.
3. Simplifier la polyligne en gardant l’ordre temporel. Préserver les renfoncements des pièces en L. Éviter l’enveloppe convexe globale.
4. Vérifier la durée, la présence d’au moins trois sommets distincts non alignés, le retour au départ et l’absence d’intersection entre segments non adjacents. Fermer automatiquement seulement si la distance le permet et si le segment de fermeture reste valide.
5. Signaler les parcours ouverts, croisements, trous et ruptures majeures. Permettre de compléter ou de recommencer. Une correction manuelle des cellules doit être validée explicitement avant utilisation d’un contour ambigu.
6. Compenser la distance aux murs en proposant trois marges, **Précis** 0 cm, **Standard** 25 cm par défaut et **Large** 50 cm. Recalculer la prévisualisation à chaque changement.

### Grille et fusion

Travailler dans le repère natif de 16 colonnes et 20 lignes de 50 cm. Une cellule est retenue si son centre est dans le polygone ou sur sa frontière, ou si sa distance euclidienne minimale à un segment du périmètre est inférieure ou égale à la marge choisie. Le simple contact d’un coin de cellule ne suffit pas. Ne jamais créer de cellule hors grille.

Rasteriser chaque tour fermé séparément. Donner une voix par tour, quelle que soit sa durée. Retenir la majorité stricte. Signaler tout désaccord, demander une décision pour chaque égalité et exclure les tours invalides du vote. Un parcours complémentaire ouvert peut guider une correction manuelle sans voter.

| Couleur et symbole | Signification |
|---|---|
| Vert, trait continu | Trajectoire observée |
| Bleu, surface pleine | Surface proposée |
| Orange, hachures | Bordure incertaine |
| Gris, fond atténué | Surface exclue |
| Rouge, trait interrompu | Perte de suivi ou incohérence |

Afficher le nombre de cellules ajoutées et retirées. Signaler les intersections avec les zones existantes qui sortiraient de la surface surveillée. Réutiliser les outils de dessin et préserver les autres régions, les zones matérielles et les zones logicielles. Avertir avant tout recalcul qui effacerait des corrections manuelles.

## 7. PR fonctionnelle 3 — Écriture sécurisée et restauration

Branche `feat/walk-map-apply`. Cette PR dépend des résultats de validation du repère.

### Actions Home Assistant

La lecture interne de #10 tolère des échecs de lecture. Walk & Map doit obtenir une réponse fraîche et vérifiable. Ajouter deux actions avec réponse dans le domaine `aqara_fp400` et conserver les actions existantes.

| Action | Entrées | Résultat |
|---|---|---|
| `read_monitoring` | `device_id` | Cellules actives canoniques et empreinte SHA-256 du masque natif lu |
| `apply_monitoring` | `device_id`, `expected_sha256`, et soit `cells`, soit `restore_previous: true` | Statut, empreinte confirmée si disponible et erreur explicite en cas d’échec |

Au début du parcours, lire le masque initial. L’empreinte de cette lecture accompagne la demande d’application. Refuser toute confusion entre une donnée manquante et un masque valide dont les 40 octets valent zéro. Pour `monitoring`, ces octets nuls désignent **320 cellules surveillées**. Une liste vide envoyée à l’ancien service rétablit aussi la grille entière. Les nouvelles actions doivent donc rejeter une proposition vide ou une sauvegarde décodée vide.

### Séquence d’application

1. Vérifier appareil, montage autorisé, hauteur et état d’apprentissage. Bloquer les opérations en cours, les tracés non résolus et les cellules invalides. Accepter uniquement des couples entiers uniques dans les limites de la grille.
2. Acquérir un verrou par appareil commun aux services qui modifient la région, y compris les actions existantes de modification et d’effacement. Refuser toute nouvelle écriture pendant une vérification encore active.
3. Lire l’attribut Matter directement. Refuser toute réponse manquante, illisible, de longueur différente de 40 octets ou décodée sans cellule active. Comparer à l’empreinte initiale. En cas de divergence, interrompre et demander une nouvelle prévisualisation.
4. Enregistrer durablement le masque confirmé et son empreinte dans le stockage privé de l’intégration, par appareil. Conserver la sauvegarde précédente jusqu’à validation de l’opération. En cas d’échec de sauvegarde, ne rien écrire sur le radar.
5. Relire le masque sous verrou juste avant l’écriture et vérifier de nouveau son empreinte. Si la proposition est identique, terminer sans écriture ni perte du point de restauration précédent.
6. Encoder côté Python uniquement. Utiliser le cluster `0x115FFC0A`, attribut `20`, masque de 40 octets. Les bits positionnés indiquent les exclusions. La carte transmet toujours les cellules surveillées.
7. Réutiliser la vérification progressive existante avec des attentes de 0,5, 1, 1,5, 2 et 3 secondes. Rendre sa conclusion accessible à l’action et maintenir le verrou jusqu’au résultat. Confirmer le succès uniquement si la réponse fraîche correspond exactement au masque demandé.
8. Présenter distinctement une écriture rejetée, un masque différent, une relecture impossible et un conflit concurrent. Un état local optimiste ou une requête acceptée ne suffit jamais à confirmer la sauvegarde.

Un contrôleur externe peut encore intervenir entre lecture et écriture. Le verrou protège les opérations locales. La vérification finale reste indispensable.

### Restauration et abandon

**Restaurer** exige une demande explicite, une sauvegarde valide pour le même appareil et une nouvelle lecture du masque courant. Utiliser le même verrou, le même contrôle d’empreinte et la même vérification finale. En cas d’état inconnu, conserver le point de restauration et demander une nouvelle lecture. Ne jamais restaurer à l’aveugle.

Une déconnexion avant confirmation ne doit déclencher aucune écriture. Une opération déjà demandée doit terminer sa vérification côté serveur même si la carte se ferme. Lors de la réouverture, réconcilier toute opération interrompue avec la valeur physique avant d’autoriser une autre modification.

Si la grille initiale est restreinte, avertir que les positions extérieures peuvent manquer. Pour cette version, la remise à pleine surface reste une opération manuelle séparée. Aucun élargissement automatique pour démarrer la marche.

## 8. Organisation du code et tests reproductibles

Livrer un seul module navigateur, `custom_components/aqara_fp400/www/aqara-fp400-zone-card.js`. Séparer quatre responsabilités.

| Composant | Responsabilité |
|---|---|
| `WalkRecorder` | Acquisition, identifiants, temps et segmentation |
| `WalkGeometry` | Filtrage, contours, intersections et distances |
| `WalkGrid` | Projection, rasterisation, fusion et comparaison de masques |
| `WalkController` | Cycle de vie, interface et appels de services |

Exporter les fonctions pures directement depuis le module livré. Isoler aussi la déclaration de la classe qui étend `HTMLElement`, les accès à `window` et l’enregistrement dans `customElements` derrière une garde de disponibilité du DOM. Protéger uniquement l’appel final à `define` laisserait échouer l’import Node.js.

Ajouter un `package.json` privé avec `"type": "module"`. Utiliser Node.js 22 et son moteur natif de tests. Les tests importent les exports nommés du module livré. Aucun duplicata de la géométrie ni bibliothèque d’exécution supplémentaire.

Depuis la racine du dépôt, avec les dépendances de test Home Assistant installées dans un environnement Python compatible, exécuter :

```bash
node --test tests/walk-map.test.mjs
python3 -m pytest tests/
```

Configurer GitHub Actions avec lecture seule du contenu, actions épinglées par SHA et environnement de test reproductible. Documenter les versions Python et Home Assistant effectivement utilisées lors de la première PR. Exécuter également un test navigateur Chromium sur données simulées aux largeurs de 390 et 1100 pixels. Tester le tactile, le recadrage, les unités, les vues plafond existantes et l’édition des zones de #11.

### Matrice d’acceptation

| Scénario synthétique | Résultat attendu |
|---|---|
| Rectangle et pièce en L | Masques attendus cellule par cellule, renfoncement préservé |
| Centre sur la frontière, coin seul en contact | Centre inclus, coin seul insuffisant à marge nulle |
| Même parcours inversé ou répété | Résultat identique |
| Tours divergents ou ex æquo | Désaccords visibles et décision requise pour les égalités |
| Personne immobile ou contour croisé | Aucun contour applicable sans correction |
| Plusieurs personnes ou nouvel identifiant | Suspension ou reprise explicite |
| Cible fantôme isolée | Aucun agrandissement injustifié |
| Perte prolongée ou déconnexion | Rupture visible sans raccord automatique |
| Point hors grille | Rejet sans projection sur une bordure |
| Montage plafond ou non validé | Écriture Walk & Map désactivée |
| Masque absent, tronqué ou vide après décodage | Écriture bloquée |
| Masque natif de 40 octets nuls | 320 cellules actives, aller-retour exact |
| Modification concurrente | Abandon et relecture |
| Rejet Matter ou relecture impossible | Aucun faux succès |
| Fermeture avant validation | Zéro écriture |
| Fermeture après confirmation | Vérification poursuivie côté serveur |
| Restauration et redémarrage | Masque relu identique au masque attendu |
| Autres zones et services existants | Aucune modification ni régression |

## 9. Validation terrain et livraison

Comparer successivement la grille complète, une surface dessinée manuellement et la surface assistée. Garder les mêmes réglages et répéter les mêmes passages, périodes de pièce vide et périodes assises. Consigner les durées, le nombre de passages, les faux épisodes de présence, le temps de présence erronée à vide, les pertes de suivi et les erreurs aux entrées. Documenter toute limite de couverture. Ne publier que les résultats agrégés.

Après application, contrôler la persistance du masque lors d’un redémarrage du radar effectué dans une fenêtre autorisée. Réaliser séparément l’apprentissage du fond dans une pièce vide. Ne jamais le lancer à la fin de la marche sans intervention de l’utilisateur.

| Jalon | Condition de passage |
|---|---|
| Documentation | PR française sur le fond, description anglaise, dépôt cible vérifié |
| Socle | #9 puis #10 puis #11 revues, intégrées et testées |
| PR 1 | Acquisition, export et rejeu privés validés sans écriture |
| Calibration | Repères vérifiés par montage et résultats agrégés consignés |
| PR 2 | Contours, tests synthétiques et prévisualisation validés sans écriture |
| PR 3 | Concurrence, sauvegarde, application, relecture et restauration testées |
| Release dédiée | Recette terrain terminée et retour arrière documenté |

Chaque PR décrit ses résultats, ses limites et sa procédure de retour arrière. En cas de problème après application, restaurer et vérifier le masque avant de revenir à une version de carte ou d’intégration qui ne permettrait plus cette opération. Aucun déploiement automatique.
