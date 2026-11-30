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
- App expéditeur, envoi en masse (Coller une liste, Contacts, Liste d'envoi, Vérifier et
  envoyer, Colis en attente) : PR 98. Choix du porteur dans `DECISIONS.md` (écran à part pour
  les colis en attente, lien de 72 h, texte du paiement d'un colis qui attend son point, « Qui
  paie » gardé) ; écarts gardés dans `INVENTAIRE.md`.
- App expéditeur, portefeuille, demander l'adresse, supprimer le compte, service client (commun
  avec le livreur) : PR 99. Choix du porteur et textes validés du solde restant dans
  `DECISIONS.md` ; écarts gardés dans `INVENTAIRE.md`.

Utile pour les lots suivants (appris au lot C) :

- Composants communs des écrans d'argent dans `tara_ui/components/money.dart` : carte de solde
  inclinée (`MoneyCard`), pavé « Autre montant » (`showAmountSheet`), bouton qui se remplit
  puis passe au vert (`MoneyActionButton`), encadré vert (`DoneBox`), fond (`moneyBlobs`).
  À réutiliser pour les écrans Recharger et Retirer de l'expéditeur.
- Sous Windows : les captures de référence sont faites sous **Linux** (comme la CI) ; sous
  Windows elles diffèrent toutes un peu (flous, polices). Les produire dans Docker avec le
  script décrit dans `tools/design/README.md`, jamais avec `--update-goldens` sous Windows.

Utile pour les lots suivants (appris à l'envoi en masse) :

- En-tête des maquettes (retour carré, titre 18, sous-titre, action à droite) :
  `tara_ui/components/title_bar.dart` (`TitleBar`). Champ à libellé dans la case :
  `BoxedField` (`inputs.dart`), aussi pour un choix à toucher (« Payer avec »).
- Le signe « ✓ » manque aux polices de l'app : mettre une icône (`TaraIcons.check`).
- Pas de police à chasse fixe dans l'app : chiffres alignés avec `TaraText.tabular`.
- Images des maquettes sous Windows : si Playwright ne télécharge pas Chromium, lancer
  `photo.cjs` avec Edge (`chromium.launch({ channel: 'msedge' })`).

Utile pour les lots suivants (appris à la PR 99) :

- Une feuille du bas n'apparaît pas dans la capture `capture` (posée sous le MaterialApp) :
  capturer `find.byType(Navigator).first`, qui prend tout l'écran, feuille comprise.
- Une feuille qui doit suivre l'état de l'écran : `ValueNotifier` incrémenté dans un
  `setState` redéfini (voir `wallet_screen.dart`, `_openSheet`).
- Numéro du service client dans les tests de l'expéditeur : `supportPhoneConfig`
  (`test/helpers/fake_config.dart`). Demandes d'exemple : `sampleTicket` (`tara_test`).
- Montants : l'espace avant « F » est insécable (` `) ; une espace normale fait échouer
  les tests qui cherchent le texte exact.

---

## 1. App livreur : Fermer le compte, Gain, Noter (écarts relevés au lot C)

Écarts détaillés dans `INVENTAIRE.md` (section « comparés au lot C »). Même méthode que les lots
A, B, C et que la PR 99 ; captures sous Linux (`tools/design/captures-linux.sh`).

- **Fermer le compte** (`account/close_account_screen.dart`, capture `16_fermer_compte`) : 3
  contrôles cochés puis l'encadré « pièces effacées ». Solde sous le minimum de retrait : décision
  du 30/11 (`DECISIONS.md`), aucune règle d'argent nouvelle, réglé plus tard par un autre
  agrégateur. **Texte validé par le porteur le 30/11** : quand le solde est sous le minimum, ne
  plus dire « retirez-les d'abord » mais « appelez le service client pour les récupérer ».
  Modèle : l'écran Supprimer le compte de l'expéditeur (PR 99, `deleteAccountSmallBalance` et
  le lien « Appeler le service client » sous l'encadré, numéro tiré de la configuration).
- **Gain** (`home/course_done_screen.dart`, `17_course_livree`) : détail course + prime
  d'approche, phrase de l'objectif du jour ; textes seulement.
- **Noter** : écran absent. Le faire seulement si le porteur le veut : les pastilles (Colis prêt
  à temps…) demandent d'étendre `POST /rider/orders/:id/rating` (aujourd'hui `{score}` seul),
  donc `docs/API.md` et `openapi.json`.
- **Support** : fait à la PR 99 avec l'expéditeur (écran commun `tara_ui`, capture
  `18_service_client`).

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
- **Capture « 02 code » instable** (relevé à la PR 98, cause trouvée à la PR 99) : sous Linux,
  une à quatre variantes de `screens_onboarding_golden_test.dart` « 02 code » diffèrent de moins
  de 1 % d'un lancement à l'autre (déjà sur `main`). Cause : dans
  `apps/client/lib/features/auth/code_screen.dart`, le compte à rebours « Renvoyer dans 0:41 »
  se calcule avec `DateTime.now()` (heure réelle de la machine) alors que le test avance un
  temps simulé : la capture montre 0:42, 0:41 ou 0:40 selon la vitesse de la machine.
  **Aucun effet pour les utilisateurs** (sur un téléphone, le temps réel est le bon) ; seul
  inconvénient : un faux échec à chaque lancement des tests, qui peut cacher un vrai problème
  sur cet écran. Correction (petite, sans changer l'écran) : remplacer `DateTime.now()` par
  `clock.now()` (paquet `clock`, déjà dans `pubspec.lock`, à déclarer dans `pubspec.yaml`),
  que les tests Flutter font avancer avec le temps simulé ; puis refaire les captures
  `02_code` sous Linux (elles montreront 0:39) et vérifier deux lancements de suite. Même
  vérification dans l'app livreur (`apps/rider/lib/features/auth/code_screen.dart`).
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
