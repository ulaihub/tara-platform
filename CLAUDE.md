# Tara : consignes pour Claude

Lu au début de chaque conversation. Mémoire du projet : `docs/DECISIONS.md` (règles validées),
`docs/HISTORIQUE.md` (tout ce qui a été fait, PR par PR), `docs/LOTS_A_VENIR.md` (la suite). **À la fin de chaque lot, mettre à jour « État et suite »
ci-dessous (et le tableau d'avancement du README) dans la même branche que le lot.**
Rester court : ce fichier est relu à chaque message.

## Le porteur du projet

- Non technique : répondre en **français simple**, sans jargon, avec des captures pour montrer.
- Il décide ; je propose avec une recommandation, puis j'attends son accord.

## Règles de travail (toujours en vigueur)

- Une branche par lot, jamais de travail direct sur `main`, jamais de force-push.
- Ouvrir une demande de fusion (PR) et fusionner **seulement** quand il écrit « ouvre et fusionne ».
  Montrer les résultats (tests, captures) avant.
- Respecter les maquettes (`docs/design/maquettes`, outils dans `tools/design/README.md`).
- Tester avant de conclure ; dire franchement ce qui échoue ou n'a pas été fait.
- **Argent** : ne jamais changer une règle d'argent (frais, soldes, dettes, partage) sans son accord.
- Points juridiques : à faire valider par son avocat.
- Secrets : jamais dans le dépôt ni dans la conversation (clés Sebpay, compte de service Firebase,
  `google-services.json`). Les clés Sebpay « live » doivent être régénérées.
- Données fictives seulement (tests, démo, captures).
- Le **code de livraison** n'est jamais affiché (le lien de suivi peut circuler) : envoyé par SMS seulement.
- Commits et PR : pas de nom de modèle d'IA.

## Fichiers à tenir à jour (dans la branche du lot qui les concerne)

- `docs/HISTORIQUE.md` + `docs/historique/PR-NNN.md` : à chaque fusion, la ligne et le texte de la PR.
- `docs/DECISIONS.md` : toute nouvelle décision du porteur (règle, montant, choix d'apparence).
- `docs/LOTS_A_VENIR.md` : instructions détaillées de chaque lot à venir ; retirer un lot fini,
  ajouter toute nouvelle demande du porteur avec le même niveau de détail.
- `CLAUDE.md` « État et suite » et le tableau du `README.md` : à chaque lot.
- `docs/design/maquettes/INVENTAIRE.md` : écrans rendus fidèles, écarts restants.
- `docs/API.md` (et `apps/api/openapi.json`) : toute route ajoutée ou changée.
- `docs/juridique/*.md` : toute règle d'argent ou de responsabilité (nouvelle version des
  conditions, à faire relire par l'avocat).
- `docs/SECURITE.md` : nouvelle protection, nouveau secret ou nouvelle donnée personnelle
  (et `docs/juridique/registre-des-traitements.md`).
- `docs/DEPLOIEMENT.md` : nouvelle variable de configuration ou étape sur le serveur.
- `docs/ARCHITECTURE.md` : nouveau composant ou décision technique.
- `docs/PLAN_DES_PHASES.md` : phase terminée ou ajoutée.
- README de l'app ou du paquet touché (`apps/*/README.md`, `packages/*/README.md`, `tools/design/README.md`).

## Commandes utiles

- Installation : voir « Démarrage rapide » du README (`pnpm install`, `pnpm infra:up`, …).
- Serveur : `pnpm --filter @tara/api test`, puis tests base de données `pnpm --filter @tara/api test:db`,
  puis couverture (80 %) `pnpm --filter @tara/api test:rules-coverage`
  (Docker ouvert ; jamais deux lancements en même temps). Après un changement d'API :
  `pnpm --filter @tara/api openapi`. Une nouvelle route publique va dans `PUBLIC_ROUTES`
  de `apps/api/test/route-guards.db-spec.ts`.
- Page web (`apps/tracking`) et back-office : `pnpm --filter <nom> test`.
- Apps Flutter (`apps/client` expéditeur, `apps/rider` livreur) : `flutter test`,
  captures `flutter test --update-goldens` **sous Linux** (sous Windows : Docker,
  `tools/design/captures-linux.sh`), `dart format -l 120 .`, textes ajoutés avec
  `tools/arb_ins.py` puis `flutter gen-l10n`.
- Serveur de production (VPS) : `tara update` puis `tara apk` (voir `docs/DEPLOIEMENT.md`).

## État et suite (mis à jour le 27/12/2026, frais de l'agrégateur)

Fait récemment : **frais de l'agrégateur** (Sebpay ajoute lui-même ses 6 % : Tara ne les ajoute plus une deuxième fois, elle les annonce ; le livreur paie les frais de ses recharges ; conditions livreurs 2026-12.6), **course complète en un seul test** (PR 163, L13 : `apps/api/test/full-course.db-spec.ts`, de l'inscription du livreur au relevé, avec solde du livreur trop bas puis rechargé ; montants écrits à la main d'après les règles ; aucune règle d'argent changée), **sauvegardes chiffrées** (PR 162 : outil `age`, anciennes chiffrées par `tara update`, clé montrée par `tara cle-sauvegarde` avec rappel tant qu'elle n'est pas copiée, demandée par `tara restore` sur un serveur réinstallé), **contact du destinataire** (page de suivi : nom et service client de l'agence du livreur, sinon support Tara qui transmet sans trancher ; numéro choisi par l'agence sur `/agence` ou par l'équipe ; « À savoir » 2026-12.6), **« À savoir pour le destinataire » officiel 2026-12.5** (texte de l'avocat : Tara ne traite aucune réclamation ; phrase « colis abîmé » de la page de suivi alignée ; affiché sur la nouvelle page `/a-savoir`, lien en bas de la page de suivi), **politique de confidentialité officielle 2026-12.5** (texte de l'avocat : responsable reformulé, cloisonnement par agence, Sentry ajouté aux prestataires, 25 % en utilitaire ajouté), **textes affichés aux agences 2026-12.5** (page `/agence` : « Vos données » avec l'exploitant provisoire, attestation avec l'engagement de responsabilité de l'agence, attestations d'avant le 21/12 à refaire ; base du contrat agences dans `docs/juridique/textes-agences.md`), **registre des traitements officiel 2026-12.5** (responsable et référent provisoires remplis, plus aucun blanc « À COMPLÉTER », politique de confidentialité 2026-12.1 alignée), **conditions livreurs officielles 2026-12.5** (texte de l'avocat ajusté : commission 30 %, 25 % en utilitaire, 20 % agence ; retraits 50/50 ; le livreur répond seul envers l'expéditeur, rien pris sur son solde ni au garant pour un colis ; garant limité aux sommes dues à Tara ; contrat papier aligné), **conditions expéditeurs officielles 2026-12.5** (texte de l'avocat : Tara plateforme de mise en relation, ne répond d'aucun colis ; ajusté pour suivre l'app : 2 minutes d'agence, commissions 20/30 %, SMS des indépendants payés par Tara, retraits 50/50, 1 % renommé « frais de déclaration de valeur » ; textes de l'app et « À savoir » du destinataire 2026-12.2 alignés ; bureau à Bali), **`tara config` vérifie les réponses** (fournisseur de SMS, codes par WhatsApp, contrôle des téléphones : la question est reposée en cas de faute ; « twillio » avait arrêté l'API après `tara update` le 17/12), **correction de l'annulation après l'enlèvement** (refusée aussi quand le destinataire a payé les frais en espèces ; la course d'essai TR-7C3335 corrigée par `tara update` : 1 000 F repris au compte particulier qui l'avait envoyée et rendus au livreur), **annulation d'une course après l'enlèvement** (back-office, dispatch et administrateurs : raison obligatoire, expéditeur remboursé de tout, livreur non payé et frais en espèces repris sur son solde, refusée si le destinataire a payé ou paie ; le livreur est prévenu de garder le colis), **appels gratuits livreur ↔ destinataire** (PR 150, A2 : depuis la page de suivi, WebRTC du navigateur, la page relit toutes les 3 s, SMS « Votre livreur Tara vous appelle » si elle est fermée, un au plus toutes les 2 minutes par course ; écran repris des maquettes des apps ; « Livreur → Destinataire » au back-office), **appels gratuits livreur ↔ expéditeur** (PR 148, A1 : appel par internet dans les deux apps, « Appel normal » toujours possible, sonnerie par notification prioritaire, serveur coturn installé par `tara update`, trace sur la fiche de la course du back-office, voix jamais enregistrée ; paquet `packages/tara_call` ; app installée jusqu'à 45 Mo), **protections du téléphone** (PR 147, L10 : Google Play Integrity vérifié par le serveur, preuve à usage unique, contrôle local des téléphones « rootés » ; livreur refusé au passage en ligne en mode « enforce », expéditeur seulement noté, Google injoignable = on laisse passer ; pastille sur les fiches livreur et support ; coupé par défaut, `tara config` partie 8 ; les sessions étaient déjà chiffrées dans les deux apps), **couverture des règles importantes** (PR 144, L9 : tarification, attribution et argent couverts à 80 % des lignes et plus, imposé par `test:rules-coverage` dans la CI ; 22 tests ajoutés ; tests de rapprochement du soir corrigés), **mesures** (PR 143, L8 : `tara apk` refuse une app de plus de 25 Mo, photos réduites sous 150 Ko avant l'envoi, pièces comprises, fiche de mesures du téléphone dans `docs/RECETTE.md`), **surveillance** (PR 142, L7 : plantages des apps, de l'API, du back-office et de la page de suivi vers Sentry sans donnée personnelle, envoi écrit chez nous ; SMS à l'équipe après 5 SMS ou 5 paiements échoués de suite, une fois par heure ; mode d'emploi UptimeRobot), **sauvegardes gardées 30 jours et restauration** (PR 141, L6 : `tara restore [date]` essaie dans une base à part et vérifie le grand livre ; `--remplacer` remet en service après « REMPLACER » ; essayé en local), **position du livreur toutes les 60 s à l'arrêt** (PR 140, L11 : au plus tard 75 s, le serveur garde 90 s), **page de la politique de confidentialité** (PR 138, L12 : `/confidentialite` sur la page de suivi, lue dans `docs/juridique/politique-confidentialite.md`, blancs « [À COMPLÉTER] » surlignés), **tableaux de bord** (PR 137, H11b : « Évolution de Tara » dans Indicateurs pour la direction et la finance — gains par origine, coûts, croissance du dernier mois terminé, classement des agences, virements « Recettes Tara » ; « Mon activité » sur `/agence` — courses par mois, part de Tara, ses meilleurs livreurs seulement ; tout lu dans le grand livre), **espace agence** (PR 136, H11-4 : « Mes livreurs » sur `/agence`, l'agence reconnaît le livreur — attestation datée — avant que Tara le valide, « Je ne le connais pas » le rend à Tara, alerte de solde bas par SMS et bandeau), **répartition des courses d'agence** (PR 135, H11-3 : 2 minutes réservées aux livreurs de l'agence puis à tous, plafond de 150 000 F d'espèces par jour au niveau 1, frais en espèces de l'agence hors du solde de son livreur), **compte des agences** (H11-2 : compte avec code PIN sur la page `/agence`, recharge, retraits 1 par semaine au niveau 1 et gelés en mode restreint, part de Tara 20 % + 50 F de SMS mise de côté pour les courses en espèces, l'agence payée à la fin quand son livreur fait la course, aucune dette imposée par la base, fiche Agences du back-office), **pièces des agences et deux niveaux** (PR 133, H11-1b : page « Devenir agence partenaire » `/agence` avec code SMS, pièces chiffrées vérifiées dans Boutiques › Agences, en attente / démarrage encadré / vérifiée, limites 5 livreurs et 10 boutiques, RCCM et NIU sous 30 jours avec rappels et mode restreint), **agences partenaires en base** (PR 132, H11-1 : code d'agence à l'inscription avec « C'est bien votre agence ? », blocage d'une heure après 5 erreurs, onglet Boutiques › Agences avec fiche (responsable, RCCM, NIU, adresse), agence corrigée par l'équipe sur les fiches livreur et boutique), **compte « Recettes Tara »** (PR 131, H11a : virement de la part de Tara chaque lundi 8 h, contrôle Sebpay, report sous 30 000 F, Finance › Recettes Tara), **agences partenaires cadrées** (PR 129 : décisions H11, lots H11a, H11 et H11b), **Google Play préparé** (PR 128, L5 : `tara aab` fabrique les deux apps
signées avec la clé d'envoi, version qui monte ; fiche `docs/PLAY_STORE.md`), **liste de recette** (PR 127, L3 : `docs/RECETTE.md`, 9 faits, 4 pas
faits, 5 en attente du porteur, 11 à vérifier sur 29), **paquets de notifications à jour** (PR 126, L4 : firebase_core 5.2.0,
firebase_messaging 17.1.0, dans les deux apps ; Dependabot 85 et 86 à fermer), **trois tests qui échouaient parfois rendus fiables** (PR 125, L2 :
notifications, simulateur accéléré 20 fois au lieu de 40, Mobile Money), **trajet des courses non modifiable, même par le propriétaire de la table**
(PR 124, L1 : déclencheur en base), **bouton retour rond et champ téléphone à drapeau partout** (PR 122, R7 et
R8), **bouton principal à 40 px partout et présentation sans chevauchement**
(PR 120, R9 et R6 ; R4 clos : pas de retouche des écrans),
**voitures et utilitaires** (PR 119, R12 : « Mon véhicule », pièces selon le véhicule, choix
« Véhicule » de l'expéditeur, renfort voiture au prix moto ; conditions livreurs 2026-12.2 et
expéditeurs 2026-12.1), **app livreur R11 et R10** (PR 118), **portefeuille de l'app
expéditeur** (PR 116, R5), **argent et courses bloquées** (PR 114 : R1 à R3). Sous Windows,
captures de référence dans Docker (`tools/design/captures-linux.sh`), Flutter depuis PowerShell.

À faire : le tableau « Ordre de travail » de `docs/LOTS_A_VENIR.md` est terminé jusqu'à A2 ; suite proposée le 27/12, **à faire accepter par le porteur** : L14, L15, L16, et prévenir
le livreur dont le solde est trop bas pour une course (constat du L13). Reste aussi la
recette (`docs/RECETTE.md`) et les tâches du porteur ci-dessous. Phase 7 finie quand
`docs/RECETTE.md` est tout coché.

Plus tard, au signal du porteur : autre agrégateur de paiement (minimum de retrait, petits
soldes) ; code de livraison aussi par WhatsApp ; changer sa photo depuis le profil (avec
nouvelle validation).

À lui rappeler : laisser Sebpay sur « Client supporte les frais » pour l'API ; demander à Sebpay pourquoi 6 % au lieu de 3,5 % et si cela couvre l'envoi ; valider le plan « Nouveau paiement à la livraison » (`docs/LOTS_A_VENIR.md`) ; faire valider par l'avocat les conditions livreurs 2026-12.6 (`docs/juridique/README.md`, point 26) ; après `tara update`, lancer `tara cle-sauvegarde` et garder la clé hors du serveur ; faire valider par l'avocat le contact du destinataire et « À savoir » 2026-12.6 (`docs/juridique/README.md`, point 25) ; demander à chaque agence son numéro de service client ; après `tara update`, ses agences qui avaient attesté doivent attester de nouveau sur `/agence` avant de reconnaître un livreur ; faire rédiger par l'avocat le contrat et les CGU agences à partir de la partie 4 de `docs/juridique/textes-agences.md` ; après `tara update`, tous les expéditeurs et tous les livreurs acceptent les conditions 2026-12.5 à l'ouverture de l'app ; faire signer le nouveau contrat de partenariat et le nouvel engagement du garant aux livreurs ; faire relire par l'avocat le point 20 de `docs/juridique/README.md` (garant, 25 % en utilitaire) ; vérifier le point GPS du bureau de Bali (`OFFICE_LATITUDE`/`OFFICE_LONGITUDE`, mis au centre de Bali) ; faire relire par l'avocat le point 19 de `docs/juridique/README.md` (frais de déclaration de valeur, avoir) ; donner un e-mail du service client et l'adresse précise du bureau ; faire relire par l'avocat l'annulation après l'enlèvement (`docs/juridique/README.md`, point 18) ; après `tara update`, faire l'essai des appels avec le destinataire de `docs/RECETTE.md` (page ouverte, page fermée et SMS, appel depuis la page) ; après `tara update` (coturn et ports), essayer un appel entre deux téléphones sur deux réseaux, noter le poids affiché par `tara apk` (45 Mo installée au plus), faire relire par l'avocat le paragraphe « Appels gratuits » de la politique de confidentialité (destinataire et SMS d'appel compris) et fixer la durée de conservation de la trace des appels ; après la mise en ligne sur Google Play, lier le projet Google Cloud et activer l'API Play Integrity, puis `tara config` partie 8 en `observe` une semaine, puis `enforce` (`docs/DEPLOIEMENT.md`) ; faire valider par l'avocat le refus d'un livreur au téléphone modifié et la ligne Google Play Integrity de la politique de confidentialité (`docs/juridique/README.md`, point 17) ; remplir la fiche de mesures de `docs/RECETTE.md` (section 4) sur un téléphone de 2 Go, et noter les poids affichés par `tara apk` ; ouvrir au nom de la société un compte Sentry (région Union européenne) et un compte UptimeRobot, suivre `docs/DEPLOIEMENT.md` « Surveillance » (`tara config` partie 7, puis `tara apk`), noter chaque mois la disponibilité dans `docs/RECETTE.md` (N9), montrer Sentry à l'avocat (transfert hors du Cameroun, registre) ; après `tara update`, lancer `tara restore` sur le serveur (PR 162 : première installation de `age` à surveiller), noter le résultat dans `docs/DEPLOIEMENT.md`, puis recommencer chaque trimestre ; garder `STORAGE_ENCRYPTION_KEY` et une copie des sauvegardes hors du serveur ; à l'immatriculation de la SARLU, ajouter RCCM, NIU et nom de la société dans les textes (nouvelle version) ; faire relire la politique de confidentialité par l'avocat, puis donner l'adresse `/confidentialite` à Google Play ; décider si les frais de SMS des agences entrent dans les virements « Recettes Tara » (aujourd'hui non, H11b l'a révélé) ; faire relire par l'avocat l'attestation des agences et ce qu'elles voient de leurs livreurs (H11-4, et notes et délais de « Mon activité », H11b), et lui demander les autorisations d'exercer ; faire relire par l'avocat les règles d'argent du compte agence (`docs/juridique/README.md`) avant de le mettre en service ; faire relire par l'avocat le texte « Vos données » de la page `/agence` ; après `tara update`, ses agences déjà créées sont « en attente » (pièces à valider, puis « Valider le niveau 1 ») ; demander à l'avocat quelles autorisations une agence (et Tara) doit avoir, et faire rédiger le contrat et les CGU agences ; créer ses agences dans Boutiques › Agences et donner à chacune son code (après `tara update`) ; régler le numéro « Recettes Tara » par `tara config` (partie 6) après `tara update` ; Google Play (`docs/PLAY_STORE.md` : compte, relire la fiche, `tara aab`,
copier `/opt/tara/play/cles` hors du serveur, testeurs, désinstaller les apps de test) ; essai de 100 courses sur 3 téléphones de 2 Go et démonstration complète
(recette C1 et C2) ; déclaration APDP, avis sur l'hébergement, test d'intrusion externe, comptes
au nom de sa société (`docs/RECETTE.md`) ; faire relire par l'avocat les conditions 2026-12.1 (expéditeurs et destinataires) et 2026-12.2
(livreurs) et donner l'adresse définitive du bureau ; restreindre les deux
clés Firebase dans la console Google Cloud (`docs/SECURITE.md`, « Secrets et clés ») ; au
prochain refus Sebpay réel, regarder dans le journal du serveur où arrive la raison ; vérifier
le compte Meta puis brancher le webhook WhatsApp ; `tara update` et `tara apk` après les
fusions (les livreurs acceptent de nouveau leurs conditions) ; ajouter ses lieux dans l'onglet
« Repères » ; après `tara update`, vérifier que le livreur de TR-7C3335 a de nouveau 1 000 F et qu'il
rend les 1 000 F en espèces au destinataire (Haris) ; après la PR 118, les livreurs sans marque ni couleur les donnent avant
de passer en ligne.
