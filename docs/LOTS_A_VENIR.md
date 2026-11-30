# Lots et tâches à venir : instructions détaillées

Ce fichier dit, pour chaque lot à venir, **quoi faire, où dans le code, comment vérifier** et ce
qui attend une décision du porteur du projet. Une nouvelle conversation doit pouvoir enchaîner
sans autre explication. Les règles de travail sont dans [CLAUDE.md](../CLAUDE.md).

**À la fin de chaque lot :** retirer le lot de ce fichier (ou le marquer fait avec son numéro de
PR), ajouter ce qu'on a appris d'utile pour les lots suivants, mettre à jour « État et suite » de
`CLAUDE.md`. **Nouvelle demande du porteur :** l'ajouter ici avec le même niveau de détail.

Déroulé commun à chaque lot :

1. Branche depuis `main` à jour (`git checkout -b <thème>/<lot>`).
2. Lire les maquettes concernées (`python3 tools/design/body.py <Maquette>`) et l'inventaire.
3. Coder ; tests du serveur et des apps touchées ; captures `flutter test --update-goldens` ;
   planches `python3 tools/design/cmp.py …` (voir `tools/design/README.md`).
4. Mettre à jour les fichiers `.md` listés dans `CLAUDE.md`.
5. Montrer au porteur : ce qui change (en français simple), les planches, les résultats des tests.
   Attendre « ouvre et fusionne ».

---

## Fait

- Retour du colis sans dette : PR 94 (voir `docs/historique/PR-094.md`). Reste : relecture
  des conditions 2026-11.12 par l'avocat, adresse définitive du bureau (`OFFICE_ADDRESS` et
  conditions), modèles WhatsApp des messages du bureau.
- App livreur lot C (Recharger, Retirer, Reverser, Pièces, Profil) : PR 96 (fusionnée le 30/11). Écarts gardés et
  comparaison de Fermer le compte, Support, Gain, Noter : `INVENTAIRE.md`.

Utile pour les lots suivants (appris au lot C) :

- Composants communs des écrans d'argent dans `tara_ui/components/money.dart` : carte de solde
  inclinée (`MoneyCard`), pavé « Autre montant » (`showAmountSheet`), bouton qui se remplit
  puis passe au vert (`MoneyActionButton`), encadré vert (`DoneBox`), fond (`moneyBlobs`).
  À réutiliser pour les écrans Recharger et Retirer de l'expéditeur.
- Sous Windows : les captures de référence sont faites sous **Linux** (comme la CI) ; sous
  Windows elles diffèrent toutes un peu (flous, polices). Les produire dans Docker avec le
  script décrit dans `tools/design/README.md`, jamais avec `--update-goldens` sous Windows.

---

## 1. App expéditeur : écrans pas encore comparés

Envoi en masse (coller une liste, contacts, liste d'envoi, vérifier et envoyer, colis en
attente), portefeuille, demander l'adresse, supprimer le compte, service client. Les écarts du
premier passage sont dans `docs/design/maquettes/INVENTAIRE.md`. Faire un lot par groupe
(envoi en masse d'abord), même méthode que ci-dessus.

**Premier lot : envoi en masse** (maquettes en thème clair par défaut, version sombre = suffixe
`-Sombre` ; captures dans `apps/client/test/screens_bulk_golden_test.dart`) :

| Écran              | Maquette                  | Code (`apps/client/lib/features/`)        | Capture actuelle                  |
| ------------------ | ------------------------- | ----------------------------------------- | --------------------------------- |
| Coller une liste   | `Client-Coller-Liste`     | `bulk/paste_screen.dart` (+ `paste_parser`) | `07_coller`                       |
| Contacts           | `Client-Contacts`         | `bulk/contacts_screen.dart`               | `07_contacts`                     |
| Liste d'envoi      | `Client-Liste-Envoi`      | `bulk/bulk_screen.dart` (+ `line_editor`) | `07_liste_envoi`                  |
| Vérifier et envoyer | `Client-Verifier-Envoyer` | `bulk/bulk_send_screen.dart`              | `07_envoi`, `07_envoi_parti`      |
| Colis en attente   | `Client-Colis-Attente`    | `orders/orders_screen.dart`               | `07_commandes_en_attente`         |

- Réutiliser les composants `tara_ui` (dont `components/money.dart` pour « Payer avec » et les
  totaux) ; garder la vraie carte et les règles d'argent (frais, plafond de 100 colis, dette
  boutique 3 000 F). Si une maquette montre un autre montant ou une autre règle : demander.
- Captures sous Linux (`tools/design/captures-linux.sh client test/screens_bulk_golden_test.dart`).

---

## 1 bis. App livreur : Fermer le compte, Gain, Noter (écarts relevés au lot C)

Écarts détaillés dans `INVENTAIRE.md` (section « comparés au lot C »). Même méthode que les lots
A, B, C ; captures sous Linux (`tools/design/captures-linux.sh`).

- **Fermer le compte** (`account/close_account_screen.dart`, capture `16_fermer_compte`) : 3
  contrôles cochés puis l'encadré « pièces effacées ». Solde sous le minimum de retrait : décision
  du 30/11 (`DECISIONS.md`), aucune règle d'argent nouvelle, réglé plus tard par un autre
  agrégateur. Seul le texte change : ne plus dire « retirez-les d'abord » quand le solde est
  sous le minimum ; proposer « appelez le service client » (à faire valider par le porteur).
- **Gain** (`home/course_done_screen.dart`, `17_course_livree`) : détail course + prime
  d'approche, phrase de l'objectif du jour ; textes seulement.
- **Noter** : écran absent. Le faire seulement si le porteur le veut : les pastilles (Colis prêt
  à temps…) demandent d'étendre `POST /rider/orders/:id/rating` (aujourd'hui `{score}` seul),
  donc `docs/API.md` et `openapi.json`.
- **Support** : à faire avec l'expéditeur (écran commun `tara_ui`).

---

## 2. Repères de Douala (carrefours, ronds-points, marchés…)

- Déjà fait (PR 83) : table des repères, `GET /map/landmarks`, ajout et retrait par l'équipe dans
  le back-office (onglet « Repères »), repères en gras sur les cartes, « Près de … » sous
  l'épingle.
- Reste : **pré-remplir** la table avec les lieux connus de Douala tirés d'OpenStreetMap
  (carrefours nommés, ronds-points, marchés, églises, écoles, stations-service, pharmacies).
  Depuis le cloud, Overpass et Geofabrik coupaient la connexion : **le faire depuis l'ordinateur
  du porteur**.
- Méthode : requête Overpass sur la zone de service (tout Douala), garder les lieux nommés, écrire
  un script d'import idempotent (par identifiant OSM) qui alimente la même table ; attribution
  « © contributeurs OpenStreetMap » ; jamais de données personnelles.
- Option du porteur si OSM est trop pauvre : liste « à vérifier » confirmée par les livreurs.

---

## 3. Décisions et réglages en attente (pas de code sans réponse)

- **Autre agrégateur de paiement** (décision du 30/11) : quand les papiers d'entreprise de Tara
  seront prêts, le porteur passera par un autre agrégateur. À ce moment : revoir le minimum de
  retrait (30 000 F chez Sebpay) et les petits soldes (fermeture de compte d'un livreur).
  Rien à coder avant son signal.

- **Code de livraison en QR** : la maquette Scanner le suggère ; recommandé **non** (le code
  n'est jamais affiché car le lien de suivi peut circuler ; il reste envoyé par SMS).
- **Sebpay** (paiements, en cours) : nouvelles clés `pk_live`/`sk_live` à générer par le porteur
  (les anciennes ont été exposées), à saisir sur le serveur avec `tara config` ; déclarer l'IP du
  serveur et l'adresse de notification ; premier essai réel de 100 F (`docs/DEPLOIEMENT.md`).
- **WhatsApp (Meta)** : le porteur doit d'abord faire vérifier son compte Meta (SMS non reçu) ;
  ensuite brancher le webhook en suivant `docs/DEPLOIEMENT.md`.
- **GitHub Actions** : crédit épuisé, la CI ne démarre plus ; à recharger par le porteur. En
  attendant, lancer les tests en local avant chaque fusion.
- **Lecture automatique du SMS** (tâche ouverte) : vérifier sur un vrai téléphone, après
  `tara update` et `tara apk`, que le code se remplit seul ; sinon relever le message exact.

---

## 4. Plus tard (après le pilote, sur demande du porteur)

- Espace boutique sur ordinateur (envoi en masse depuis un navigateur).
- Carte en 3D dans les apps (MapLibre incliné, immeubles en relief).
- Bouton « Prime de pluie » pour le dispatch, avec plafonds.
- V2 : agences de livraison partenaires (Tara fournit la technologie).
