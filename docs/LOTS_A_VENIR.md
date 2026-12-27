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
  PR seulement, pas de second passage sur `main`, APK et contrôle de leur poids (25 Mo / 45 Mo)
  sur demande seulement (« Run workflow » de `rider.yml` / `client.yml`) : **le lancer avant
  une publication sur Google Play**.

- **Failles de paquets** (PR 161, 27/12) : hono, semver, minimatch ; `pnpm audit` sans alerte.
- **Sauvegardes chiffrées** (PR 162, 27/12) : `infra/production/tara` (`make_backup`, `decrypt`,
  `encrypt_old_backups`). Bon à savoir pour la suite :
  - pour essayer sans toucher à la base de développement : `TARA_HOME` vers un dossier
    provisoire (`src` : lien vers le dépôt), `COMPOSE_PROJECT_NAME` à part, et un faux `docker`
    qui neutralise le `up -d` final ; le volume `tara_s3data` a un nom fixe ;
  - pas encore vu sur le vrai serveur : installation de `age`, redémarrage après `--remplacer`.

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

## Ordre de travail : une conversation par ligne (fixé le 09/12)

Commencer chaque conversation par « Lançons le <code> ». Cocher ici à la fusion.

| N°  | Lot          | Contenu en bref                                                                                                                                           | Dépend de |
| --- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | ~~H11a~~ ✓   | Compte « Recettes Tara » : fait (PR 131) ; le porteur règle le numéro par `tara config`                                                                   | —         |
| 2   | ~~H11-1~~ ✓  | Agences en base, code d'agence à l'inscription, validation par Tara : fait (PR 132)                                                                       | —         |
| 2b  | ~~H11-1b~~ ✓ | Pièces, page « Devenir agence partenaire », deux niveaux : fait (branche `claude/h11-1b-launch-xvbr3k`)                                                   | —         |
| 3   | ~~H11-2~~ ✓  | Compte de l'agence, code PIN, recharge, retraits, part de Tara mise de côté : fait (branche `ulaihub/relaxed-heisenberg-cnl5jj`)                          | H11-1     |
| 4   | ~~H11-3~~ ✓  | Répartition : 2 min aux livreurs de l'agence, puis à tous ; plafond 150 000 F ; solde du livreur d'agence : fait (PR 135)                                 | H11-2     |
| 5   | ~~H11-4~~ ✓  | Mes livreurs (l'agence reconnaît avant Tara), attestation, alerte de solde : fait (PR 136) ; autorisations d'exercer en attente de l'avocat               | H11-3     |
| 6   | ~~H11b~~ ✓   | Tableaux de bord : « Évolution de Tara » dans Indicateurs, « Mon activité » sur `/agence` : fait (PR 137)                                                 | H11-4     |
| 7   | ~~L12~~ ✓    | Page `/confidentialite` sur la page de suivi : fait ; blancs à remplir et relecture de l'avocat avant Google Play                                         | rien      |
| 8   | ~~L11~~ ✓    | Position du livreur toutes les 60 s à l'arrêt : fait (PR 140)                                                                                             | rien      |
| 9   | ~~L6~~ ✓     | Sauvegardes 30 jours et restauration testée : fait (PR 141) ; essai trimestr. sur le serveur par le porteur                                               | rien      |
| 10  | ~~L7~~ ✓     | Plantages (Sentry), alertes en série, surveillance : fait (PR 142) ; comptes Sentry et UptimeRobot par le porteur                                         | rien      |
| 11  | ~~L8~~ ✓     | Mesures : poids contrôlé par `tara apk`, photos sous 150 Ko, fiche de mesures du téléphone : fait (PR 143) ; mesures sur un vrai téléphone par le porteur | rien      |
| 12  | ~~L9~~ ✓     | Couverture des règles importantes mesurée et imposée en CI, tests de rapprochement du soir corrigés : fait                                                | rien      |
| 13  | ~~L10~~ ✓    | Protections du téléphone : fait (PR 147) ; à allumer après Google Play (`tara config`, partie 8)                                                          | rien      |
| 14  | A1           | **Fait** (appels livreur ↔ expéditeur, coturn, trace au back-office)                                                                                      | L10       |
| 15  | ~~A2~~ ✓     | Appels gratuits avec le destinataire depuis la page de suivi : fait (PR 150)                                                                              | A1        |

**Suite proposée au porteur le 27/12 : L13 accepté et fait ; L14 à L16 en attente de son accord** (détail : « Lots proposés le
27/12 » ci-dessous) :

| N°  | Lot       | Contenu en bref                                                 | Dépend de |
| --- | --------- | --------------------------------------------------------------- | --------- |
| 16  | ~~L13~~ ✓ | Course complète en un seul test automatique (recette C1) : fait | rien      |
| 17  | L14       | Mesure du contraste des couleurs (recette N17)                  | rien      |
| 18  | L15       | Tests des cas rares de l'argent (courses, reversements)         | rien      |
| 19  | L16       | Plantages du navigateur et plantages natifs Android signalés    | rien      |

En parallèle, côté porteur : contrat « agence partenaire » chez l'avocat (avant la mise en
service de H11-2), compte Mobile Money de la société (à régler par `tara config`, partie 6), tâches de `CLAUDE.md`.

---

## Lots proposés le 27/12 (demander l'accord avant de coder)

Aucun ne change une règle d'argent. Une branche et une conversation par lot.

### ~~L13~~ fait (PR 163, 27/12)

`apps/api/test/full-course.db-spec.ts` : une course en espèces avec vente, de l'inscription du
livreur au relevé, avec le cas demandé par le porteur « solde du livreur trop bas, puis
rechargé ». Bon à savoir pour la suite :

- les montants attendus sont écrits à la main d'après `DECISIONS.md` : si le porteur change une
  règle d'argent, ce test échoue et ses constantes sont à corriger avec la règle ;
- relancer la recherche avec `runRound(order.id)`, pas `sweep()` : la base de test partagée garde
  des courses sans livreur laissées par d'autres tests ;
- pas couverts ici (testés à part) : minimum de 30 000 F de Sebpay, frais Mobile Money, agences ;
- **constat à décider par le porteur** : le livreur en ligne dont le solde est trop bas ne reçoit
  aucune proposition et rien ne lui dit pourquoi ; seul le dispatch voit la raison. Proposition :
  un message « Une course vous attend, rechargez votre solde », sans changer de règle d'argent.

### ~~Frais de l'agrégateur~~ fait (27/12)

Frais comptés deux fois corrigés, recharge du livreur à ses frais : voir `DECISIONS.md`.

### Nouveau paiement à la livraison (plan présenté le 27/12, **attendre l'accord du porteur**)

Ce qu'il veut, dit dans la conversation du 27/12 :

- la marchandise se paie **seulement par Mobile Money**, quel que soit le montant : bouton
  « Payer » sur la page de suivi (le client tape son numéro, puis son code secret) ;
- l'argent va sur les **ventes à recevoir de la boutique**, jamais chez le livreur ; la boutique
  retire quand elle veut (aujourd'hui réservé aux offres Pro et Business) ou attend 18 h ;
- le client paie tous les frais de l'agrégateur, ceux du retrait de la boutique compris ;
- les **2 % (250 F au moins)** de Tara sur la vente sont supprimés : la boutique reçoit son prix entier ;
- le solde du livreur ne sert qu'entre Tara et lui : seule la part de Tara est prise pour une
  livraison payée en espèces (600 F sur 2 000 F), plus d'avance de la marchandise ;
- le livreur est prévenu « Le client a payé, vous pouvez remettre le colis », message distinct de
  « Solde rechargé » (aucune notification de recharge aujourd'hui) ; le paiement vient **avant** la
  remise, le code de livraison après.

- retrait de la boutique **seulement après le code de livraison** (décidé le 27/12) ;
- le client paie la vente et la livraison en une somme : Tara les **sépare** (décidé le 27/12). La
  vente va à la boutique ; la livraison va au compte Tara du livreur, moins la part de Tara
  (30 %, ou 20 % en agence). Le serveur sépare déjà les deux (`postCollection`) ; à montrer sur
  deux lignes au livreur et à la boutique.

Questions ouvertes : livreur d'agence, le reste va-t-il à l'agence (règle actuelle : 80 %, moins
50 F de SMS) ou au livreur (conseil : ne pas changer) ; qui perd les frais si le client a payé et que le colis n'est pas remis ; les 6 % de Sebpay
couvrent-ils l'envoi (sinon 2,5 % en plus : supprimer les 2 % ferait perdre de l'argent à Tara) ;
Tara garde l'argent des boutiques jusqu'au retrait (avocat). Conditions à revoir : les trois.

### L14 · Contraste des couleurs (recette N17)

**But** : mesurer le contraste texte et fond (AA : 4,5 pour le texte, 3 pour le grand texte et
les icônes).

- Où : `packages/tara_ui/lib/tara_colors.dart` et `tara_theme.dart` (clair et sombre),
  `apps/tracking/src/styles.ts`, `apps/backoffice/src/app/globals.css`.
- Livrer un tableau des couples de couleurs réellement utilisés, avec captures des échecs.
- **Ne changer aucune couleur sans l'accord du porteur** (maquettes, R4 clos).

### L15 · Cas rares de l'argent

**But** : tester davantage les cas « si… sinon » de `order-finance.service.ts` et
`payouts.service.ts` (`apps/api/src/finance`), puis monter leur seuil de 75 à 80 % dans
`apps/api/vitest.config.coverage.ts`. Lire d'abord « L9 fait » plus bas : la mesure varie
d'environ 2 points, garder une marge. Des tests seulement, aucune règle changée.

### L16 · Plantages du navigateur et natifs Android

**But** : recevoir ce que la surveillance (L7) ne voit pas encore.

- Navigateur : back-office et page de suivi (`error-report.ts` de chaque app, côté serveur
  aujourd'hui). Attention à la page de suivi : moins de 200 Ko, et règles de sécurité du
  navigateur (CSP). Aucune donnée personnelle : retirer le lien de suivi des adresses.
- Android natif : `packages/tara_core/lib/monitoring/error_report.dart` ne voit que Dart. Ne pas
  ajouter `sentry_flutter` sans revoir le poids (25 Mo à télécharger).
- Utile en service seulement quand le porteur a ouvert le compte Sentry.

## 1. Lots qui ne dépendent pas du porteur (ordre fixé le 09/12)

Les remarques des essais (R1 à R12) sont toutes traitées (PR 110 à 122). L10 fait (protections du téléphone). L1 fait (PR 124), L2 fait (PR 125), L3 fait (PR 127, `docs/RECETTE.md`), L4 fait (PR 126), L5 fait (PR 128, `tara aab`, `docs/PLAY_STORE.md`). Le porteur traite les
lots ci-dessous **dans cet ordre, une conversation par lot**. Chacun suit le déroulé commun
(explication et plan, accord, tests d'abord, tous les tests, mémoire, « ouvre et fusionne »).

### ~~L7~~ fait (PR 142)

Plantages des 5 parties envoyés à Sentry sans donnée personnelle, SMS à l'équipe après 5 SMS
ou 5 paiements échoués de suite, mode d'emploi UptimeRobot (`DEPLOIEMENT.md`, « Surveillance »).
Bon à savoir pour la suite :

- L8 (poids) : aucun paquet ajouté pour Sentry, l'envoi est écrit chez nous ; ne pas ajouter
  `sentry_flutter` ni `@sentry/*` sans revoir le poids.
- Les plantages natifs Android (hors Dart) ne sont pas remontés ; le navigateur (back-office,
  page de suivi) non plus, seulement leur côté serveur. À reprendre si le pilote en montre.
- Le seuil des alertes en série est `FAILURE_STREAK_ALERT` ; les tests en base le mettent à
  100 (`vitest.config.db.ts`) pour que les paiements refusés des autres tests n'alertent pas.

### ~~L8~~ fait

`tara apk` refuse une app de plus de 25 Mo, photos réduites sous 150 Ko (`tara_core/media`),
fiche de mesures du téléphone (`RECETTE.md`, section 4). Bon à savoir pour la suite :

- La carte de la page de suivi (MapLibre, environ 480 Ko compressés) n'entre pas dans les
  200 Ko de la page : chargée après, gardée 30 jours, plafonnée par un test. À revoir si le
  porteur veut une page de suivi encore plus légère au premier passage.
- Mesures sur un vrai téléphone (ouverture, data, batterie, 2G) : au porteur.

### ~~L9~~ fait

`pnpm --filter @tara/api test:rules-coverage` (étape de la CI) : 80 % des lignes, instructions et
fonctions de `pricing`, `dispatch`, `finance`, 75 % des cas « si… sinon ». Bon à savoir pour la suite :

- Les cas « si… sinon » sont entre 80 et 86 % ; monter leur seuil à 80 % demande d'abord des
  tests de l'argent des courses (`order-finance.service.ts`) et des reversements
  (`payouts.service.ts`), sinon la CI échouera au hasard (la mesure varie d'environ 2 points).
- Les tests de rapprochement du soir : la base de test se remplit dans la journée (les
  journées vont de 23 h à 23 h UTC) ; le test « sans relevé » relisait tout le relevé du
  prestataire factice à chaque opération et finissait par dépasser 30 s. Il le lit une fois,
  et ces tests ne jugent plus que leurs propres opérations.
- Un nouveau module de règles d'argent ou de prix s'ajoute à `MODULES` dans
  `apps/api/vitest.config.coverage.ts`.

### H11 · Agences de livraison partenaires

**But** : appliquer les décisions « Agences partenaires » du 09/12 (`docs/DECISIONS.md`).
À découper en plusieurs PR :

1. ~~(H11-1)~~ fait (PR 132) : agences, code d'agence à l'inscription, correction par l'équipe.
2. ~~(H11-2)~~ fait : compte de l'agence, code PIN, recharge, retraits (1 par semaine au
   niveau 1, gelés en mode restreint), part de Tara mise de côté, aucune dette (base).
3. ~~(H11-3)~~ fait : 2 minutes réservées aux livreurs de l'agence, puis tous ; course
   restée de Tara (solde trop bas, plafond atteint) proposée tout de suite à tous ; plafond
   de 150 000 F par jour au niveau 1 ; frais en espèces de l'agence hors du solde de son
   livreur ; livreurs d'agence sur les courses Tara.
4. ~~(H11-4)~~ fait : « Mes livreurs » sur la page `/agence` (reconnaître ou refuser,
   attestation datée), validation par Tara seulement ensuite, alerte de solde bas.
   **Reste, à l'avis de l'avocat** : les autorisations d'exercer de l'agence (pièce à
   ajouter au niveau 2 ou 1 selon son avis) et le texte d'information des livreurs d'agence.
   Mettre à jour `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/SECURITE.md`, conditions et
   contrat agence (avocat). Seule la marque Tara est visible, sauf pour le destinataire (nom et
   service client de l'agence sur la page de suivi, décision du 24/12).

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
- **GitHub Actions** : la CI tourne (vérifié le 27/12, environ 15 minutes par demande de
  fusion). Si elle s'arrête faute de minutes, le dire au porteur ; tests en local avant chaque
  fusion dans tous les cas.
- **Lecture automatique du SMS** (tâche ouverte) : vérifier sur un vrai téléphone, après
  `tara update` et `tara apk`, que le code se remplit seul ; sinon relever le message exact.

---

## 3. Plus tard (après le pilote, sur demande du porteur)

- Espace boutique sur ordinateur (envoi en masse depuis un navigateur).
- Carte en 3D dans les apps (MapLibre incliné, immeubles en relief).
- Bouton « Prime de pluie » pour le dispatch, avec plafonds.
- V2 : transporteurs partenaires (voir H11 pour les agences) : y mettre le **petit camion**, le **fret** et le **déménagement** (décision du 08/12) :
  par des transporteurs partenaires qui font le travail et en portent la responsabilité, Tara
  fournissant l'app, le suivi et le paiement.
