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

- Mises à jour de paquets (Dependabot, PR 100 à 102) : reprises dans la PR 108 ; méthode pour
  les prochaines vagues ci-dessous.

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

## 1. Remarques du porteur (essais sur téléphone, 08/12)

Remarques notées une par une pendant ses essais des apps installées par `tara apk`.

### R1 · Dire clairement « solde Mobile Money insuffisant » quand un paiement échoue pour ça

**Constat** (app livreur, écran Recharger, recharge de 20 000 F) : le paiement a échoué parce
que le compte Mobile Money du livreur n'avait pas assez d'argent, mais l'app affiche seulement
« Paiement non abouti. Réessayez ou rechargez au bureau Tara. » (`topUpFailed`). Le porteur veut,
**dans toutes les apps**, un message clair quand la cause est un solde insuffisant.

**Où :**

- Serveur : `apps/api/src/payments/` . À l'échec, `payments.service.ts` (`applyStatus`) garde
  `failureReason` en texte libre (« Refusé par le payeur » par défaut, « Délai de validation
  dépassé », ou le texte d'une erreur). La notification de Sebpay (`sebpay.provider.ts`,
  `parseWebhook`) ne porte que le statut ; la relecture de la transaction (`confirmEvent`, GET
  `/collections/{id}`) peut porter une raison : **vérifier dans la documentation Sebpay** quel
  champ (et quels codes) dit « solde insuffisant » pour Orange Money et MTN MoMo. Le faux
  prestataire (`payment.provider.ts`, `decliningPhones`) écrit déjà « Solde insuffisant ».
- Ajouter une **raison codée** stable (ex. `INSUFFICIENT_FUNDS`, `DECLINED`, `EXPIRED`,
  `UNKNOWN`) au paiement (colonne Prisma + migration), remplie depuis Sebpay, et l'envoyer
  aux apps là où elles lisent le statut d'un paiement (recharge et dépôt du livreur,
  `momoFailed` à l'encaissement, paiement de l'expéditeur `trackPayFailed`, portefeuille de
  l'expéditeur ; page web de suivi si elle affiche un échec de paiement). `docs/API.md` et
  `pnpm --filter @tara/api openapi`.
- Apps : textes `topUpFailed`, `depositFailed`, `momoFailed` (`apps/rider/lib/l10n/app_fr.arb`),
  `trackPayFailed` et autres échecs de paiement (`apps/client/lib/l10n/app_fr.arb`) : un texte
  par raison, ajoutés avec `tools/arb_ins.py` puis `flutter gen-l10n`.
  Texte **validé par le porteur (08/12)** : « Solde Mobile Money insuffisant. Rechargez votre
  compte Orange Money ou MTN MoMo, puis réessayez (ou rechargez au bureau Tara). »
- Garder le message actuel quand la raison est inconnue.

**Vérifier :** tests du serveur (faux prestataire qui refuse pour solde insuffisant → raison
`INSUFFICIENT_FUNDS` dans la réponse), test de chaque écran d'échec dans les deux apps, captures.
**Aucune règle d'argent ne change** (seul le message change).

### R2 · Solde du livreur bloqué « mis de côté » sans course en cours

**Constat** (app livreur, onglet Gains) : le livreur a rechargé 1 000 F. L'app affiche « Solde
disponible 0 F » et « 1 000 F mis de côté pour vos courses en cours », alors qu'il n'a aucune
course en cours (dernière course : Babylone → Akwa, 23/11, annulée).

**Comment ça marche :** `apps/api/src/finance/rider-balance.service.ts`. Quand une course est
attribuée (`ASSIGNED`), l'argent à encaisser est mis de côté (table `rider_balance_holds`) ;
il est rendu (`releasedAt`) quand la course passe à `DELIVERED`, `RETURNED`, `CANCELLED`, ou
revient à `SEARCHING_RIDER` depuis `ASSIGNED`. Disponible = solde − mis de côté − anciennes
espèces dues.

**Pistes, à vérifier dans cet ordre :**

1. **Regarder la base du serveur** (le porteur lance, données réelles, ne rien copier dans le
   dépôt) : `docker compose --project-directory /opt/tara/src/infra/production --env-file
   /opt/tara/compose.env -f /opt/tara/src/infra/production/docker-compose.yml exec -T postgres
   psql -U tara -d tara -c "select h.created_at, h.amount, o.reference, o.status from
   rider_balance_holds h join orders o on o.id = h.order_id where h.released_at is null"`.
   Cela dit
   quelle course garde l'argent et dans quel état elle est restée.
2. **États qui ne rendent pas l'argent** : `HELD_AT_OFFICE` et `UNCLAIMED` (colis gardé au
   bureau, PR 94), `DELIVERY_FAILED`, et le retour à `SEARCHING_RIDER` depuis `PICKED_UP` ou
   `IN_DELIVERY` (seul le retour depuis `ASSIGNED` rend l'argent). Une course restée dans un de
   ces états garde l'argent pour toujours.
3. **Course annulée par une autre voie** (back-office, annulation automatique, expiration) qui
   ne passerait pas par les « hooks » de transition (`TransitionHookContext`) : chercher les
   `order.update`/`updateMany` qui changent `status` sans passer par la machine d'états.
4. **Course de test « coincée »** dans un état en cours (`ASSIGNED`, `PICKED_UP`…) jamais
   terminée : l'app ne la montre peut-être pas dans « Dernières courses ».

**À faire :** écrire d'abord un test de base (`apps/api/test/*.db-spec.ts`) qui reproduit le
cas trouvé, puis corriger la remise à disposition. Prévoir aussi une **réparation** des
montants déjà bloqués (script ou migration qui rend l'argent des courses terminées) et, dans le
back-office, peut-être un moyen pour l'équipe de voir l'argent mis de côté d'un livreur.

**Règle du porteur (08/12, dans `DECISIONS.md`) :** l'argent mis de côté est **rendu au
livreur** dès que la course n'est plus à lui : annulée, retirée parce qu'il est resté hors
ligne trop longtemps, rendue, ou non terminée pour toute autre raison. Il n'est retenu que si
le livreur a **officiellement terminé** la course (remise au client validée). Appliquer cette
règle à tous les états de la piste 2. Cas à trancher avec lui au moment du code : colis déjà
pris en main (`PICKED_UP`, `IN_DELIVERY`) puis retiré au livreur ; colis gardé au bureau.

**Lien probable avec R3 :** la course TR-7C3335, restée « livraison déclarée » sans validation
depuis plusieurs jours, est sans doute celle qui garde les 1 000 F.

**Vérifier :** `test:db` (nouveau test), puis sur le serveur le solde de ce livreur redevient
1 000 F disponibles.

### R3 · Course « Livraison déclarée » restée bloquée des jours, sans issue pour le livreur

**Constat** (app livreur, accueil) : « Course TR-7C3335 en cours · Vers le client » avec
« Reprendre ». Le livreur était resté hors ligne plusieurs jours ; la course n'a jamais été
officiellement terminée. « Reprendre » ouvre l'écran « Livraison déclarée · Le support appelle
le client pour confirmer la remise. Vous serez prévenu dès la validation. » avec seulement
« Retour à l'accueil ». Le livreur est coincé : ni validée, ni refusée, ni retirée.

**Comment ça marche :** quand le livreur déclare la remise sans le code du client, une preuve
`DeliveryProof` (`kind: DELIVERY`, `codeVerified: false`, `supportValidatorId: null`) attend
l'équipe ; la course reste `IN_DELIVERY` (`awaitingSupportValidation` dans
`rider-orders.service.ts`, écran dans `apps/rider/lib/features/home/home_flow.dart` vers la
ligne 277). L'équipe valide dans le back-office (`order-support.service.ts`, liste filtrée dans
`ops/admin-orders.service.ts` vers la ligne 185, carte `ops/live-map.service.ts`).
`dispatch/silent-rider.service.ts` retire une course au livreur silencieux, mais sans doute pas
une course qui attend la validation (à vérifier).

**Décision du porteur (08/12, dans `DECISIONS.md`) : la remise se fait toujours avec le code
du client, comme l'enlèvement.** On supprime la « livraison sans code » validée par le support.

**À faire :**

1. **App livreur** (`apps/rider/lib/features/course/delivery_screen.dart`) : retirer le lien
   « Le client n'a pas de code » (`noCodeLink`), le mode « Livraison sans code » (`noCodeTitle`,
   `noCodeBody`) et l'écran « Livraison déclarée » (`awaitingSupportTitle`,
   `home_flow.dart` vers la ligne 277). À la place, si le client n'a pas le code : bouton
   **« Renvoyer le code au client par SMS »** (le renvoi existe déjà pour la page web, PR 88 :
   réutiliser la même route ou en ajouter une pour le livreur, 3 renvois au plus),
   puis, en dernier recours, « Livraison impossible » (retour du colis, PR 90 / PR 94).
   Garder l'envoi hors ligne (`pending_actions_screen.dart`) seulement avec le code.
2. **Serveur** (`apps/api/src/rider-app/`) : rendre `deliveryCode` **obligatoire** pour la
   remise (`rider-app.schemas.ts`, `Code4.optional()` vers la ligne 65) ; refuser une remise sans
   code. Retirer ou garder en lecture seule la validation par le support
   (`order-support.service.ts`, `awaitingValidation`, `SUPPORT_VALIDATION_LIMIT`) et sa liste au
   back-office (`ops/admin-orders.service.ts` vers la ligne 185, `ops/live-map.service.ts`).
   `docs/API.md`, `pnpm --filter @tara/api openapi`, `docs/SECURITE.md` si besoin.
3. **Courses déjà en attente** (dont TR-7C3335) : l'équipe les règle une dernière fois dans le
   back-office (valider ou refuser) avant la mise en ligne ; sinon prévoir qu'elles repassent
   en « Vers le client » pour que le livreur tape le code.
4. **Textes** : conditions et aide qui parlent de la livraison sans code (`docs/juridique/`,
   service client) : à mettre à jour, puis relecture par l'avocat.

**Précisions validées par le porteur (08/12) :**

- « Renvoyer le code par SMS » : **3 renvois au plus par course** (compter côté serveur).
- « Appeler le client » sur le même écran (appel normal du téléphone).
- « Livraison impossible » : visible seulement **après 10 minutes d'attente sur place**
  (compter depuis l'arrivée chez le client, position GPS proche du point de livraison) ; retour
  du colis selon les règles existantes, argent mis de côté rendu (R2).
- Plus tard, une fois WhatsApp branché : envoyer aussi le code par WhatsApp (repli SMS déjà
  prévu pour le code de connexion, PR 78).

**Vérifier :** tests du serveur (remise sans code refusée ; renvoi du code limité), tests et
captures de l'écran de remise dans l'app livreur, `INVENTAIRE.md` (écart avec la maquette si
elle montre « Le client n'a pas de code »). Règle d'argent : celle de R2 (rien d'autre).

### R4 · Écrans de l'app livreur pas encore retouchés (à vérifier un par un)

**Constat** : le porteur trouve que plusieurs écrans de l'app livreur n'ont pas le style de la
refonte. Exemple montré : **Profil › Contact d'urgence** (`account/emergency_contact_screen.dart`) :
titre, encadré et deux champs sur un grand fond vide, bouton en bas ; aucune maquette ne le
dessine. Il en a vu d'autres sans les nommer.

**Écrans de l'app livreur sans maquette** (pistes, `apps/rider/lib/features/`) : Contact
d'urgence, Ma moto (`account/vehicle_screen.dart`), Code secret (`common/pin.dart`), Langue et
sons, Catalogue (`catalog/catalog_screen.dart`), discussion d'une course (`course/order_chat.dart`),
écrans d'attente et d'état (`common/splash_screen.dart`, `common/status_screen.dart`), aide à
l'adresse (`course/address_help.dart`), Refuser le colis (`course/refuse_parcel_screen.dart`),
dépôt au bureau (`11_depot_bureau`, PR 94). Les écrans avec maquette sont listés dans
`docs/design/maquettes/INVENTAIRE.md` (lots A, B, C, PR 103).

**À faire :**

1. **Faire la liste exacte** : ouvrir chaque écran de l'app (captures `flutter test` sous Linux,
   dossiers `apps/rider/test/goldens/`), relever ceux qui n'ont pas de capture ou dont le style
   détonne (en-tête `TitleBar`, champs `BoxedField`, cartes en verre, fond `moneyBlobs`, voir
   « Utile pour les lots suivants » plus haut). Faire **une planche** de tous ces écrans et la
   montrer au porteur : il coche ceux à refaire.
2. **Refaire dans le style de la refonte**, sans maquette, comme « Proposer un repère » (PR 105)
   et le retour sans dette (PR 94) : en-tête de maquette, champs à libellé dans la case, cartes
   en verre, fond décoré ; Contact d'urgence : expliquer à quoi il sert (texte actuel gardé),
   choisir le contact dans le répertoire du téléphone si possible, rappel du contact enregistré.
3. Captures (`flutter test --update-goldens` sous Linux), `INVENTAIRE.md` (écrans « sans
   maquette » refaits), aucun changement du serveur ni de règle d'argent.

**Question au porteur avant de coder :** quels autres écrans a-t-il remarqués ? (sinon, la
planche du point 1 sert à choisir.)

### R5 · App expéditeur : « Recharger », « Retirer » et « Recevoir » du portefeuille semblent ne rien faire

**Constat** (app expéditeur, onglet Portefeuille, compte boutique : cartes « Ventes à recevoir »
et « Solde Tara », solde masqué) : un appui sur les ronds « Recharger » et « Retirer » ne semble
rien ouvrir. À préciser avec le porteur : rien du tout, ou une feuille qui s'ouvre puis se
ferme, ou un écran qui reste vide ?

**Comment ça marche :** `apps/client/lib/features/wallet/wallet_screen.dart`. Les ronds (vers
la ligne 468) appellent `_openTopUp` et `_openWithdraw` (ou `_openBalance` si le retrait n'est
pas encore possible, solde sous 30 370 F) ; tout passe par une feuille du bas (`_openSheet`,
`showModalBottomSheet` avec `UncontrolledProviderScope` et un `ValueNotifier`, PR 99). Retirer
demande d'abord le code secret si le solde est masqué (`balanceVisibilityProvider`).

**Ajout du porteur :** vérifier aussi **« Recevoir »** (carte « Ventes à recevoir ») et ce qui
suit (verser maintenant, etc.). « Réserve » marche (« Réserve enregistrée » s'affiche) : elle
ouvre sa propre feuille (`_changeReserve`, vers la ligne 1351), pas `_openSheet`. Les trois
boutons en panne passent tous par `_openSheet` (« Recevoir » : `_openSheet(shop: true)` vers la
ligne 454).

**Pistes :**

0. **Piste la plus probable** : `_openSheet` commence par `if (_sheetContext != null) return;`.
   Si `_sheetContext` reste rempli (feuille fermée autrement que prévu, changement d'onglet
   pendant qu'elle est ouverte, erreur avant `_sheetContext = null`), **toutes** les ouvertures
   suivantes sont ignorées sans rien dire. Écrire un test qui reproduit (ouvrir, fermer par
   glissement ou retour Android, changer d'onglet, rouvrir) puis remettre `_sheetContext` à
   `null` dans un `finally` et à la fermeture de la feuille (`whenComplete`).
1. La feuille s'ouvre derrière la barre d'onglets en pilule ou hors de l'écran (feuille dans
   le `Navigator` de l'onglet et non de l'app : essayer `useRootNavigator: true`).
2. Erreur pendant la construction de la feuille (portefeuille encore en chargement, valeur
   nulle) qui n'apparaît pas en mode « release » : lancer l'app en mode debug ou lire les
   journaux (`flutter logs` / `adb logcat`) en touchant les boutons.
3. Le test des captures (PR 99) ouvre la feuille avec `find.byType(Navigator).first` : vérifier
   qu'un test **touche vraiment** les ronds de l'écran Portefeuille d'un compte boutique et
   attend la feuille ; sinon en écrire un qui échoue d'abord.
4. Vérifier aussi dans l'app livreur que « Recharger » ouvre bien son écran (R1 : il s'ouvre).

**Vérifier :** test d'écran qui touche « Recharger » puis « Retirer » (compte boutique et
compte simple, solde masqué et visible) et voit la feuille ; essai sur un vrai téléphone après
`tara apk`. Aucune règle d'argent ne change.

### R6 · App expéditeur, présentation : deux étiquettes se chevauchent

**Constat** (app expéditeur, premier écran de présentation « Livraison à la demande · Douala »,
téléphone Android du porteur) : l'étiquette « 1 minute pour commander » passe sous la carte
« Marie · Collège des Nations · livrée en 38 min ». Les captures de test (390×844 et 360×640)
ne le montraient sans doute pas : le téléphone a une autre largeur ou une taille de texte plus
grande.

**Où :** `apps/client/lib/features/onboarding/intro_art.dart` (étiquette vers la ligne 127,
`introSendChip`) ; maquette `Presentation-*.dc.html` (présentation, PR 77).

**À faire :** placer les deux éléments selon la place disponible (positions relatives à la
largeur, ou l'étiquette sous la carte quand elles se toucheraient) ; ajouter des captures à
d'autres largeurs (ex. 360, 393, 412) et à texte agrandi (130 %) pour attraper ce genre de
chevauchement ; vérifier les autres écrans de présentation des deux apps de la même façon.

**Vérifier :** captures `flutter test --update-goldens` sous Linux, planche avec la maquette.

### R7 · Un seul bouton « retour », rond, partout

**Constat** : le bouton retour n'a pas la même forme partout. Exemple : app expéditeur,
« Nouvelle livraison » (rond) et « Liste d'envoi » (carré aux coins arrondis, `TitleBar` :
`GlassIconButton(... size: 44, radius: 14)` dans
`packages/tara_ui/lib/components/title_bar.dart`).

**Décision du porteur (08/12, dans `DECISIONS.md`) :** bouton retour **rond** sur tous les
écrans des deux apps (écart volontaire avec les maquettes, qui le dessinent carré).

**À faire :**

1. Créer un composant unique dans `packages/tara_ui/lib/components/` (ex. `BackButtonRound`
   ou un paramètre de `GlassIconButton` : rond, 44 px, verre, icône `TaraIcons.back`, libellé
   d'accessibilité « Retour ») et l'utiliser dans `TitleBar`.
2. Remplacer tous les retours faits à la main. Fichiers qui dessinent une flèche de retour
   (relevé du 08/12) : expéditeur `auth/code_screen.dart`, `profile/profile_screen.dart`,
   `bulk/line_editor.dart`, `order/address_editor.dart`, `order/order_placed.dart`,
   `order/new_order_flow.dart`, `wallet/wallet_screen.dart`, `home/activity_screen.dart`,
   `home/notifications_screen.dart`, `tracking/tracking_screen.dart`,
   `onboarding/intro_art.dart` ; livreur `catalog/catalog_screen.dart`, `auth/code_screen.dart`,
   `account/account_screen.dart`, `course/scan_code_screen.dart`, `course/course_page.dart`,
   `course/course_header.dart` ; `tara_ui` `intro.dart`, `terms_flow.dart`, `order_chat.dart`.
   Chercher aussi `TaraIcons.back`, `chevronLeft`, `arrowLeft` et les `GlassIconButton` qui
   servent de retour.
3. Ajouter un test qui vérifie que `TitleBar` utilise le composant rond.

**Vérifier :** `flutter test` dans les deux apps et `tara_ui`, captures refaites sous Linux
(beaucoup d'écrans changent un peu), `INVENTAIRE.md` (nouvel écart gardé : retour rond).

### R8 · Un seul champ « code pays + numéro », avec le drapeau, partout

**Constat** : le code pays n'a pas la même forme partout. Exemple : app expéditeur, « Nouvelle
livraison › destinataire » : bouton « +237 ⌄ » (`PhonePrefixButton`,
`packages/tara_ui/lib/components/inputs.dart` vers la ligne 151), sans drapeau.

**Décision du porteur (08/12, dans `DECISIONS.md`) :** garder **le code pays avec le drapeau**
de l'écran de connexion, partout. D'après le code, c'est la connexion de **l'app expéditeur**
(`apps/client/lib/features/auth/sign_in_screen.dart` vers la ligne 140 : case « Pays » de 92 px,
`BoxedField` avec `CameroonFlag` et « +237 ») ; la connexion du livreur utilise
`PhonePrefixButton` sans drapeau. **Confirmé par le porteur (08/12)** : c'est bien la case
« Pays » de la connexion expéditeur.

**À faire :**

1. Créer dans `tara_ui` un composant unique « téléphone » (case pays avec drapeau + champ du
   numéro, même hauteur, même style, libellé d'accessibilité « Indicatif du Cameroun +237 »),
   en partant de celui de la connexion expéditeur.
2. L'utiliser partout à la place de `PhonePrefixButton` et des préfixes faits à la main :
   livreur `auth/sign_in_screen.dart`, `account/emergency_contact_screen.dart`,
   `onboarding/profile_screen.dart`, `course/collection_screen.dart`, `catalog/catalog_screen.dart`,
   `activity/deposit_screen.dart` ; expéditeur `order/recipient_step.dart`, `bulk/line_editor.dart`,
   `bulk/bulk_send_screen.dart`, `wallet/wallet_screen.dart`, `tracking/tracking_screen.dart`,
   `home/ask_address_screen.dart`, `onboarding/welcome_screen.dart`, `auth/sign_in_screen.dart`
   (chercher `+237`, `PhonePrefixButton`, `dialCode`). Retirer `PhonePrefixButton` à la fin.
3. Le numéro reste tapé sans l'indicatif ; aucun changement du serveur.

**Vérifier :** `flutter test` (deux apps, `tara_ui`), captures refaites sous Linux,
`INVENTAIRE.md` (écart gardé si une maquette dessine « +237 ⌄ »).

### R9 · Boutons trop gros par endroits ; écrans de l'app expéditeur aussi à retoucher

**Constat** (app expéditeur, « Nouvelle livraison › Où récupérer le colis ? ») : le bouton
« Continuer » en bas paraît trop gros, et l'écran (une carte « Boutique », « Nouvelle adresse
sur la carte », puis un grand vide) semble ne pas avoir été retouché. Le porteur dit que c'est
le cas de **plusieurs** boutons et écrans.

**À faire (avec R4, en un même lot « finitions ») :**

1. **Tailles de boutons** : relever les boutons principaux des deux apps (composants de
   `packages/tara_ui/lib/components/`, bouton dégradé du bas, `GlassButton`, `MoneyActionButton`)
   et leurs hauteurs ; fixer **une** hauteur pour le bouton principal et une pour le secondaire,
   d'après les maquettes (`python3 tools/design/body.py <Maquette>`), puis les appliquer
   partout. Montrer au porteur une planche avant/après pour qu'il choisisse.
   **Relevé fait dans le code le 08/12 (tous les écrans des deux apps et de `tara_ui`) :**
   - Bouton principal (`PrimaryButton`, dégradé, défaut 50 px) : 43 appels à 50 px ;
     48 px (`course/pickup_screen.dart:531`, `course/course_banner.dart:44`) ; 54 px
     (`course/collection_screen.dart:466`, `support_flow.dart:212`) ; 56 px
     (`home/rate_sender_screen.dart:191,193`, `home/course_done_screen.dart:305`,
     `course/delivery_screen.dart:602`, `money.dart:312`) ; 58 px (`activity/withdraw_screen.dart:399,400`,
     expéditeur `bulk/paste_screen.dart:138`, `bulk/bulk_screen.dart:332`,
     `bulk/contacts_screen.dart:238`, et `MoneyActionButton` de `money.dart`, utilisé par
     Recharger/Déposer). Soit **5 hauteurs différentes** (48, 50, 54, 56, 58).
   - Bouton secondaire (`GlassButton`, verre, défaut 44 px) : 33 appels à 44 px, 10 à 44
     explicite, et 36 (`order_chat.dart:230`), 38 (`order/address_editor.dart:346`), 54
     (`home/ask_address_screen.dart:206`).
   - Boutons faits à la main (hors composants) : `PhonePrefixButton` (R8), `intro.dart`
     `_IntroButton` et `_BackButton` (R7), `WhatsAppButton` 54 px, `CallButton` 48 px.
   - « Continuer » de Nouvelle livraison (`order/new_order_flow.dart:625`) est à 50 px : s'il
     paraît gros, c'est sans doute **le cadre clair autour** (bord de verre du pied de page) qui
     l'épaissit ; le comparer à la maquette.
   **Proposition (à valider par le porteur sur une planche) :** principal **52 px** partout
   (`PrimaryButton` et `MoneyActionButton`, retirer les `height:` locaux), secondaire **44 px**,
   petit bouton dans une carte **36 px** ; même arrondi (pilule) ; pas de cadre autour du bouton
   du pied de page si la maquette n'en a pas. Vérifier la valeur de la maquette
   (`python3 tools/design/body.py <Maquette>`) avant de fixer 52.
2. **Écrans de l'app expéditeur pas retouchés** : même méthode que R4 (planche de tous les
   écrans, le porteur coche ceux à refaire). Pour « Où récupérer le colis ? » : comparer avec la
   maquette de Nouvelle livraison (PR 80) ; meubler l'écran (ex. adresses récentes, carte en
   aperçu du point choisi) **seulement si le porteur le valide**.
3. Captures sous Linux, `INVENTAIRE.md`.

**Question au porteur :** quels écrans et boutons a-t-il remarqués ? (sinon, la planche sert à
choisir.)

### R10 · Profil du livreur : sa vraie photo à la place des initiales

**Constat** (app livreur, onglet Profil) : l'en-tête montre les initiales (« RK ») dans l'anneau
dégradé. Le porteur veut **la photo du livreur**, en gardant exactement le même design
(anneau dégradé qui tourne, nom, véhicule, « Compte actif »).

**Où :**

- La photo existe déjà : pièce **« Photo du visage »** (`KycDocumentType.SELFIE`) du dossier du
  livreur. Le serveur la sert déjà à l'expéditeur quand elle est validée (`APPROVED`) :
  `apps/api/src/orders/orders.service.ts`, `riderPhoto` (vers la ligne 462), lue par
  `this.media.read(photo.storageKey)`.
- Ajouter une route pour le livreur lui-même (ex. `GET /rider-app/me/photo`, dans
  `apps/api/src/rider-app/`) qui renvoie sa dernière photo du visage validée (sinon 404) ;
  `docs/API.md`, `pnpm --filter @tara/api openapi`, test dans `route-guards.db-spec.ts`
  (route protégée, pas publique).
- App : `RiderAvatar` (`apps/rider/lib/features/home/home_widgets.dart` vers la ligne 14),
  utilisé dans `account/account_screen.dart` vers la ligne 484 (et ailleurs : accueil ?) :
  afficher la photo (ronde, recadrée au centre) dans le même anneau ; **garder les initiales**
  si pas de photo validée ou hors ligne ; mettre la photo en cache.
- Données personnelles : la photo est déjà traitée (pièces du livreur) ; vérifier
  `docs/SECURITE.md` et `docs/juridique/registre-des-traitements.md` (nouvel usage : affichage
  au livreur lui-même, rien de plus).

**Vérifier :** test du serveur (photo validée → image ; sans photo → 404 ; un autre livreur ne
peut pas la lire), test de l'écran (photo ou initiales), captures sous Linux. Aucun
changement de règle d'argent.

### R11 · Ma moto : pas de mot coupé, « Autre » avec saisie libre, marque et couleur obligatoires ?

**Constat** (app livreur, Profil › Ma moto, `account/vehicle_screen.dart`) :

1. Pastilles de couleur sur 3 colonnes : « Blanche » et « Violette » sont coupées en
   « Blanch / e », « Violett / e ». **Aucun mot ne doit être coupé** : pastilles à largeur
   libre qui passent à la ligne entières (`Wrap`), ou texte réduit d'un cran, jamais de césure.
   Vérifier toutes les grilles de pastilles des deux apps (taille, motifs, Noter…) à 360 px de
   large et texte à 130 %.
2. Marque « Autre » : **ouvrir un champ pour taper la marque**. Aujourd'hui la marque est un
   code de liste (`VehicleBrandEnum`, `apps/api/src/riders/riders.schemas.ts` vers la ligne 29 ;
   colonne `vehicle_brand`) : ajouter un texte libre (ex. `vehicleBrandOther`, 30 caractères
   au plus, nettoyé), migration Prisma, `docs/API.md`, openapi ; l'afficher à l'expéditeur
   (`orders.service.ts` vers la ligne 283, `tracking_screen.dart`) à la place de « Autre ».
3. Marque et couleur servent à **reconnaître le livreur** : l'expéditeur et le client voient
   « moto rouge Haojue · LT 456 CC » au suivi. Aujourd'hui elles sont **facultatives** : sans
   elles, on ne montre que la plaque.

**Décision du porteur (08/12, dans `DECISIONS.md`) :** couleur et marque
**obligatoires** (avec « Autre » + saisie) à l'inscription (`onboarding/profile_screen.dart`)
et dans Ma moto ; les livreurs déjà inscrits sans ces informations sont invités à les remplir
avant de passer en ligne (écran court, une seule fois). Plaque déjà demandée.

**Vérifier :** tests du serveur (marque libre acceptée seulement avec « Autre »), tests et
captures de Ma moto et de l'inscription, suivi côté expéditeur.

### R12 · Livreurs en voiture, fourgon, camionnette, cargo

**Demande du porteur (08/12)** : un livreur doit pouvoir travailler avec une **voiture**, un
**fourgon**, une **camionnette** ou un **cargo**, en plus de la moto et du tricycle.

**Aujourd'hui :** `VehicleType` = `MOTORBIKE`, `TRICYCLE`, `CAR` (`apps/api/prisma/schema.prisma`
vers la ligne 118 ; `riders.schemas.ts` ligne 23 et listes recopiées dans `users.schemas.ts`,
`orders.schemas.ts`, `dispatch.schemas.ts`, `dispatch/rider-scoring.ts`). Le prix ne connaît que
moto et tricycle : `pricing/pricing.engine.ts` vers la ligne 186 (`vehicleForParcel` : « Gros
objet » → tricycle, sinon moto) ; décision « Gros objets : attribution par véhicule, grille
tricycle + manutention » (`DECISIONS.md`). L'écran « Ma moto » et les couleurs et marques
(R11) sont pensés pour la moto.

**À faire (après les réponses du porteur) :**

1. Ajouter les types (ex. `VAN` fourgon, `PICKUP` camionnette, `CARGO`) : enum Prisma +
   migration, une seule liste côté serveur réutilisée partout, `docs/API.md`, openapi.
2. Inscription et « Ma moto » → **« Mon véhicule »** : choix du type, puis marque (liste par
   type + « Autre » avec saisie, R11), couleur, plaque ; pièces demandées selon le type
   (permis B pour voiture et plus, carte grise, assurance…) : `riders.schemas.ts` vers la
   ligne 70 (pièces par type).
3. **Attribution** (`dispatch/`) : quelles tailles de colis chaque véhicule peut prendre, et
   ordre de préférence (ex. petit colis → moto d'abord).
4. **Prix** (`pricing/`) : grille par type de véhicule. **Règle d'argent : rien sans l'accord
   du porteur** ; `docs/juridique/` (conditions) si les prix changent.
5. Affichage : suivi expéditeur et page web (« camionnette blanche Toyota · LT 456 CC »),
   back-office (carte, livreurs, commandes), icônes par type.

**Réponses du porteur (08/12) :** « cargo » = **petit camion** (le tricycle existe déjà) ;
**une nouvelle taille de colis** est nécessaire ; **une grille de prix par véhicule** ; pour les
montants et les pièces, il a demandé l'avis de Claude (propositions ci-dessous, **à valider par
lui avant de coder**).

**Propositions (à valider) :**

- Types : `CAR` voiture ; `VAN` utilitaire (fourgon et camionnette, même usage, jusqu'à
  3,5 t) ; `TRUCK` petit camion (plus de 3,5 t). Garder `MOTORBIKE` et `TRICYCLE`.
- Nouvelle taille `FREIGHT` « Fret / déménagement » (plus de 300 kg ou plus de 2 m³ : meubles
  de toute une pièce, stock de boutique). Qui prend quoi : S à XL → moto (puis voiture si
  aucune moto) ; « Gros objet » → tricycle ou utilitaire ; « Fret » → petit camion seulement.
  La voiture sert aussi aux colis fragiles ou nombreux.
- Prix de départ (à confirmer auprès de transporteurs de Douala ; grilles réglables dans le
  back-office, onglet Tarifs, comme la grille tricycle déjà prête et inactive) :
  - voiture : 2 000 F jusqu'à 5 km, 3 000 F jusqu'à 10 km, puis +200 F/km ;
  - utilitaire : 5 000 F / 7 500 F / 10 000 F (5 / 10 / 15 km), puis +400 F/km, manutention
    2 500 F ;
  - petit camion : 15 000 F / 20 000 F / 25 000 F, puis +800 F/km, manutention 5 000 F
    (par aide) ;
  - partage : 70 % livreur pour la voiture (comme la moto) ; **75 %** pour l'utilitaire et le
    camion (carburant et entretien plus chers ; la part de Tara reste plus forte en francs).
- Pièces : pour tous, comme aujourd'hui (CNI recto-verso, photo du visage, casier judiciaire,
  garant) ; véhicule : carte grise (ou contrat de location) et assurance pour tous ; **permis A**
  moto et tricycle, **permis B** voiture et utilitaire, **permis C** petit camion ; **visite
  technique** à jour pour voiture, utilitaire, camion ; pour le camion, **autorisation de
  transport** si la loi l'exige (à vérifier par l'avocat) ; assurance des marchandises
  transportées conseillée pour utilitaire et camion.

**Vérifier :** tests du serveur (`test:db` : attribution et prix par véhicule), tests et captures
de l'inscription et de « Mon véhicule », back-office.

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
