# Mise en ligne de Tara (VPS Hostinger)

Guide pas à pas pour installer Tara sur un serveur, puis tester les apps sur de vrais téléphones Android. Les blocs de commandes se copient-collent tels quels dans le terminal du serveur.

## Ce qu'il faut avant de commencer

| Quoi                                                                                                                                 | Où                                                                                                 | Pourquoi                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Serveur **VPS KVM 1** (1 processeur, 4 Go) ou **KVM 2** (2 processeurs, 8 Go), système **Ubuntu 24.04**, centre de données **Paris** | Hostinger                                                                                          | Le KVM 1 suffit pour les tests et le début du pilote : l'installation ajoute 4 Go de mémoire d'appoint sur le disque, et les constructions sont plus lentes. Passer au KVM 2 quand l'activité grandit. Paris est le plus proche de Douala parmi les choix Hostinger |
| Un **nom de domaine** (ex. `taralivraison.com`)                                                                                      | Hostinger ou autre                                                                                 | HTTPS obligatoire pour les apps                                                                                                                                                                                                                                     |
| Compte **Twilio** (essai gratuit) : Account SID, Auth Token, numéro d'envoi                                                          | twilio.com                                                                                         | Codes de connexion par SMS. En essai, Twilio n'envoie qu'aux numéros vérifiés dans son tableau de bord : y ajouter les téléphones de test                                                                                                                           |
| **Compte de service Firebase** (fichier JSON)                                                                                        | console Firebase › Paramètres du projet › Comptes de service › « Générer une nouvelle clé privée » | Notifications (nouvelle course, statut de la commande)                                                                                                                                                                                                              |
| **Nouvelles clés Sebpay** `pk_live_…` et `sk_live_…`                                                                                 | tableau de bord Sebpay                                                                             | Paiements Mobile Money. Ne jamais réutiliser les anciennes clés, qui ont été exposées                                                                                                                                                                               |

Ne jamais envoyer de mot de passe, de clé ou de fichier de compte de service par messagerie ou dans une discussion : ils se saisissent seulement dans le terminal du serveur.

## 1. Adresses du domaine (DNS)

Dans la zone DNS du domaine, créer quatre enregistrements de type **A** vers l'adresse IP du serveur (affichée par Hostinger) :

| Nom     | Sert à                                                             |
| ------- | ------------------------------------------------------------------ |
| `api`   | API, utilisée par les apps                                         |
| `admin` | back-office de l'équipe                                            |
| `suivi` | page de suivi et lien de localisation envoyés aux destinataires    |
| `apps`  | téléchargement des apps Android de test (protégé par mot de passe) |

## 2. Accès du serveur au code

Dans Hostinger : VPS › **Terminal** (dans le navigateur). Copier-coller :

```bash
apt-get update -q && apt-get install -y -q git
mkdir -p /root/.ssh && ssh-keygen -t ed25519 -N "" -C tara-vps -f /root/.ssh/tara_deploy
cat /root/.ssh/tara_deploy.pub
```

La dernière ligne affichée commence par `ssh-ed25519` : c'est une clé **publique**, sans danger. L'autoriser en lecture seule sur le dépôt GitHub : sur github.com, dépôt `ulaihub/tara-platform` › **Settings** › **Deploy keys** › **Add deploy key** ; titre `Serveur Hostinger`, coller la ligne dans **Key**, laisser **Allow write access** décoché, valider. Puis, dans le terminal du serveur :

```bash
GIT_SSH_COMMAND="ssh -i /root/.ssh/tara_deploy -o StrictHostKeyChecking=accept-new" \
  git clone git@github.com:ulaihub/tara-platform.git /opt/tara/src
bash /opt/tara/src/infra/production/tara install
```

## 3. Installation

`tara install` pose quelques questions : domaine, adresse e-mail (certificats HTTPS), numéro du premier administrateur, puis les clés des prestataires (Twilio, Firebase, Sebpay ; Anthropic est facultatif). Ensuite, sans intervention :

- Docker et le pare-feu (seuls SSH, HTTP et HTTPS restent ouverts) ;
- tous les secrets internes, créés au hasard et gardés sur le serveur (`/opt/tara`, lisibles par root seulement) ;
- la carte des itinéraires du Cameroun ;
- la base de données (comptes à moindre privilège, zone « tout Douala » et ses 134 quartiers tirés d'OpenStreetMap, grilles de prix, administrateur) ;
- les services : API, back-office, page de suivi, stockage des fichiers, HTTPS automatique ;
- une sauvegarde chiffrée chaque nuit à 2 h, et sa clé (à copier hors du serveur : `tara cle-sauvegarde`).

Compter 30 à 45 minutes la première fois (jusqu'à 1 h 30 sur un KVM 1). À la fin : `https://admin.<domaine>` ouvre le back-office (connexion par code SMS, puis double authentification à activer avec une app comme Google Authenticator).

Chez Sebpay, déclarer l'adresse IP du serveur et l'adresse de notification `https://api.<domaine>/v1/webhooks/payments/sebpay`. Premier essai : un paiement réel de 100 F.

**Réglage obligatoire** : Sebpay › Préférences › « Frais — API Développeur » sur **« Client supporte
les frais »**. Tara compte dessus : elle demande le montant seul et annonce les frais. Sur « Marchand »,
Tara recevrait moins que ce qu'elle inscrit dans ses comptes. Contrôle : une recharge de 500 F par un
livreur doit demander 530 F sur le téléphone (taux de 6 %, `MOBILE_MONEY_FEE_BPS=600`) et donner 500 F
chez Sebpay et sur son solde.

## 4. Apps sur les téléphones de test (sans Google Play)

```bash
tara apk
```

Construit l'app livreur et l'app expéditeur pour ce serveur (20 à 60 minutes la première fois, davantage sur un KVM 1) et affiche l'adresse `https://apps.<domaine>`, l'identifiant et le mot de passe. Sur chaque téléphone Android (8.0 ou plus) : ouvrir l'adresse, télécharger `tara-livreur.apk` ou `tara-expediteur.apk`, accepter « installer des applis inconnues » pour le navigateur, installer.

**Poids des apps** (L8) : pour chaque app, `tara apk` affiche le poids à télécharger et la place estimée une fois installée. Au-delà de **25 Mo**, l'app n'est pas publiée (l'ancienne reste en ligne) et `tara apk` s'arrête avec un message : c'est le signe qu'un ajout récent pèse trop, à corriger avant de publier. Noter les poids affichés dans `docs/RECETTE.md` (section 4).

Pour les iPhone, voir [`docs/IOS.md`](IOS.md) (compte Apple Developer, construction sur Codemagic, TestFlight).

Ces apps sont signées avec une clé de test, gardée sur le serveur : après `tara update` puis `tara apk`, la nouvelle version s'installe par-dessus l'ancienne. Avant de passer à Google Play, il faudra les désinstaller (la version du Play Store est signée autrement).

**Lecture automatique du code SMS** : `tara apk` calcule l'empreinte de chaque app (11 caractères, tirée de sa clé de signature) et la donne à l'API (`SMS_APP_HASHES` dans `/opt/tara/api.env`), qui l'ajoute en dernière ligne des SMS de code. Sur Android, le téléphone remet alors le code à l'app : rien à taper. Sans empreinte connue, Android affiche le SMS et demande « Autoriser » (un geste). Pour les apps de Google Play, ajouter leur empreinte (calculée depuis le certificat de signature de la Play Console) à la même ligne, séparée par une virgule.

## Apps pour Google Play (test fermé)

```bash
tara aab
```

Fabrique les deux fichiers à envoyer dans la Play Console : `/opt/tara/play/tara-livreur-N.aab`
et `/opt/tara/play/tara-expediteur-N.aab` (N : numéro de version, qui monte de 1 à chaque
passage ; Google Play refuse un numéro déjà envoyé). Les récupérer sur l'ordinateur avec
`scp root@<serveur>:/opt/tara/play/*.aab .` (ou le gestionnaire de fichiers de Hostinger).

Au premier passage, `tara aab` crée la **clé d'envoi** de chaque app dans `/opt/tara/play/cles`
(`rider.jks`, `client.jks` et leur mot de passe `.pass`, lisibles par root seulement). **Copier
ce dossier hors du serveur, en lieu sûr** (clé USB, coffre de mots de passe) : il n'est pas dans
les sauvegardes du serveur. Perdue, la clé se remplace sur demande dans la Play Console (signature
par Google Play activée), ce qui prend quelques jours. Ne jamais l'envoyer par message.

`tara apk` (téléphones de test) ne change pas. Les deux versions ne s'installent pas l'une
par-dessus l'autre : désinstaller l'app de test avant d'installer celle du Play Store. Fiche et
étapes du porteur : [`PLAY_STORE.md`](PLAY_STORE.md).

## Contrôle des téléphones (Google Play Integrity, L10)

Coupé tant que les apps ne sont pas sur Google Play : une app installée par `tara apk` serait
vue comme « hors Google Play ». À allumer **après** la mise en ligne (test fermé compris) :

1. Play Console › l'app **Tara Livreur** › Test et publication › Intégrité de l'app (« App
   integrity ») › API Play Integrity : **lier le projet Google Cloud** de Firebase (le même que
   celui des notifications). Recommencer pour **Tara Expéditeur**.
2. Console Google Cloud, même projet › API et services › Bibliothèque : activer **« Google Play
   Integrity API »**. Gratuit jusqu'à 10 000 contrôles par jour.
3. Sur le serveur : `tara config`, partie 8, répondre **`observe`** (noté, personne n'est
   bloqué). Le compte de service des notifications (partie 2) sert aussi à ce contrôle.
4. Pendant une semaine, regarder les fiches livreurs du back-office : une pastille rouge
   « Téléphone modifié » ou « App hors Google Play » signale un problème. `tara logs api`
   montre aussi les lignes « Contrôle du téléphone ».
5. Si tout va bien : `tara config`, partie 8, **`enforce`**. Un livreur au téléphone modifié
   (ou avec une app qui ne vient pas de Google Play) ne passe plus en ligne et voit pourquoi.
   Les expéditeurs ne sont jamais bloqués.

En cas de souci (livreurs refusés à tort) : `tara config`, partie 8, `off` ; rien d'autre ne
change. Si Google ne répond pas, les livreurs passent quand même (c'est noté).

Variables dans `/opt/tara/api.env` : `DEVICE_INTEGRITY_MODE` (`off`, `observe`, `enforce`),
`PLAY_INTEGRITY_PROVIDER` (`google`), et au besoin `PLAY_INTEGRITY_SERVICE_ACCOUNT_BASE64`
(autre compte de service ; vide : celui des notifications).

## Codes de connexion par WhatsApp (facultatif)

Moins chers que le SMS. Le SMS reste en secours : numéro sans WhatsApp, échec signalé par Meta, ou « Recevoir par SMS » dans l'app.

1. Dans Meta Business (compte vérifié), créer une app avec WhatsApp et un numéro d'envoi.
2. Créer le modèle **`tara_otp`**, catégorie **Authentification**, langues **français** et **anglais**, bouton **« Copier le code »**. Attendre son approbation.
3. Sur le serveur : `tara config`, partie 4 : identifiant du numéro, jeton d'accès permanent, clé secrète de l'app ; répondre « oui » à l'envoi des codes par WhatsApp.
4. Chez Meta, déclarer le webhook affiché (`https://api.<domaine>/v1/webhooks/whatsapp`) avec le jeton de vérification affiché, abonnement **messages**.

Les téléphones de test (`tara testeur`) restent au SMS gardé sur le serveur.

**Vérifier que les codes arrivent vraiment** : demander un code dans l'app avec un vrai numéro (pas un téléphone de test), puis lancer `tara whatsapp`. La colonne « whatsapp » donne la réponse de Meta : « remis » (le téléphone l'a reçu), « envoyé, pas encore remis », ou « échec » avec le motif ; la colonne « secours » indique si le SMS est parti.

Le code part aussi par SMS, automatiquement, quand WhatsApp le refuse, quand Meta signale un échec, ou quand Meta n'a pas confirmé la remise au bout de 45 secondes. Sans le webhook de l'étape 4, Meta ne confirme jamais rien : chaque code partirait alors aussi par SMS (payant). Si `tara whatsapp` n'affiche jamais « remis », vérifier le webhook chez Meta.

## Téléphones de test sans crédit SMS

En essai, Twilio n'envoie qu'aux numéros vérifiés, et refuse de vérifier un numéro camerounais par SMS. Pour tester quand même, déclarer les téléphones de test sur le serveur : leurs SMS (code de connexion, code de livraison, lien de suivi…) ne partent pas chez l'opérateur, ils restent 24 h sur le serveur.

```bash
tara testeur 640114064
tara sms
```

- `tara testeur 6XXXXXXXX` ajoute un téléphone (20 au plus), `tara testeur` affiche la liste, `tara testeur retirer 6XXXXXXXX` le retire.
- `tara sms` affiche les 20 derniers messages, le plus récent en bas : y lire le code, puis le taper dans l'app ou le back-office.

Ne jamais y mettre le numéro d'un vrai client : il ne recevrait plus aucun SMS. Vider la liste avant l'ouverture au public.

## Au quotidien

| Commande                   | Effet                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `tara status`              | état des services                                                                     |
| `tara logs api`            | journal de l'API en direct (Ctrl+C pour sortir)                                       |
| `tara update`              | installe la dernière version validée (migrations comprises, données conservées)       |
| `tara config`              | change les clés des prestataires                                                      |
| `tara backup`              | sauvegarde chiffrée immédiate (automatique chaque nuit, 30 jours gardés)              |
| `tara cle-sauvegarde`      | montre la clé des sauvegardes, à garder hors du serveur                               |
| `tara restore [date]`      | essai de restauration dans une base à part (voir « Restaurer une sauvegarde »)        |
| `tara apk`                 | reconstruit les apps après une mise à jour                                            |
| `tara aab`                 | fabrique les apps pour Google Play (voir plus haut)                                   |
| `tara testeur`             | téléphones de test (voir plus haut)                                                   |
| `tara whatsapp`            | derniers messages WhatsApp : remis ou non, SMS de secours (voir plus haut)            |
| `tara sms`                 | derniers SMS des téléphones de test                                                   |
| `tara paiements`           | derniers paiements et motif d'un échec (réponse du prestataire, sans numéro)          |
| `tara connexions [numéro]` | derniers codes de connexion demandés, codes faux, numéro bloqué ou non                |
| `tara debloquer numéro`    | débloque un numéro après trop de codes faux (10 en 24 h) ; inscrit au journal d'audit |

**Mise à jour** : `tara update` reconstruit aussi l'outil de migration, applique les
nouvelles migrations puis vérifie que la base est à jour ; sinon il s'arrête avec « Base pas à
jour » avant de redémarrer l'API. Relancer alors `tara update` et transmettre le message si
l'arrêt se répète.

**Choix de `tara config`** : le fournisseur de SMS (`twilio` ou `orange`), l'envoi des codes
par WhatsApp (`oui` ou `non`) et le contrôle des téléphones (`off`, `observe` ou `enforce`)
n'acceptent que ces réponses (majuscules et espaces corrigés) ; une autre réponse fait reposer
la question, et après 5 essais `tara config` s'arrête sans rien changer à cette question. Une
faute de frappe (« twillio ») empêchait sinon l'API de démarrer : `tara status` montrait
« Restarting » et `tara logs api` « Configuration invalide : SMS_PROVIDER ».

**Repères de Douala (OpenStreetMap)** : `tara update` les importe aussi, après les données de
départ, depuis le fichier `apps/api/prisma/data/douala-reperes-osm.json` du dépôt (aucun
accès à Internet). Relançable : rien n'est ajouté deux fois, les repères de l'équipe et ceux
qu'elle a retirés ne sont jamais touchés. Le journal affiche « Repères OpenStreetMap : N
ajouté(s) ». Commande sur le serveur : **`tara update`** (on peut la relancer sans risque). En local :
`pnpm --filter @tara/api db:landmarks`.

**Sauvegardes** : base et fichiers, chiffrés, dans `/opt/tara/backups`, **30 jours** gardés. Activer aussi les instantanés automatiques du VPS dans Hostinger, et copier de temps en temps une sauvegarde hors du serveur. Sans la clé `STORAGE_ENCRYPTION_KEY` (dans `/opt/tara/api.env`), les pièces d'identité sauvegardées sont illisibles : la garder en lieu sûr, hors du serveur.

### Clé des sauvegardes

Les sauvegardes sont chiffrées dès leur création (outil `age`, installé par `tara update`) ;
celles faites avant sont chiffrées sur place au premier `tara update`. La clé est créée une
seule fois, dans `/opt/tara/cle-sauvegarde.txt` (root seulement).

1. Se connecter au serveur et lancer `tara cle-sauvegarde`.
2. Copier la ligne `AGE-SECRET-KEY-…` dans un gestionnaire de mots de passe ou sur papier,
   jamais par message, jamais à côté des sauvegardes.
3. Retaper les 6 derniers caractères de la copie. Le rappel affiché par `tara update` et
   `tara backup` disparaît.

**Si le serveur est perdu et que la clé n'a pas été copiée, les sauvegardes sont perdues.** Sur
un serveur réinstallé, copier les deux fichiers du jour (`base_….dump.age` et
`fichiers_….tar.gz.age`) dans `/opt/tara/backups`, puis `tara restore` : la commande demande
l'ancienne clé.

Limite : la clé est aussi sur le serveur, pour que `tara restore` marche seul. Le chiffrement
protège les copies gardées ailleurs, pas contre quelqu'un qui aurait pris le contrôle du
serveur, ni les instantanés Hostinger, qui contiennent la clé.

### Restaurer une sauvegarde

**Essai, chaque trimestre** (janvier, avril, juillet, octobre) : la base en service n'est pas touchée.

1. Se connecter au serveur, puis `tara restore` (la plus récente) ou `tara restore 2026-12-11`
   (celle de ce jour-là).
2. La commande vérifie que la sauvegarde est entière, relit l'archive des fichiers (nombre de fichiers), remet la base dans une base à
   part (`tara_essai`), vérifie que **le grand livre est équilibré** (chaque écriture et
   l'ensemble), affiche le nombre de commandes, d'écritures et de comptes, fait la même chose
   sur la base en service pour comparer, puis efface la base d'essai.
3. « Essai réussi » : noter la date et les nombres dans le tableau ci-dessous.
   « Grand livre déséquilibré » : ne rien changer, garder `tara_essai` pour examen et transmettre
   le message.

**Remise en service** (perte de la base, erreur grave), seulement si l'essai a réussi :
`tara restore 2026-12-11 --remplacer`. La commande demande d'écrire `REMPLACER`, fait d'abord
une sauvegarde de l'état actuel, arrête l'API, les pages web et le stockage, remet la base et
les fichiers, vérifie le grand livre et redémarre tout. Tout ce qui s'est passé depuis la
sauvegarde est perdu (courses, paiements, comptes) : vérifier ensuite les paiements Sebpay du
jour avec `tara paiements` et le rapprochement dans le back-office.

Sans la clé `STORAGE_ENCRYPTION_KEY`, les pièces d'identité remises restent illisibles : la
garder avec la clé des sauvegardes. Les copies faites hors du serveur avant le 27/12/2026 ne sont
pas chiffrées : les effacer ou les garder dans un endroit privé.

| Date        | Où                                     | Résultat                                                                                                                                                                                                             |
| ----------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-11  | Essai local (Docker), données fictives | Essai réussi (12 comptes, 40 écritures, 3 fichiers) ; grand livre faussé exprès de 700 F : repéré ; remise en service : base et fichiers revenus, `REMPLACER` exigé                                                  |
| 2026-12-27  | Essai local (Docker), données fictives | Sauvegardes chiffrées : essai réussi (103 commandes, 270 écritures, 40 fichiers), ancienne sauvegarde chiffrée sur place, fichier abîmé et mauvaise clé refusés, remise avec la clé gardée à part, remise en service |
| (trimestre) | Serveur de production                  | à faire par le porteur après `tara update`                                                                                                                                                                           |

## Bureau Tara (retour non payé)

Les colis dont le retour n'est pas payé sont gardés au bureau Tara. Adresse, horaires et
position sont réglables dans `/opt/tara/api.env`, puis `tara update` (valeurs par défaut
provisoires) :

| Variable               | Défaut                        | Rôle                                 |
| ---------------------- | ----------------------------- | ------------------------------------ |
| `OFFICE_ADDRESS`       | Bureau Tara, Bali, Douala     | adresse montrée aux apps et dans SMS |
| `OFFICE_HOURS`         | Lundi au vendredi, 8 h - 17 h | horaires en français                 |
| `OFFICE_HOURS_EN`      | Monday to Friday, 8 am - 5 pm | horaires en anglais                  |
| `OFFICE_LATITUDE`      | 4.0435                        | position du bureau (itinéraire)      |
| `OFFICE_LONGITUDE`     | 9.6945                        |                                      |
| `OFFICE_HOLD_DAYS`     | 30                            | garde sans frais, en jours           |
| `OFFICE_REMINDER_DAYS` | 1,7,25                        | jours des rappels après le dépôt     |

Quand l'adresse définitive est connue : la mettre ici **et** dans les conditions
(`docs/juridique/conditions-expediteurs.md`, article 8), puis `pnpm --filter @tara/api legal`.
Les messages du bureau partent par SMS ; pour WhatsApp, des modèles Meta seront à faire
approuver (`OFFICE_HELD`, `OFFICE_REMINDER`, `OFFICE_HOLD_OVER`).

## Compte « Recettes Tara » (part de Tara, chaque lundi)

Chaque lundi à 8 h, la part de Tara de la semaine (commissions et frais d'encaissement des
courses terminées, moins frais Mobile Money et promotions) part vers le Mobile Money de la
société, si l'argent chez Sebpay couvre tout ce qui est dû aux autres. Réglage par
`tara config`, partie 6 (dans `/opt/tara/api.env`, jamais dans le dépôt) :

| Variable              | Défaut | Rôle                                                                |
| --------------------- | ------ | ------------------------------------------------------------------- |
| `REVENUE_SWEEP_PHONE` | aucun  | numéro Mobile Money de la société (+2376…) ; sans lui, rien ne part |
| `REVENUE_SWEEP_NAME`  | Tara   | nom du titulaire tel que l'opérateur le connaît                     |
| `REVENUE_SWEEP_HOUR`  | 8      | heure du virement du lundi (heure du Cameroun)                      |

Suivi, suspension, relance et relevé CSV : back-office, Finance, onglet « Recettes Tara ».
Une alerte SMS part vers `OPS_ALERT_PHONES` quand un virement est bloqué.

## Surveillance : plantages, alertes, disponibilité (L7)

Trois témoins, tous gratuits, chacun ouvert **au nom de la société** :

**1. Plantages (Sentry).** Les deux apps, l'API, le back-office et la page de suivi envoient
leurs plantages à Sentry, sans aucune donnée personnelle (ni numéro, ni nom, ni position, ni
code : `docs/SECURITE.md`).

1. Créer un compte sur sentry.io (offre gratuite « Developer »), **région des données : Union
   européenne** (Allemagne), au nom et avec l'adresse électronique de la société.
2. Créer un projet « tara » (plateforme : Node.js, peu importe, un seul projet sert à tout).
3. Dans le projet : Settings › Client Keys (DSN), copier l'adresse « DSN »
   (`https://…@o….ingest.de.sentry.io/…`).
4. Sur le serveur : `tara config`, partie 7, coller l'adresse. L'API, le back-office et la page
   de suivi redémarrent. Puis `tara apk` (et `tara aab`) pour que les apps la reçoivent.
5. Dans Sentry, Alerts : garder l'alerte par courriel « nouveau problème » (créée par défaut).
6. Dans Sentry, Settings › Security & Privacy : cocher « Data Scrubber » et
   « Prevent Storing of IP Addresses » (seconde barrière, l'envoi ne contient déjà rien).

Chaque plantage porte le service (`api`, `tracking`, `backoffice`, `tara-livreur`,
`tara-expediteur`) et la version (`TARA_RELEASE`, posée par `tara update` ; numéro de version
pour `tara aab`). Une même erreur part au plus une fois par minute par service.
Sans adresse, rien n'est envoyé.

**2. Échecs en série (SMS à l'équipe).** Quand **5 SMS** ou **5 paiements Mobile Money**
échouent à la suite, un SMS part vers les numéros de `OPS_ALERT_PHONES`, au plus une fois par
heure et par type (décision du 11/12). Un succès remet le compte à zéro. Si ce sont les SMS qui
sont en panne, le SMS d'alerte peut ne pas arriver : l'alerte est aussi envoyée à Sentry
(courriel) et écrite dans le journal (`tara logs api`). Seuil : `FAILURE_STREAK_ALERT` dans
`/opt/tara/api.env` (5 par défaut).

**3. Disponibilité (UptimeRobot).** Un service externe appelle `https://api.<domaine>/health`
toutes les 5 minutes, 24 h/24 ; l'objectif mesuré reste 99,5 % de 6 h à 23 h (recette N9).

1. Créer un compte sur uptimerobot.com (offre gratuite), au nom de la société.
2. « New monitor » : type HTTP(s), adresse `https://api.<domaine>/health`, intervalle 5 min.
3. Deux autres, même réglage : `https://suivi.<domaine>/` et `https://admin.<domaine>/`.
4. Contacts d'alerte : l'adresse électronique de la société ; installer l'app UptimeRobot sur
   le téléphone pour recevoir les alertes en notification.
5. Chaque mois, noter dans `docs/RECETTE.md` (N9) la disponibilité affichée (onglet « Reports »).
   Les alertes de nuit (23 h à 6 h) peuvent être ignorées si le serveur revient seul.

`/health` répond 200 quand l'API et la base répondent, 503 sinon.

## Appels gratuits (A1)

`tara update` installe le serveur d'appels **coturn**, ouvre les ports 3478 (udp et tcp) et
49160 à 49460 (udp) du pare-feu, tire `TURN_SECRET` au hasard et écrit dans `api.env` :
`TURN_URLS` (`turn:api.<domaine>:3478`, udp et tcp), `TURN_SECRET`, `TURN_TTL_SECONDS` (600).
Rien à saisir. Si l'hébergeur a son propre pare-feu (console du VPS), y ouvrir les mêmes ports.
Essai : un appel entre deux téléphones sur deux réseaux différents (`docs/RECETTE.md`).

## Ce qui tourne sur le serveur

| Service                    | Rôle                                                                              |
| -------------------------- | --------------------------------------------------------------------------------- |
| Caddy                      | HTTPS (certificats Let's Encrypt renouvelés automatiquement), seul service exposé |
| API                        | NestJS, mode production, tâches de fond                                           |
| Back-office, page de suivi | Next.js, Hono                                                                     |
| PostgreSQL + PostGIS       | base de données (l'API n'utilise que le compte restreint `tara_app`)              |
| Redis                      | positions des livreurs, files de tâches, limitation de débit (mot de passe)       |
| SeaweedFS                  | stockage objet compatible S3 (photos, notes vocales, pièces d'identité chiffrées) |
| coturn                     | serveur d'appels (relais de la voix quand les téléphones ne se joignent pas)      |
| OSRM                       | itinéraires et distances sur la carte du Cameroun                                 |

Fichiers : `infra/production/` (assemblage, commande `tara`, construction des apps), `Dockerfile` à la racine (images des services).
