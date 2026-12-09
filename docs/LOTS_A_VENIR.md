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

- **R12 « Voitures et utilitaires »** (PR 119) : « Mon véhicule », pièces selon le véhicule,
  choix « Véhicule » de l'expéditeur, renfort voiture au prix moto, grilles en pause. Reste
  possible plus tard : le choix du véhicule pour un envoi de plusieurs colis (aujourd'hui une
  livraison seule), un pictogramme par véhicule sur la carte du back-office (texte
  aujourd'hui), une maquette pour le choix du véhicule.

- Mises à jour de paquets (Dependabot, PR 100 à 102) : reprises dans la PR 108 ; méthode pour
  les prochaines vagues ci-dessous.
- **R1, R2, R3 « Argent et courses bloquées »** (PR 114) : remise toujours avec le code (renvoi
  par SMS 3 fois au plus, « Livraison impossible » après 10 min sur place pour absent,
  injoignable, adresse introuvable), argent mis de côté rendu dès que la course finit sans
  remise, message « solde insuffisant » partout. Bon à savoir pour la suite :
  - la raison d'un paiement refusé est rangée dans `payments.failure_code` (`INSUFFICIENT_FUNDS`,
    `OPERATOR_REFUSED`, `DECLINED`, `EXPIRED`, `UNKNOWN`) ; pour Sebpay, elle est déduite du
    texte renvoyé (`failureCodeOf`, `payments.service.ts`). Texte vu sur le tableau de bord
    Sebpay : « Refusée par l'opérateur (solde insuffisant, code incorrect ou validation
    refusée) » → `OPERATOR_REFUSED`. **À vérifier au prochain refus réel** : le journal du
    serveur (`Sebpay … Opération refusée : raison … ; champs reçus : …`) dit dans quel champ
    Sebpay envoie cette raison ; si la raison est « absente », ajouter ce champ à `reasonOf`
    (`sebpay.provider.ts`) ;
  - l'argent mis de côté suit les étapes dans `rider-balance.service.ts` (`onTransition`,
    `onFailureDecision`) ; une migration a réparé une seule fois les montants restés bloqués ;
  - plus tard, une fois WhatsApp branché : envoyer aussi le code de livraison par WhatsApp
    (repli SMS comme pour le code de connexion, PR 78).
- **Contrôles GitHub au vert** (PR 115) : `pnpm audit` passait au rouge (failles de `engine.io`,
  `ws`, `cross-spawn`, dépendances indirectes) et gitleaks signalait deux fausses alertes (clé
  Firebase publique de l'app expéditeur, faux code des tests). Corrigé par `overrides` dans
  `pnpm-workspace.yaml` et exceptions dans `.gitleaks.toml`. À la prochaine alerte d'audit :
  même méthode (version corrigée dans la même version majeure), puis tests complets. Les
  contrôles GitHub tournent de nouveau (minutes du mois remises à zéro) ; s'ils s'arrêtent
  faute de minutes, le dire au porteur. Pour économiser (décision du 08/12) : contrôles sur la
  PR seulement, pas de second passage sur `main`, APK et contrôle de leur poids (25 Mo / 32 Mo)
  sur demande seulement (« Run workflow » de `rider.yml` / `client.yml`) : **le lancer avant
  une publication sur Google Play**.

### Mises à jour de paquets (à refaire à chaque vague de Dependabot)

Dependabot ouvre des demandes de fusion (« Bump … ») sur `apps/rider`, `apps/client` (Flutter)
et les paquets npm (groupes « production » et « developpement »). **Ne jamais les fusionner
telles quelles** : leurs branches partent d'un vieux `main` (un `git diff main <branche>`
montrerait le retrait du travail fusionné depuis).

1. Pour chaque demande : lister les fichiers (`gh api repos/ulaihub/tara-platform/pulls/N/files`),
   expliquer au porteur en français simple ce qui change, à quoi ça sert, le risque (premier
   chiffre de version qui change = gros changement). Recommander, attendre son accord.
2. Une branche depuis `main` à jour. Lancer d'abord les tests sur `main` pour savoir quels
   échecs existaient déjà.
3. Reporter **seulement les numéros de version** dans les `package.json` (petit script), puis
   `pnpm install` qui refait `pnpm-lock.yaml`. Côté Flutter, appliquer le seul commit de
   Dependabot (`git diff <commit>~1 <commit> -- apps/rider | git apply`) ou `flutter pub upgrade`.
4. Vérifier : `pnpm infra:up`, `pnpm db:deploy` (base vide sinon), `pnpm --filter @tara/api
generate`, tests du serveur, `test:db`, back-office, page web, `pnpm lint`, `pnpm typecheck`,
   `pnpm build`, `pnpm --filter @tara/api openapi` ; `flutter test` des apps touchées.
   **Flutter : ne jamais reprendre le `pubspec.lock` de Dependabot** (il est fait avec un autre
   Flutter et monte des paquets que le SDK impose, comme `test_api`) ; refaire le fichier avec
   Flutter 3.47.9 (celui de `infra/production/apk/Dockerfile`), puis vérifier avec
   `flutter pub get --enforce-lockfile` comme `tara apk`. Sans
   Flutter sur la machine, sur le serveur après `tara update` :
   `sudo docker build -t tara-flutter /opt/tara/src/infra/production/apk && sudo docker run --rm
-v /opt/tara/src:/src:ro -v tara_flutter_cache:/cache tara-flutter bash -c 'mkdir -p /tmp/t &&
cp -r /src/apps /src/packages /tmp/t/ && cd /tmp/t/apps/rider && flutter pub get --enforce-lockfile && flutter test'`.
5. Une mise à jour qui casse ou demande de gros changements : la retirer et la garder pour plus
   tard (dire pourquoi au porteur). Ne jamais changer une règle d'argent pour faire passer un test.
6. Après « ouvre et fusionne » : fermer les demandes de Dependabot remplacées, avec un court
   message qui renvoie à la PR du lot.

Bon à savoir : le test de base `tracking` (« le compte de l'API ne peut pas modifier un point
de trajet ») échoue en local parce que le compte `tara` possède les tables (déjà sur `main`) ;
le simulateur de 50 livreurs peut dépasser le temps si la machine est chargée : relancer seul.

- Proposer un repère (livreurs, l'équipe valide) : PR 105, sans prime (décision du 08/12).
- Repères de Douala tirés d'OpenStreetMap : PR 104 (893 lieux, aussi sur la page web). Pour
  retélécharger plus tard : le serveur de secours `maps.mail.ru/osm/tools/overpass` répond
  depuis le cloud (overpass-api.de et Geofabrik coupent la connexion) ; une requête par
  catégorie, en rectangle plutôt qu'en contour si elle dépasse le temps, puis les mêmes règles
  de nettoyage (voir `docs/historique/PR-104.md`) ; le fichier remplace
  `apps/api/prisma/data/douala-reperes-osm.json` et `tara update` ajoute les nouveaux lieux.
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
- App livreur, Fermer le compte, Gain, Noter : PR 103. Choix du porteur dans `DECISIONS.md`
  (lien « Appeler le service client », primes de la course données par le serveur, pastilles
  envoyées dans le mot pour l'équipe) ; écarts gardés dans `INVENTAIRE.md`. Capture « 02 code »
  stabilisée dans les deux apps (`clock.now()` au lieu de `DateTime.now()`).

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

Utile pour les lots suivants (appris à la PR 103) :

- Heure dans un écran : `clock.now()` (paquet `clock`), jamais `DateTime.now()` : les tests
  Flutter font avancer le temps simulé, et une capture qui montre une heure reste stable.
- Sous Windows, `pnpm --filter @tara/api test` a un échec qui ne vient pas du code :
  « Textes juridiques … copie exacte de docs/juridique ». Git y met les `.md` en fins de ligne
  Windows (`core.autocrlf`), la copie du serveur ne l'est pas. Sous Linux (CI), il passe.
- Faux portefeuille d'un test livreur : donner `withdrawalMinimum: 30000` (le vrai serveur
  l'envoie), sinon l'écran prend le cas « sans minimum ».
- Sous Windows, Flutter se lance depuis PowerShell (dans Git Bash, la commande de puro ne se
  trouve pas).
- Sous Windows, si les tests du serveur avec base échouent tous avec « Authentication
  failed » : un PostgreSQL installé sur Windows (service démarré avec l'ordinateur) écoute sur
  le même port 5432 que la base Docker de Tara et prend les connexions. L'arrêter (Services
  Windows) avant `pnpm --filter @tara/api test:db`.
  Ensuite, 2 échecs restent propres à Windows (déjà sur `main` au 04/12) :
  `finance-reports` (accents du relevé PDF) et `tracking` (droits de la base locale) ; à
  vérifier sous Linux quand la CI sera rechargée.

---

## 1. Lots qui ne dépendent pas du porteur (ordre fixé le 09/12)

Les remarques des essais (R1 à R12) sont toutes traitées (PR 110 à 122). Le porteur traite les
lots ci-dessous **dans cet ordre, une conversation par lot**. Chacun suit le déroulé commun
(explication et plan, accord, tests d'abord, tous les tests, mémoire, « ouvre et fusionne »).

### L1 · Réparer le test « le compte de l'API ne peut pas modifier un point de trajet »

**Constat** : `apps/api/test/tracking.db-spec.ts` (vers la ligne 394) échoue sur `main` depuis
au moins la PR 118 : l'`UPDATE` sur `course_track_points` réussit au lieu d'être refusé
(« permission denied » attendu). Ce test protège le trajet enregistré des courses (litiges,
fraude) : personne, pas même l'API, ne doit pouvoir le réécrire.

**À faire :**

1. Comprendre pourquoi : chercher dans `apps/api/prisma/migrations` le `REVOKE UPDATE` (ou
   le déclencheur) sur `course_track_points`, et avec quel rôle tournent les tests (le compte
   de `DATABASE_URL` de `.env.example` est peut-être propriétaire de la table ou superutilisateur
   dans le Docker local : un propriétaire passe outre un simple `REVOKE`).
2. Dire au porteur si c'est **le test** (mauvais rôle) ou **la protection** (absente en
   production aussi) ; vérifier le rôle utilisé en production (`infra/production`,
   `docs/DEPLOIEMENT.md`) sans lire de secret.
3. Corriger au bon endroit : de préférence un **déclencheur** qui refuse `UPDATE` et `DELETE`
   sur la table (vaut même pour le propriétaire), nouvelle migration ; garder le test.
4. `docs/SECURITE.md` (nouvelle protection), `docs/ARCHITECTURE.md` si décision technique.

**Vérifier** : `pnpm --filter @tara/api test:db` entièrement au vert (hors L2), migration
appliquée sur une base vide (`pnpm db:deploy`).

### L2 · Rendre fiables deux tests qui échouent parfois

**Constat** (relevé les 09/12, PR 120 et 122) : échouent une fois sur plusieurs dans la suite
complète, passent relancés seuls :

- `test/notifications.db-spec.ts` « bascule sur SMS quand le numéro n'a pas WhatsApp » :
  3 notifications trouvées au lieu de 2 (`WHATSAPP FAILED`, `SMS SENT`) ; sans doute une autre
  notification de la même commande (envoi en tâche de fond qui arrive en retard, ou numéro
  réutilisé par un autre test). Lire les lignes en trop avant de corriger (filtrer par modèle
  de message ou attendre la fin des envois, pas d'attente fixe).
- `test/simulator.db-spec.ts` « attribue au moins 95 % des courses en moins de 2 minutes » :
  dépend de la vitesse de la machine quand toute la suite tourne. Trouver ce qui ralentit
  (horloge réelle ? attente fixe ?) ; ne **jamais** baisser le seuil de 95 % ni désactiver le test
  sans l'accord du porteur.

**Vérifier** : lancer la suite complète **trois fois de suite** au vert (jamais deux lancements
en même temps).

### L3 · Liste de recette du cahier des charges

**But** : la phase 7 (`docs/PLAN_DES_PHASES.md`) se termine quand les critères de recette de
`docs/CAHIER_DES_CHARGES.md` sont tous cochés. Faire le point **sans coder** :

1. Relever chaque critère de recette et chaque exigence non fonctionnelle du cahier des charges.
2. Pour chacun : fait (avec la PR ou le test qui le prouve), pas fait, ou dépend du porteur
   (Sebpay, Meta, avocat, Play Store…).
3. Écrire le tableau dans un nouveau `docs/RECETTE.md` (français simple), le montrer au porteur,
   et ajouter ici un lot par manque trouvé, avec le même niveau de détail.

### L4 · Mises à jour Dependabot de l'app livreur (PR 85 et 86)

Ouvertes par Dependabot : `firebase_core` 5.1.0 → 5.2.0 (PR 86) et `firebase_messaging`
17.0.1 → 17.1.0 (PR 85), `apps/rider` (notifications du téléphone). Petites versions (le premier
chiffre ne change pas). Suivre **« Mises à jour de paquets »** plus haut : expliquer au porteur,
attendre son accord, une branche depuis `main`, ne **jamais** fusionner les PR de Dependabot
telles quelles ni reprendre leur `pubspec.lock` ; regarder si l'app expéditeur utilise les mêmes
paquets (mêmes versions dans les deux apps) ; `flutter test` des deux apps ; fermer les PR 85 et
86 avec un mot qui renvoie à la nouvelle PR.

### L5 · Préparer Google Play en test fermé

**But** (phase 7) : test fermé sur Google Play (30 marchands, 40 livreurs). Préparer tout ce
qui ne dépend pas du porteur :

1. Signature « release » des deux apps pour le Play Store (clé d'envoi gardée **hors du
   dépôt**, sur le serveur, comme la clé de test actuelle ; `infra/production/apk/`), format
   `.aab` ; numéro de version qui monte à chaque envoi. `docs/DEPLOIEMENT.md` et
   `docs/SECURITE.md` (nouveau secret, emplacement seulement).
2. Textes de la fiche (titre, description courte et longue, en français) dans un nouveau
   `docs/PLAY_STORE.md`, à faire relire au porteur ; captures prises dans les captures de test.
3. Rappeler au porteur ce qui dépend de lui : compte Google Play, envoi, liste des testeurs ;
   désinstaller les APK de test avant (signature différente, `docs/DEPLOIEMENT.md`).

## 2. Décisions et réglages en attente (pas de code sans réponse)

- **Autre agrégateur de paiement** (décision du 30/11) : quand les papiers d'entreprise de Tara
  seront prêts, le porteur passera par un autre agrégateur. À ce moment : revoir le minimum de
  retrait (30 000 F chez Sebpay) et les petits soldes (fermeture de compte d'un livreur).
  Rien à coder avant son signal.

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

## 3. Plus tard (après le pilote, sur demande du porteur)

- Espace boutique sur ordinateur (envoi en masse depuis un navigateur).
- Carte en 3D dans les apps (MapLibre incliné, immeubles en relief).
- Bouton « Prime de pluie » pour le dispatch, avec plafonds.
- V2 : agences de livraison partenaires (Tara fournit la technologie).
  Y mettre aussi le **petit camion**, le **fret** et le **déménagement** (décision du 08/12) :
  par des transporteurs partenaires qui font le travail et en portent la responsabilité, Tara
  fournissant l'app, le suivi et le paiement.
