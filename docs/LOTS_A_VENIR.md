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

## Ordre de travail : une conversation par ligne (fixé le 09/12)

Commencer chaque conversation par « Lançons le <code> ». Cocher ici à la fusion.

| N° | Lot | Contenu en bref | Dépend de |
| --- | --- | --- | --- |
| 1 | ~~H11a~~ ✓ | Compte « Recettes Tara » : fait (PR 131) ; le porteur règle le numéro par `tara config` | — |
| 2 | ~~H11-1~~ ✓ | Agences en base, code d'agence à l'inscription, validation par Tara : fait (PR 132) | — |
| 2b | H11-1b | Pièces de l'agence, agence « en attente », deux niveaux (démarrage encadré, vérifiée) | H11-1 |
| 3 | H11-2 | Compte de l'agence : code PIN, recharge, historique, part de Tara mise de côté | H11-1 |
| 4 | H11-3 | Répartition : 2 min aux livreurs de l'agence, puis à tous ; bascule si solde trop bas | H11-2 |
| 5 | H11-4 | Espace agence du back-office et alertes de solde | H11-3 |
| 6 | H11b | Tableaux de bord : évolution de Tara et de chaque agence | H11-4 |
| 7 | L12 | Page web de la politique de confidentialité (bloque Google Play) | rien |
| 8 | L11 | Position du livreur toutes les 60 s à l'arrêt | rien |
| 9 | L6 | Sauvegardes 30 jours et restauration testée | rien |
| 10 | L7 | Plantages, alertes, surveillance du serveur | rien |
| 11 | L8 | Mesures : poids, photos, ouverture, data, batterie | rien |
| 12 | L9 | Couverture des règles importantes par les tests | rien |
| 13 | L10 | Protections du téléphone | rien |

En parallèle, côté porteur : contrat « agence partenaire » chez l'avocat (avant la mise en
service de H11-2), compte Mobile Money de la société (à régler par `tara config`, partie 6), tâches de `CLAUDE.md`.

---

## 1. Lots qui ne dépendent pas du porteur (ordre fixé le 09/12)

Les remarques des essais (R1 à R12) sont toutes traitées (PR 110 à 122). L1 fait (PR 124), L2 fait (PR 125), L3 fait (PR 127, `docs/RECETTE.md`), L4 fait (PR 126), L5 fait (PR 128, `tara aab`, `docs/PLAY_STORE.md`). Le porteur traite les
lots ci-dessous **dans cet ordre, une conversation par lot**. Chacun suit le déroulé commun
(explication et plan, accord, tests d'abord, tous les tests, mémoire, « ouvre et fusionne »).

### L6 · Sauvegardes gardées 30 jours et restauration testée

**But** (recette C8 et N15, `docs/RECETTE.md`) : le cahier demande une sauvegarde gardée
30 jours et une restauration testée chaque trimestre. Aujourd'hui `tara backup` garde deux
semaines et rien ne permet de restaurer.

1. `infra/production/tara` : garder 30 jours de sauvegardes (base et fichiers).
2. Nouvelle commande `tara restore <date>` : remet une sauvegarde dans une base **à part**
   (jamais sur la base en service sans confirmation écrite), puis vérifie que le grand livre est
   équilibré et compte les commandes. Mode « essai » par défaut.
3. Essai réel en local (Docker) : sauvegarder, restaurer, comparer ; noter le résultat et la
   date dans `docs/DEPLOIEMENT.md` (procédure pas à pas) et rappeler un essai chaque trimestre.
4. Rappeler au porteur : clé `STORAGE_ENCRYPTION_KEY` gardée hors du serveur, copie hors
   serveur. `docs/SECURITE.md` si les sauvegardes sont chiffrées. Aucune règle d'argent.

### L7 · Remontée des plantages, alertes en série et surveillance du serveur

**But** (recette N18 et N9) : savoir quand une app ou le serveur plante, quand des SMS ou des
paiements échouent à la suite, et quand le serveur ne répond plus.

1. Proposer au porteur un outil de remontée des plantages (recommandation : Sentry, offre
   gratuite ; sinon Firebase Crashlytics, déjà dans les apps par Firebase). Compte ouvert
   **par le porteur, au nom de sa société** ; clé sur le serveur (`tara config`), jamais dans
   le dépôt. Brancher les deux apps, l'API, le back-office et la page de suivi ; **aucune
   donnée personnelle** envoyée (ni numéro, ni nom, ni position) : `docs/SECURITE.md`,
   `docs/juridique/registre-des-traitements.md` (nouveau destinataire hors du Cameroun).
2. Alertes : SMS aux administrateurs quand 5 SMS ou 5 paiements échouent à la suite
   (seuils à faire valider), avec test `.db-spec.ts`.
3. Surveillance de disponibilité de 6 h à 23 h (service externe gratuit qui appelle
   `/health`), alerte au porteur. `docs/DEPLOIEMENT.md`.

### L8 · Mesures : poids, photos, ouverture, data, batterie

**But** (recette N1, N2, N3, N5, N7, N8) : mesurer ce qui ne l'a jamais été.

1. Contrôle automatique du poids des APK (moins de 25 Mo par app) dans `tara apk` et de la page
   de suivi (moins de 200 Ko) dans ses tests.
2. Photos : test qui vérifie que chaque photo envoyée (preuve, façade, pièces) fait moins de
   150 Ko ; réduire les pièces d'identité si besoin **sans les rendre illisibles** (à montrer
   au porteur avec des images fictives).
3. Fiche de mesures dans `docs/RECETTE.md` à remplir sur un vrai téléphone de 2 Go : ouverture
   (moins de 3 s), data par heure (moins de 5 Mo), batterie par heure (moins de 8 %), essai en
   2G ; mode d'emploi simple pour le porteur.

### L9 · Pourcentage des règles importantes couvertes par les tests

**But** (recette N19) : mesurer la couverture des modules tarification, attribution et
portefeuilles (`pricing`, `dispatch`, `finance`), objectif 80 %. Ajouter les tests qui
manquent (tests seulement, aucune règle changée), puis imposer le seuil en CI pour ces modules.

### L10 · Protections du téléphone (après L5)

**But** (recette N11, OWASP MASVS ; `docs/SECURITE.md`, « Reste à faire » phases 4 et 5) :
sessions dans le stockage chiffré du téléphone (les deux apps), contrôle Google Play Integrity
côté serveur, refus des téléphones modifiés (« rootés ») pour l'app livreur avec un message
clair. Dépend du compte Google Play (L5). Tests des deux apps et de l'API.

### L12 · Page web de la politique de confidentialité (pour Google Play)

**But** : Google Play exige une adresse web publique pour la politique de confidentialité
(`docs/PLAY_STORE.md`, point 6). Afficher `docs/juridique/politique-confidentialite.md` sur la
page de suivi (`apps/tracking`, par ex. `/confidentialite`, français et anglais si l'avocat
fournit la traduction), sans donnée personnelle, avec test. À faire relire par l'avocat avant
l'envoi au Play Store.

### L11 · Position du livreur toutes les 60 s à l'arrêt

**But** (recette N8, décision du 09/12) : à l'arrêt, renvoyer la position toutes les **60 s**
au lieu de 30 s (`apps/rider/lib/app/providers.dart`), pour la batterie et la data. Vérifier
d'abord que rien côté serveur ne considère un livreur hors ligne avant 60 s (position valable
90 s) ; tests de l'app livreur et `dispatch.db-spec.ts`. Petit lot, peut passer avant L6.

### H11-1b · Pièces de l'agence et deux niveaux (demande du 09/12)

**But** : vérifier chaque agence avant qu'elle inscrive des livreurs ou encaisse de l'argent,
sans perdre les petites agences qui n'ont pas tous leurs papiers le premier jour.

1. **Nouvel état** : une agence créée est « en attente » ; son code n'inscrit personne tant
   que le niveau 1 n'est pas validé. États : en attente, démarrage encadré (niveau 1),
   vérifiée (niveau 2), suspendue.
2. **Pièces** (envoyées par l'équipe dans la fiche de l'agence, plus tard par l'agence dans
   son espace H11-4), stockées **chiffrées** comme celles des livreurs, consultation tracée :
   - niveau 1 : CNI du gérant, plan de localisation signé, contrat de partenariat Tara signé
     (CGU agences, grille de commission, règles de reversement des espèces, responsabilité
     civile de l'agence sur les colis confiés à ses livreurs), liste de 1 à 2 livreurs ;
   - niveau 2 : RCCM, NIU, attestation de conformité fiscale (ACF) **ou** patente (ou titre
     de patente exonérée), justificatif du siège ou du bureau, RIB **ou** compte Mobile Money
     marchand (MoMo Pro, Orange Money Pro) au nom de l'entreprise ;
   - autorisations d'exercer (transport, activité postale) : **à ajouter après l'avis de
     l'avocat** ; liste des pièces facile à compléter.
   - Pièces avec date de fin : rappel avant expiration (comme pour les livreurs, A5).
3. **Validation** : chaque pièce validée ou refusée avec motif ; passage de niveau par un
   administrateur ; **date et nom de l'administrateur** gardés (journal d'audit).
4. **Niveau 1 (démarrage encadré)**, limites validées le 09/12 : **5 livreurs** et
   **10 boutiques** au plus ; **150 000 F d'espèces par jour** encaissées par tous les
   livreurs de l'agence (au-delà, les nouvelles courses en espèces vont aux livreurs Tara ;
   le plafond de 25 000 F de chaque livreur reste) ; **retraits de l'agence une fois par
   semaine**. Réglages modifiables dans le back-office.
   **RCCM et NIU sous 30 jours**, sans coupure brutale :
   - jours 20 et 27 : SMS au responsable et alerte à l'équipe ;
   - jour 30 : **mode restreint** : plus d'ajout de livreurs ni de boutiques, **retraits
     gelés** (l'argent reste sur son compte) ; livreurs et boutiques continuent normalement ;
     message dans l'espace agence ;
   - jour 60 : alerte à l'équipe, **aucune suspension automatique** ; si l'équipe suspend,
     livreurs et boutiques **passent chez Tara** (conditions de Tara, 70 % au livreur) ;
   - papiers validés : tout se débloque aussitôt ; **une prolongation de 30 jours** possible
     par l'équipe, avec motif (journal).
5. **Niveau 2 (vérifiée)** : livreurs et boutiques sans limite, reversements réguliers.
6. **Flotte** : pour chaque livreur d'agence, CNI et permis (A pour la moto, B voiture et
   utilitaire), carte grise, assurance, visite technique, comme aujourd'hui (pièces du
   livreur). Si les motos appartiennent aux livreurs, l'agence **atteste** qu'elle vérifie
   leurs pièces (case à cocher datée dans l'espace agence, H11-4).
7. Registre des traitements (loi n° 2024/017) et `docs/SECURITE.md` ; contrat et CGU agences
   à faire rédiger et relire par l'avocat. Tests serveur et back-office, captures.

Question pour l'avocat : autorisations exigées des agences et de Tara.

À ajouter au lot L9 : 4 tests de rapprochement financier (`finance-reports`,
`finance-simulator`, `mobile-money-fees`) échouent quand on les lance après 20 h UTC, aussi
sur `main` (vu le 09/12) : calcul de la journée à revoir dans les tests.

### H11 · Agences de livraison partenaires

**But** : appliquer les décisions « Agences partenaires » du 09/12 (`docs/DECISIONS.md`).
À découper en plusieurs PR :
1. ~~(H11-1)~~ fait (PR 132) : agences, code d'agence à l'inscription, correction par l'équipe.
2. (H11-2) Compte de l'agence : portefeuille, code PIN, recharge Mobile Money, historique ;
   mise de côté de la part de Tara pour les courses en espèces, versement des 80 % pour
   les courses payées en ligne, aucun solde négatif possible (déclencheur en base).
3. (H11-3) Répartition : 2 minutes réservées aux livreurs de l'agence, puis tous ; bascule
   directe vers Tara si le solde ne suffit pas ; livreurs d'agence sur les courses Tara.
4. (H11-4) Espace agence du back-office (rôle limité à ses données) et alertes de solde.
   L'agence voit les livreurs qui ont tapé son code et **les valide d'abord** (attestation
   datée : pièces et véhicule vus) ; ensuite seulement Tara confirme (décision du 09/12).
   Un livreur que l'agence ne reconnaît pas : refusé pour l'agence (il peut rester livreur
   de Tara).
Mettre à jour `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/SECURITE.md`, conditions et
contrat agence (avocat). Seule la marque Tara est visible.

### H11b · Tableaux de bord : évolution de Tara et des agences (après H11)

**But** (validé le 09/12) : dans « Indicateurs », une partie « Évolution de Tara » : gains
mois par mois et leur origine (courses Tara, agences, frais d'encaissement), coûts (frais
Mobile Money, promotions), croissance d'un mois sur l'autre (courses, gains, nouveaux
expéditeurs et livreurs), classement des agences, virements « Recettes Tara ». Dans l'espace
agence : ses courses, son chiffre d'affaires et sa part versée à Tara par mois, part faite
par ses livreurs et par les livreurs Tara, meilleurs livreurs (délais, notes), solde et
historique. Calculs sur le grand livre ; graphiques fidèles au style existant ; tests.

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
- V2 : transporteurs partenaires (voir H11 pour les agences) : y mettre le **petit camion**, le **fret** et le **déménagement** (décision du 08/12) :
  par des transporteurs partenaires qui font le travail et en portent la responsabilité, Tara
  fournissant l'app, le suivi et le paiement.
