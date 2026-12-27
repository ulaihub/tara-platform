# Sécurité de Tara

Principes : défense en profondeur (chaque risque est couvert par au moins deux protections), moindre privilège, aucun secret dans le code, minimisation des données personnelles. Aucun système n'est inviolable : l'objectif est de rendre une attaque coûteuse, d'en limiter les dégâts et de la détecter vite.

## Menaces prioritaires et protections en place

| Menace                                       | Exemple                                                                                 | Protections                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prise de compte client                       | Deviner un code SMS, voler un jeton                                                     | Codes hachés, 5 essais par code, numéro bloqué 24 h après 10 échecs ; sessions de 15 min ; jeton de rafraîchissement à usage unique, toute réutilisation ferme toutes les sessions ; compte relu en base à chaque requête                                                                                                                                                                                                                                                                                                                                                                                                              |
| Prise de compte de l'équipe                  | Détournement de carte SIM (« SIM swap ») d'un administrateur                            | Second facteur TOTP obligatoire ; sans vérification depuis moins de 12 h, les droits de l'équipe sont retirés sur toutes les routes ; anti-rejeu ; blocage après 5 échecs ; SMS d'alerte à l'activation et à la réinitialisation ; audit                                                                                                                                                                                                                                                                                                                                                                                               |
| Pompage de SMS                               | Faire envoyer des milliers de codes pour gonfler la facture                             | Numéros camerounais uniquement ; plafonds par numéro, par adresse IP et global sur 24 h ; au plafond global, seuls les clients existants reçoivent un code ; alertes à 80 % et 100 %                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Téléphones de test                           | Lire les codes d'un numéro sans avoir le téléphone                                      | Liste de 20 numéros au plus, choisie par root sur le serveur (`tara testeur`) ; messages gardés 24 h dans Redis, sur le réseau interne, lus par root seulement (`tara sms`) ; jamais un numéro de client réel, liste vidée avant l'ouverture au public                                                                                                                                                                                                                                                                                                                                                                                 |
| Fuite de données personnelles                | Copie de la base, consultation abusive, journaux                                        | Pièces d'identité chiffrées (AES-256-GCM, clé dérivée par usage) ; consultations auditées ; téléchargement en pièce jointe ; destinataires masqués après 30 jours ; journaux sans numéros ni jetons ; réponses non mises en cache                                                                                                                                                                                                                                                                                                                                                                                                      |
| Fraude financière                            | Payer moins, modifier une écriture, doubler un reversement                              | Prix recalculé par le serveur ; grand livre équilibré et en ajout seul, imposé par la base (trigger) ET par les droits ; idempotence ; verrouillage optimiste ; montant de chaque paiement contrôlé ; un seul reversement en cours par bénéficiaire ; validation par la finance au-delà d'un seuil ; rapprochement chaque nuit                                                                                                                                                                                                                                                                                                         |
| Faux paiements                               | Notification Mobile Money forgée ou rejouée                                             | Signature du prestataire vérifiée en temps constant ; statut et montant relus auprès du prestataire quand la signature ne couvre pas le contenu ; chaque notification traitée une seule fois ; montant comparé à celui demandé                                                                                                                                                                                                                                                                                                                                                                                                         |
| Détournement d'espèces                       | Livreur qui garde l'argent encaissé                                                     | Espèces détenues suivies dans le grand livre ; plafond par livreur, au-delà plus aucune course ; dépôt au bureau tracé et audité ; rapprochement des encaissements déclarés                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Vol par compte détourné                      | Carte SIM détournée pour vider un portefeuille                                          | Remboursements et retraits vers le seul numéro du compte ; numéro de reversement marchand modifié : reversements gelés 48 h et SMS à l'ancien numéro                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Téléphone déverrouillé emprunté ou volé      | Voir le solde, retirer l'argent, supprimer le compte                                    | Solde masqué par défaut ; code secret à 4 chiffres (ou empreinte) pour l'afficher, retirer et supprimer le compte ; code haché (scrypt + secret du serveur), bloqué après 5 erreurs, nouveau code seulement avec un code reçu sur le numéro ; empreinte : clé par téléphone, effacée quand le code change ; retraits vers le seul numéro du compte                                                                                                                                                                                                                                                                                     |
| Détournement de la part de Tara              | Changer le numéro qui reçoit les recettes, virer l'argent des livreurs                  | Numéro du compte « Recettes Tara » réglé sur le serveur seulement (root, `tara config`), jamais dans le dépôt ni modifiable depuis le back-office, affiché masqué ; avant chaque virement, l'argent chez le prestataire doit couvrir tout ce qui est dû aux autres, sinon rien ne part et alerte SMS ; un seul virement en cours (imposé par la base) ; suspension, relance et export tracés                                                                                                                                                                                                                                           |
| Fraude interne                               | Membre de l'équipe qui se crédite ou valide son propre reversement                      | Avoirs, dépôts et validations interdits sur son propre compte ; double authentification ; journal d'audit de chaque opération                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Harcèlement par invites                      | Faire sonner le téléphone d'autrui avec des demandes de paiement                        | Au-delà de 5 demandes sans réponse ou refusées en 10 minutes, le numéro n'est plus sollicité ; limitation par compte                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Compromission de l'API                       | Faille exploitée dans le code                                                           | Compte de base restreint : pas de modification de structure, pas de désactivation des protections, pas d'accès à l'historique des migrations ; en-têtes de sécurité ; CORS fermé par défaut ; refus de démarrer avec une configuration dangereuse                                                                                                                                                                                                                                                                                                                                                                                      |
| Chaîne d'approvisionnement                   | Dépendance piégée ou vulnérable                                                         | Versions verrouillées ; scripts d'installation des dépendances bloqués ; audit en CI ; Dependabot ; outils de CI épinglés et vérifiés par empreinte                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Attaques web classiques                      | Injection SQL, fichier piégé, énumération                                               | Requêtes paramétrées ; validation de chaque entrée ; type réel des fichiers contrôlé ; jetons publics aléatoires de 128 bits ; « introuvable » pour les ressources d'autrui                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Fraude à la livraison                        | Livreur qui devine un code, livraison déclarée sans remise                              | Codes à 4 chiffres hachés et bloqués après 5 erreurs (0,05 % de chances de deviner) ; photo et position GPS obligatoires ; remise **toujours avec le code** (R3 : plus de livraison déclarée sans code ; renvoi du code par SMS 3 fois au plus par course, livreur et page de suivi ensemble, 2 min d'écart ; le code n'est jamais affiché ni renvoyé par l'API) ; trajet de chaque course enregistré (points non modifiables, imposé par la base pour tous les comptes : déclencheur, PR 124) avec alertes au support : action validée à plus de 200 m de l'adresse, long arrêt avec le colis, position simulée, trajet coupé ; audit |
| Faux échec de livraison                      | Livreur qui déclare « client absent » sans s'être présenté ni avoir appelé              | Motif obligatoire, photo du lieu et position ; client absent, injoignable ou adresse introuvable seulement après 10 min d'attente à 300 m au plus du point de livraison (heure d'arrivée gardée par le serveur) ; 2 appels au destinataire passés depuis l'app à 5 min d'écart (seuls comptent les appels de la tentative en cours, jamais dans le futur) ; échec déclaré à plus de 200 m de l'adresse signalé au support ; décision laissée à l'expéditeur ou au support (tracée)                                                                                                                                                     |
| Espèces non reversées                        | Livreur qui garde l'argent encaissé                                                     | Solde prépayé (décision 36) : l'argent à encaisser est mis de côté sur le solde du livreur à l'acceptation et pris sur ce solde à l'encaissement, le marchand est crédité aussitôt ; le solde ne devient jamais négatif (comptes verrouillés à l'acceptation) ; espèces encore dues d'avant : dépôt sous 24 h, blocage, suspension ; audit                                                                                                                                                                                                                                                                                             |
| Abus du bouton SOS                           | Appuis répétés qui font envoyer des SMS en masse (coût, alertes ignorées)               | Maintien de 3 s ; 5 alertes par minute au plus ; une alerte déjà ouverte n'est pas doublée (l'équipe revoit la position, sans nouveaux SMS) ; renvoi au retour du réseau sans doublon (`clientEventId`)                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Détournement du temps réel                   | Écouter la position d'un livreur, se faire passer pour lui                              | Connexion Socket.IO authentifiée par le même jeton que l'API, coupée à son expiration ; suivi d'une commande réservé à l'expéditeur, au livreur et à l'équipe ; débit limité par connexion                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Faux accusés de remise                       | Webhook WhatsApp forgé pour déclencher des SMS                                          | Signature HMAC-SHA256 du corps brut vérifiée en temps constant ; un seul repli par message ; route désactivée sans configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Rattachement abusif à une agence (H11-1)     | Candidat qui essaie des codes au hasard pour se dire d'une agence                       | Code de 7 caractères tiré au hasard (environ 100 millions de possibilités) ; code inconnu et agence suspendue donnent la même réponse ; 5 erreurs par compte : blocage d'une heure (compteur Redis) ; le livreur confirme le nom de l'agence (seul le nom lui est montré, jamais le responsable ni son numéro) ; Tara vérifie l'agence à l'entretien et seule l'équipe peut la changer ensuite (journalisé)                                                                                                                                                                                                                            |
| Téléphone du livreur perdu, volé ou espionné | Lire la session ou la file d'actions, intercepter le trafic                             | Sauvegardes Android et transferts d'appareil désactivés ; HTTPS imposé (aussi sur Android 8 et 8.1) avec les seuls certificats du système ; code Dart obscurci dans les APK ; sessions dans le stockage chiffré du téléphone (Keystore Android, dans les deux apps) ; photo du profil (R10) gardée dans le dossier privé de l'app, effacée à la déconnexion                                                                                                                                                                                                                                                                            |
| Téléphone modifié ou app copiée (L10)        | Livreur sur un téléphone « rooté » ou avec une app trafiquée (fausse position, code lu) | Google Play Integrity : le serveur donne une preuve à usage unique (5 min), Google la signe avec son avis (app venue de Google Play, téléphone d'origine), le serveur seul juge (`DEVICE_INTEGRITY_MODE`) ; l'app cherche aussi elle-même les signes d'un téléphone modifié (`su`, Magisk, système de test) ; livreur refusé au passage en ligne avec un message clair (« enforce ») ; expéditeur jamais bloqué, résultat noté et visible de l'équipe ; Google injoignable : on laisse passer et on le note                                                                                                                            |

### Page « Devenir agence partenaire » (H11-1b)

- Route publique protégée par un code SMS (mêmes plafonds que la connexion : par numéro, par
  adresse IP, plafond global) ; session de 2 h gardée dans Redis (empreinte du jeton
  seulement), transmise par la page dans un cookie HttpOnly, SameSite=Lax, limité à `/agence`.
- Une agence par numéro ; 20 pièces en attente au plus ; 5 Mo, photo ou PDF vérifiés sur le
  contenu ; pièces chiffrées comme celles des livreurs (rotation de clé comprise).
- Le responsable ne voit que son agence et l'état de ses pièces, jamais le nom de l'équipe.

### Compte des agences (H11-2)

- Code PIN de l'agence (4 chiffres, codes trop simples refusés) haché avec scrypt et le secret
  du serveur, comme celui des utilisateurs ; 5 erreurs : bloqué 30 minutes ; nouveau code
  seulement avec le code actuel ou un code SMS reçu sur le numéro du responsable.
- PIN demandé pour retirer et pour changer le numéro de retrait ; un changement de numéro
  gèle les retraits 48 h ; un seul retrait en cours par agence (index unique en base) ; clé
  de demande à usage unique (un double envoi ne retire qu'une fois).
- Aucune dette : un déclencheur en base refuse toute écriture qui mettrait un compte
  d'agence sous zéro, même lancée à la main.
- Numéro du service client de l'agence : le seul visible du destinataire, retiré de la page de
  suivi à la fin du délai de réclamation ; celui du responsable ne sort jamais de l'API publique.
- Nouvelle donnée : numéro Mobile Money de retrait de l'agence (registre, traitement 9).

### Espace agence (H11-4)

- L'agence ne voit que les livreurs rattachés à elle (requête filtrée par son identifiant,
  testée) : nom, téléphone, véhicule, état, photo du visage ; jamais les pièces, le garant
  ni le contact d'urgence. Photo servie sans cache (`no-store`).
- Reconnaissance du livreur et attestation gardées au journal d'audit, datées, avec le
  numéro du responsable masqué ; Tara ne peut valider un livreur d'agence qu'après.
- Alerte de solde : au plus un SMS par jour, écrit d'abord en base (jamais deux envois).

### Tableaux de bord (H11b)

- « Mon activité » (`GET /public/agency-portal/activity`) : filtrée par l'agence de la
  session ; ses livreurs seulement, jamais ceux d'une autre agence ni les livreurs Tara (testé).
- « Évolution de Tara » (`GET /admin/metrics/growth`) : de l'argent, donc **direction et
  finance** seulement (refusé aux autres rôles, testé ; la partie n'est pas montrée).

### Remontée des plantages et alertes (L7)

- Plantages envoyés à Sentry (région Union européenne) par un petit envoi maison, sans la
  bibliothèque de Sentry : le même fichier pour l'API, la page de suivi et le back-office
  (`apps/api/src/common/monitoring/error-report.ts`, copies vérifiées identiques par les
  tests), son équivalent Dart pour les deux apps (`packages/tara_core/lib/monitoring/`).
- **Rien de personnel ne part** : type de l'erreur, message nettoyé (numéros, adresses
  électroniques, positions, jetons, liens secrets, paramètres d'adresse et nombres de
  4 chiffres ou plus remplacés), pile d'appels (fichier, fonction, ligne), service, version.
  Jamais l'utilisateur, la requête, les en-têtes, le corps, l'adresse IP, ni l'adresse réelle
  (seulement la route type, `/v1/orders/:id`). Les erreurs de base de données gardent leur code
  et la première ligne seulement (la suite peut citer des valeurs). Testé avec des exemples
  communs à l'API et aux apps.
- Nouveau secret : `SENTRY_DSN` (`tara config`, partie 7). Ce n'est pas un vrai secret (il
  figure dans les apps publiées, il permet seulement d'envoyer des plantages) ; le changer dans
  Sentry s'il est abusé, puis `tara config` et `tara apk`.
- Échecs en série : 5 SMS ou 5 paiements de suite préviennent l'équipe par SMS (une fois par
  heure), Sentry et le journal.
- Disponibilité surveillée de l'extérieur (UptimeRobot, `/health`).

### Appels gratuits (A1)

- Appel possible seulement entre les deux participants d'une course ouverte ; un tiers reçoit 404.
  Numéros jamais envoyés à l'autre. Lancements limités à 10 par minute, messages de
  négociation à 120 par minute par connexion.
- Voix chiffrée de bout en bout par WebRTC (DTLS-SRTP), **jamais enregistrée** ; seule la trace
  est gardée (`order_calls` : course, qui, quand, issue, durée).
- Destinataire (A2) : accès par le seul jeton du lien de suivi, pendant la course ouverte ; un
  appel d'une autre course renvoie 404. La page ne reçoit ni numéro ni code de livraison. Micro
  autorisé seulement sur `/t/*` (`Permissions-Policy: microphone=(self)`), demandé au moment de
  l'appel. Routes publiques limitées (240 relectures, 10 appels et 120 messages par minute),
  boîte aux lettres bornée (400 messages, 15 minutes). SMS d'appel : un toutes les 2 minutes par
  course au plus (coût et harcèlement), jamais quand la page est ouverte.
- coturn : identifiants valables 10 minutes signés avec `TURN_SECRET`, relais interdit vers les
  adresses privées et locales (pas d'accès au réseau interne du serveur), quotas par compte.

## Contrôles automatiques à chaque pull request

- Audit des dépendances de production : la CI échoue sur une vulnérabilité élevée ou critique.
  Les failles des dépendances indirectes se corrigent par `overrides` dans `pnpm-workspace.yaml`
  (PR 115 : `engine.io` 6.6.13 et `ws` 8.23 du temps réel, `cross-spawn` 7.1.1 de Prisma).
- Recherche de secrets dans tout l'historique Git (gitleaks).
- Tests de sécurité (`apps/api/test/security.db-spec.ts`, `privacy.db-spec.ts`, `db-guards.db-spec.ts`), exécutés avec le compte restreint de la base.
- Garde de toutes les routes (`route-guards.db-spec.ts`) : chaque route `/admin` est réservée à des rôles de l'équipe, et seules les routes publiques revues une à une s'ouvrent sans connexion.
- Repères de la carte sans connexion (`GET /v1/public/landmarks`, PR 104) : noms de lieux publics (OpenStreetMap, équipe) et leur position, **aucune donnée personnelle** (ni auteur ni date) ; limité à 60 lectures par minute ; la page web les garde 10 minutes en mémoire.
- Repères proposés par les livreurs (PR 105) : au plus 10 par livreur et par 24 h, refus hors
  zone, inactifs jusqu'à la décision de l'équipe (validation tracée au journal). Donnée
  personnelle : l'auteur d'une proposition (l'équipe ne voit que prénom et initiale) ; le
  point est celui du lieu, la position du livreur n'est pas gardée à part.
- Lint strict, typage, contrat OpenAPI à jour.

Dépendance de développement signalée et acceptée : `minimatch` (gravité modérée), utilisée seulement par l'outil de build NestJS, absente de l'API en production.

## Secrets et clés

Les secrets vivent sur le serveur, jamais dans le dépôt : tirés au hasard par `tara install` dans `/opt/tara/compose.env` (mots de passe internes) et `/opt/tara/api.env` (secrets de l'API et clés des prestataires saisies par `tara config`), lisibles par root seulement (voir [`DEPLOIEMENT.md`](DEPLOIEMENT.md)). Les valeurs de `apps/api/.env.example` sont factices.

Les clés d'API Firebase de `apps/rider/lib/firebase_options.dart` et `apps/client/lib/firebase_options.dart` ne sont pas des secrets : elles identifient le projet et figurent dans tout APK publié (exceptions de gitleaks, `.gitleaks.toml`, comme le faux serveur du code secret des tests `packages/tara_test/lib/fake_pin.dart`, PR 115). Avant le pilote : les restreindre aux apps `cm.tara.rider` et `cm.tara.app` et à leur empreinte de signature dans la console Google Cloud, et vérifier que Firestore et Storage, inutilisés, ne sont pas ouverts.

| Secret                     | Rôle                                                                                                                                                                                                                                                | Rotation                                                                                                                                                                                                                                                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `JWT_SECRET`               | Signature des jetons d'accès                                                                                                                                                                                                                        | Mettre l'ancien dans `JWT_SECRET_PREVIOUS`, le nouveau dans `JWT_SECRET`, déployer, retirer l'ancien 15 minutes plus tard. Aucune déconnexion.                                                                                                                                                                                            |
| `CODE_HASH_SECRET`         | Hachage des codes SMS et des codes colis                                                                                                                                                                                                            | Possible à tout moment : les codes en cours deviennent invalides (régénérer les codes d'enlèvement des commandes ouvertes).                                                                                                                                                                                                               |
| `STORAGE_ENCRYPTION_KEY`   | Chiffrement des pièces KYC et des secrets TOTP                                                                                                                                                                                                      | Mettre l'ancienne dans `STORAGE_ENCRYPTION_KEY_PREVIOUS`, la nouvelle dans `STORAGE_ENCRYPTION_KEY`, déployer, lancer `pnpm --filter @tara/api storage:rotate-key` (rechiffre tout, peut être relancé), retirer l'ancienne une fois le script terminé sans élément illisible. Garder l'ancienne clé avec les sauvegardes qu'elle chiffre. |
| Clé des sauvegardes        | Chiffrement des sauvegardes (`/opt/tara/cle-sauvegarde.txt`, root seulement, créée par `tara update` ; copie hors du serveur avec `tara cle-sauvegarde`)                                                                                            | Renommer le fichier, lancer `tara backup` (nouvelle clé), puis `tara cle-sauvegarde`. Garder l'ancienne clé tant que des sauvegardes l'utilisent : `tara restore` la demande.                                                                                                                                                             |
| Clés d'envoi des deux apps | Signature des fichiers `.aab` pour Google Play : `/opt/tara/play/cles` (root seulement, créées par `tara aab`, copie hors du serveur), passées au conteneur de construction par l'environnement (`TARA_RIDER_KEYSTORE_*`, `TARA_CLIENT_KEYSTORE_*`) | Google Play signe l'app avec sa propre clé ; la clé d'envoi perdue ou volée se remplace sur demande dans la Play Console.                                                                                                                                                                                                                 |
| `SENTRY_DSN`               | Adresse d'envoi des plantages vers Sentry (API, back-office, page de suivi, apps)                                                                                                                                                                   | Nouvelle clé dans Sentry (Client Keys), puis `tara config` partie 7 et `tara apk` ; désactiver l'ancienne.                                                                                                                                                                                                                                |
| `TURN_SECRET`              | Signature des identifiants temporaires du serveur d'appels coturn (créé par `tara install` ou `tara update`)                                                                                                                                        |
| Mots de passe PostgreSQL   | Comptes `tara_migrator` et `tara_app`                                                                                                                                                                                                               | Rejouer `infra/postgres/roles.sql` avec les nouveaux mots de passe, puis redéployer.                                                                                                                                                                                                                                                      |

## Base de données en production

1. Créer la base avec un compte administrateur, puis exécuter `infra/postgres/roles.sql` (commande en tête du fichier).
2. Lancer `pnpm db:deploy` avec `MIGRATION_DATABASE_URL` (compte `tara_migrator`).
3. Rejouer `infra/postgres/roles.sql` pour appliquer les droits aux nouvelles tables.
4. L'API utilise uniquement `DATABASE_URL` avec le compte `tara_app`, en connexion chiffrée (`sslmode=require`).
5. Sauvegardes chiffrées, restauration testée chaque trimestre (30 jours gardés et `tara restore` : fait, L6 ; chiffrées avec `age` dès leur création : fait, 27/12/2026).

## Procédures humaines

**Équipe Tara**

- La double authentification s'active le jour même de l'attribution d'un rôle d'équipe. Ne jamais partager un code ni le QR code d'enrôlement.
- Téléphone perdu ou volé : prévenir un administrateur, qui réinitialise le second facteur (toutes les sessions sont fermées).
- Départ d'un membre : retrait des rôles le jour même.

**Support client**

- Ne jamais demander à un client de lire un code reçu par SMS : un code ne se donne qu'à l'application.
- Ne jamais changer un numéro de téléphone ni un numéro de reversement sur simple appel : vérification d'identité écrite.
- La validation d'une livraison sans code (E4) exigera une double validation au-delà d'un montant à fixer (phase 4).

**Développeurs et prestataires**

- Accès au dépôt et à l'hébergement limités au strict nécessaire, retirés en fin de mission.
- Aucune donnée de production sur les postes de travail.
- Contrats avec clause de confidentialité et de cession des droits sur le code.

## Réponse à un incident

1. **Détecter** : alertes des journaux (numéro bloqué, plafond SMS, second facteur bloqué, erreurs 500 avec leur identifiant de requête).
2. **Contenir** : suspendre le compte concerné, révoquer les sessions, changer le secret exposé.
3. **Évaluer** : grâce au journal d'audit, établir les données et les personnes touchées.
4. **Notifier** : l'APDP et les personnes concernées selon la loi n° 2024/017 (délais et forme à faire préciser par le juriste).
5. **Corriger et documenter** : correctif, test qui reproduit le problème, retour d'expérience écrit.

Données des véhicules (PR 119) : les nouvelles pièces (permis B, visite technique, assurance
des marchandises) sont des pièces KYC comme les autres (chiffrées, consultations auditées) ;
la page de suivi publique montre en plus la marque et la couleur du véhicule, jamais le
numéro du livreur hors course.

## Reste à faire, par phase

| Phase | Mesure                                                                                                                                                                                                                                                                                                                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2     | Fait : limitation de débit partagée (Redis), temps réel authentifié, webhook signé, SMS Orange avec secours Twilio et alertes de volume                                                                                                                                                                                                                                                          |
| 3     | Fait : signature et dédoublonnage des notifications Mobile Money, plafonds et validation des reversements, rapprochement. Reste : seuils de détection de fraude à régler avec les données du pilote                                                                                                                                                                                              |
| 4, 5  | Fait : pas de sauvegarde Android, HTTPS imposé, code obscurci, signature par clé d'envoi, sessions dans le stockage chiffré (deux apps), Play Integrity et détection des téléphones modifiés (L10). Reste : allumer le contrôle après la mise en ligne sur Google Play (`tara config`, partie 8)                                                                                                 |
| 7     | Fait : revue de sécurité (ci-dessous), garde de toutes les routes testée, rotation de `STORAGE_ENCRYPTION_KEY` outillée, test de charge. Stockage objet compatible S3 branché (`STORAGE_DRIVER=s3`, compartiment privé, pièces d'identité chiffrées avant envoi). Reste au déploiement : HTTPS partout, protection anti-DDoS, sauvegardes chiffrées, test d'intrusion par un prestataire externe |

## Revue de sécurité de la phase 7 (13 novembre 2026)

Périmètre : back-office (H1 à H8) et routes `/admin`, modèle de prix (tarif pro, primes), routes publiques, dépendances, chiffrement du stockage. **Aucun défaut critique ni majeur.**

- **Droits** : les 73 routes `/admin` (sur 176) exigent un rôle de l'équipe (et donc le second facteur) ; vérifié par un test sur toutes les routes. Un administrateur ne peut ni se retirer ses propres droits ni supprimer le dernier administrateur.
- **Routes sans connexion** : 15 (16 avec les repères de la carte, PR 104), revues une à une (santé, textes légaux, configuration publique, connexion par SMS, pages par jeton aléatoire, avis signés des prestataires). Liste figée dans le test.
- **Traçabilité** : chaque action du back-office qui modifie quelque chose (tarifs, promotions, primes, zones, commandes, équipe, finance, support, livreurs) est inscrite au journal d'audit.
- **Entrées** : formes des zones validées par PostGIS, export comptable protégé contre les formules de tableur, requêtes SQL paramétrées, aucun HTML injecté dans les pages.
- **Back-office** : session chiffrée dans un cookie `httpOnly`, `SameSite=Strict` ; politique de contenu stricte avec nonce, pas d'affichage dans un cadre.
- **Dépendances de production** : aucune vulnérabilité connue (`pnpm audit`).
- **Corrigé** : rotation de la clé de chiffrement du stockage (lecture avec l'ancienne clé pendant la transition, script de rechiffrement testé, écriture atomique des fichiers).

Points à surveiller pendant le pilote (risques faibles, montants plafonnés), avec les contrôles ajoutés par cette revue :

| Point                    | Pourquoi                                                                                                 | Mesures en place                                                                                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prime d'approche (200 F) | Calculée sur la position envoyée par le téléphone : un livreur pourrait se déclarer loin pour la toucher | Positions simulées signalées ; à la fin de chaque course avec prime, le trajet enregistré jusqu'au vendeur est comparé à la distance annoncée : moins de la moitié parcourue, alerte `APPROACH_BONUS` au support |
| Primes de renfort        | Un répartiteur peut en créer (5 000 F par course et 7 jours au plus)                                     | Plafonds, journal d'audit, arrêt à tout moment ; SMS aux administrateurs à chaque prime créée par un répartiteur                                                                                                 |
