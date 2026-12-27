# Décisions du porteur du projet

Règles validées par le porteur, à respecter dans tout nouveau lot. **Ne jamais en changer une
sans son accord** (surtout l'argent). Les montants sont réglables sur le serveur
(`apps/api/src/config/env.ts`, valeurs par défaut ci-dessous) ; les textes qui engagent sont
dans `docs/juridique/` (conditions expéditeurs, livreurs, destinataires). Le détail de chaque
décision est dans la PR citée (`docs/historique/PR-NNN.md`).

**À chaque nouvelle décision :** l'ajouter ici, dans la bonne section, avec la date et la PR.

## Contexte

- Livraison à la demande à Douala (Cameroun), tout Douala comme zone de service (PR 26) ;
  réseau 2G/3G instable, Android d'entrée de gamme, Mobile Money (MTN MoMo, Orange Money),
  français et anglais.
- Deux apps Flutter (expéditeur `apps/client`, livreur `apps/rider`), une page web pour le
  destinataire (`apps/tracking`), un back-office (`apps/backoffice`), une API (`apps/api`).
- Hébergement : VPS Hostinger (Paris), commandes `tara install / update / apk / config`
  (`docs/DEPLOIEMENT.md`). Paiements : Sebpay. SMS : Twilio (repli), WhatsApp Meta en premier.
  Notifications : Firebase. Analyse de la photo du colis par IA (PR 21, facultative).

## Prix et partage (PR 21)

- Grille : 1 000 F jusqu'à 5 km, +100 F/km jusqu'à 10 km, +50 F/km au-delà ; **70 % au
  livreur**, 30 % à Tara.
- Tarif pro par volume mensuel, pris sur la part de Tara ; prime d'approche et primes de renfort
  payées par Tara.
- Gros objets : catégorie « Gros objet », attribution par véhicule, grille tricycle + manutention.

## Frais validés (PR 46, 47, 48, 50, 55)

- **Garantie** : 1 % de la valeur déclarée au-delà de 25 000 F.
- **Annulation** quand le livreur est déjà en route : 300 F (200 F livreur, 100 F Tara).
- **Attente à l'enlèvement** : 10 min gratuites, puis 100 F par tranche de 5 min (70 % livreur),
  30 min comptées au plus (400 F).
- **Expéditeur absent** : le livreur peut partir après 30 min ; 700 F facturés, dont 480 F au
  livreur.
- **Échec de livraison** : frais de nouvelle tentative et de retour annoncés et figés à la
  commande ; au moins 2 appels au destinataire espacés de 5 min avant de déclarer l'échec ;
  l'expéditeur a 15 min pour choisir nouvelle tentative ou retour.
- **Retour sans dette** (27/11, PR 94) : le retour se paie **avant** de partir (solde Tara,
  puis Mobile Money dans l'app) ; **rien n'est encaissé à la porte**. Sans paiement dans les
  15 min : colis déposé au **bureau Tara** (**à Bali** depuis le 20/12, Bonabéri avant ; lundi-vendredi
  8 h - 17 h), gardé **30 jours sans frais**, rendu contre paiement (app ou espèces, code de
  retrait). Rappels à J+1, J+7, J+25 et à la fin. Après 30 jours : **don à une association**,
  ou destruction s'il est périssable, dangereux ou sans valeur ; **jamais de vente** ; frais
  abandonnés. Un retour ne crée jamais de dette. Point juridique à faire valider par l'avocat.
- Frais Mobile Money payés par le client (et par le livreur ou l'agence qui recharge, voir
  « Frais de l'agrégateur », 27/12) ; retraits gratuits au-dessus d'un seuil (50 000 F),
  sinon frais partagés.
- Reversements : rien ne part sous le minimum du prestataire (Sebpay 30 000 F) ; on le dit avant
  la recharge.
- **Petits soldes sous le minimum de retrait** (30/11, après la PR 96), par exemple un livreur
  qui ferme son compte avec moins de 30 000 F : pas de nouvelle règle pour l'instant. Ce sera
  réglé en passant par **un autre agrégateur de paiement**, quand les papiers d'entreprise de
  Tara seront prêts. D'ici là, ne rien changer à l'argent ; seuls les textes peuvent être
  corrigés pour ne pas promettre un retrait impossible.
- **Textes du solde restant sous le minimum de retrait** (validés le 30/11, PR 99), sans
  aucune nouvelle règle d'argent :
  - Supprimer le compte (expéditeur) : « Il vous reste X F chez Tara, moins que le plus petit
    envoi Mobile Money (30 000 F). Utilisez-les pour vos livraisons, ou appelez le service
    client pour les récupérer. » Un lien « Appeler le service client » suit l'encadré. La
    suppression reste bloquée tant qu'un solde existe.
  - Fermer le compte (livreur, PR 103) : sous le minimum, ne plus dire « retirez-les
    d'abord » mais « appelez le service client pour les récupérer », avec le lien « Appeler le
    service client ».

## Soldes et dettes

- Boutiques : solde Tara rechargeable, utilisé avant les ventes, réserve du soir (PR 45).
- Plafond de dette d'une boutique : 3 000 F ; un particulier ne peut pas commander en dette
  (PR 11, 35). Un retour de colis n'entre plus dans la dette (PR 94).
- Livreurs (PR 6) : solde prépayé (remplace le dépôt des espèces) ; espèces encaissées à reverser sous
  24 h, suspension après 72 h, garant, plafond progressif ; retraits gelés si suspendu.
- Suppression de compte protégée tant qu'un solde ou une dette existe ; données téléchargeables.

## Confiance, sécurité, litiges

- Attribution selon la valeur déclarée : nouveau livreur (moins de 20 courses) limité à
  25 000 F ; à partir de 100 000 F, 50 courses et note 4,5 exigées.
- Livreur muet : course retirée après 3 min avant l'enlèvement (PR 75).
- Colis abîmé : refus motivé, ticket automatique, délai de 24 h, destinataire averti (PR 36).
- Conservation 90 jours des photos, du support clos et des pièces des livreurs partis (PR 26).
- **Code d'enlèvement** : montré à l'expéditeur (chiffres + QR, scanné par le livreur, PR 89).
- **Code de livraison** : jamais en QR, envoyé par SMS seulement (décision du 08/12/2026 ;
  le lien de suivi peut circuler). La maquette « Scanner » ne sert qu'au code d'enlèvement.
- **Code de livraison** : **jamais affiché**, ni dans l'app ni sur la page web (le lien peut
  circuler) ; envoyé par SMS au destinataire, renvoi possible 3 fois, 2 min d'écart (PR 88).
- Connexion : code par WhatsApp avec repli SMS en 45 s, code secret à 4 chiffres, empreinte,
  session de 90 jours, conditions acceptées sans code SMS (PR 38, 39, 41, 78).

## Fonctionnalités

- Envoi de plusieurs colis (numérotés) et envoi en masse jusqu'à 100 colis, clients qui placent
  leur point eux-mêmes (PR 43, 44) ; tournée : plusieurs colis, un livreur (PR 49).
- 133 quartiers de Douala (Babylone rattaché à New Bell le 08/12/2026, PR 106) ; repères gérés par l'équipe (PR 30, 83). Les autres corrections viennent des livreurs (« Proposer un repère »).
- Fond de carte (08/12/2026, PR 106) : on cache seulement les points sans nom et les noms vagues seuls (« École », « Centre Médical ») ; ne jamais retirer un lieu au nom clair. Lieux manquants : jamais copiés de Google Maps.
- Repères pré-remplis avec OpenStreetMap (décision du 08/12, PR 104) : **tout est publié**,
  893 lieux nommés de la zone desservie (481 écoles, petites écoles de quartier comprises,
  127 lieux de santé, 93 stations, 77 églises, 73 pharmacies, 22 marchés, 16 carrefours et
  ronds-points, 4 mosquées). Retirés : noms vagues seuls (« École maternelle », « Total »),
  doublons, lieux mal classés ; une station au nom de marque seul prend son quartier
  (« Gulfin – Bonanjo »). L'import ne touche jamais les repères de l'équipe ni un repère
  qu'elle a retiré. Mention « © contributeurs OpenStreetMap » sur les cartes et dans l'onglet
  « Repères ». Les repères de quartier absents d'OpenStreetMap (« Carrefour Excellence »,
  « Entrée Linda ») : ajoutés à la main par l'équipe, puis lot « Proposer un repère ».
  La page web (suivi, « placez votre point ») affiche aussi les repères.
- **Proposer un repère** (décision du 08/12, PR 105) : bouton dans l'app livreur, sur l'accueil
  en ligne, seulement sans course en cours ; jamais obligatoire ; placé à la position du
  livreur, un nom (3 à 80 lettres) ; au plus 10 propositions par jour et par livreur ; l'équipe
  valide (nom corrigeable) ou refuse dans l'onglet « Repères ». **Sans prime** pour commencer
  (une prime serait une règle d'argent, à décider plus tard si peu de livreurs participent).
- Lieux manquants : **jamais copiés depuis Google Maps** (ni ses données, ni des captures) ;
  seulement la connaissance de l'équipe et des livreurs, ou OpenStreetMap.
- Carte : ne retirer que les points sans nom et les noms vagues seuls ; **rien de ce qui était
  déjà clair** (demande du 08/12).
- Messages expéditeur ↔ livreur et support en direct ; photo du livreur et de sa moto (PR 76).

## Apparence (refonte)

- Maquettes de référence : `docs/design/maquettes` ; écarts dans `INVENTAIRE.md`.
- Gardés malgré les maquettes : **vraie carte** (rues réelles) au lieu de la carte dessinée,
  **barre d'onglets en pilule** (PR 73, 79).
- Back-office et pages web : pas de nouvelle refonte ; seulement la vraie carte sur les pages
  web (décision du 26/11, PR 88).
- Écrans d'argent du livreur (27/11, PR 96, lot C) : quand la maquette montre une autre règle,
  **la règle actuelle reste** : recharge minimum **500 F** (la maquette dit 1 000 F) ; retrait
  **gratuit seulement à partir de 50 000 F**, frais partagés en dessous (la maquette dit
  toujours gratuit : « Retrait gratuit » n'est écrit que quand c'est vrai). Montants proposés
  pour la recharge : ceux de la maquette, **5 000 / 10 000 / 20 000 + Autre** (simples
  raccourcis).
- Envoi en masse de l'expéditeur (30/11, PR 98) : apparence des maquettes, **aucune règle
  d'argent ne change**. Choix du porteur :
  - les colis qui attendent l'adresse du client ont **leur écran** (« En attente d'adresse »),
    ouvert depuis une ligne en tête de Commandes ;
  - le lien envoyé au client reste valable **72 h** (la maquette dit 7 jours) ;
  - un colis qui attend son point est payé quand il part, **par le Solde Tara puis les ventes ;
    s'ils ne suffisent pas, on demande de payer** (texte de l'app aligné sur le serveur ; la
    maquette disait « sinon par votre Solde Tara ») ;
  - « Qui paie la course ? » (moi / le destinataire) reste sur Vérifier et envoyer, même absent
    de la maquette.
- Portefeuille, demander l'adresse, supprimer le compte, service client de l'expéditeur
  (30/11, PR 99) : apparence des maquettes, **aucune règle d'argent ne change**. Choix du
  porteur :
  - portefeuille : les actions (Recevoir, Recharger, Retirer) ouvrent une **feuille** au lieu
    de déplier leur bloc sous les ronds ; « Réserve » ouvre directement le choix de la réserve ;
  - tuile « Cette semaine » (boutiques) avec le **vrai pourcentage du serveur** (encaissé
    depuis lundi comparé au même moment de la semaine dernière) ; rien n'est affiché quand le
    serveur n'en donne pas (première semaine) ;
  - demander l'adresse : un lien encore en attente garde son petit bouton « Créer la
    livraison » (la maquette n'en montre pas) ; bouton « Envoyer par WhatsApp » vert avec le
    logo WhatsApp fourni par le porteur ;
  - service client : écran commun aux deux apps, « Signaler un problème » chez l'expéditeur,
    « Nouvelle demande » chez le livreur (comme leurs maquettes).
- Fermer le compte, Gain, Noter de l'app livreur (01/12, PR 103) : apparence des maquettes,
  **aucune règle d'argent ne change**. Choix du porteur :
  - Fermer le compte : texte validé le 30/11 (solde sous 30 000 F : « appelez le service
    client de Tara pour les récupérer », lien « Appeler le service client ») ; à partir de
    30 000 F, « Retirez-les d'abord vers votre Mobile Money » reste (le retrait est possible) ;
    une fois la demande envoyée, le bouton « Fermer » reste (maquette : bouton grisé
    « Demande envoyée »), comme Retirer au lot C ;
  - Gain : le détail « 950 F de course + 100 F de prime d'approche · ajoutés à vos gains » vient
    du serveur (`approachBonus`, `boostBonus` ajoutés à la course du livreur, montants déjà
    figés à l'acceptation, lecture seule) ; sans prime, « Ajoutés à vos gains du jour » ; à une
    célébration, l'objectif annoncé est le suivant (5 → 10) ; les deux pastilles du haut sur une
    ligne ;
  - Noter : écran à part, **sans changement du serveur** : les pastilles choisies partent dans le
    « mot pour l'équipe » de la note, en français (« Colis prêt à temps, Bien emballé »), lu dans
    la fiche d'une demande au service client. Pour compter les pastilles plus tard, il faudra une
    vraie liste côté serveur (option écartée pour l'instant).

## Argent mis de côté du livreur (décision du 08/12)

- L'argent mis de côté sur le solde du livreur pour une course lui est **rendu** dès que la
  course n'est plus à lui : annulée, retirée (hors ligne trop longtemps), rendue, ou non
  terminée pour toute autre raison. Il n'est retenu que si le livreur a **officiellement
  terminé** la course (remise au client validée). Fait (PR 114, R2).
- Message d'échec de paiement pour solde insuffisant (toutes les apps) : « Solde Mobile Money
  insuffisant. Rechargez votre compte Orange Money ou MTN MoMo, puis réessayez (ou rechargez au
  bureau Tara). » (R1, fait PR 114). Variantes validées avec le lot : pour le livreur qui
  encaisse, « Solde Mobile Money du client insuffisant. Il recharge son compte Orange Money ou
  MTN MoMo, puis renvoyez la demande, ou encaissez en espèces. » ; sur la page de suivi du
  destinataire, « … puis demandez au livreur de renvoyer la demande (ou payez en espèces). »
- **Refus « opérateur » de Sebpay** (décision du 08/12) : Sebpay donne une seule raison pour
  trois causes (« Refusée par l'opérateur (solde insuffisant, code incorrect ou validation
  refusée) »). L'app ne dit donc pas « solde insuffisant » à coup sûr, mais : « Paiement refusé
  par l'opérateur : solde insuffisant, code secret incorrect ou demande refusée. Vérifiez votre
  solde Orange Money ou MTN MoMo et votre code, puis réessayez (ou rechargez au bureau Tara). »
  Même adaptation que ci-dessus pour le livreur qui encaisse et pour la page de suivi.
- **Remise au client toujours avec le code**, comme l'enlèvement : plus de « livraison sans
  code » validée par le support (décision du 08/12 ; fait PR 114, R3).
  Si le client n'a pas le code : « Renvoyer le code par SMS » (3 fois au plus), « Appeler le
  client », puis « Livraison impossible » seulement après 10 minutes d'attente sur place ; plus
  tard, code aussi par WhatsApp.

Précisions validées le 08/12 avant le lot (PR 114) :

- **Échec en attente de la décision de l'expéditeur** : l'argent reste mis de côté tant
  qu'une nouvelle tentative est possible ; il est rendu dès que l'expéditeur choisit le retour
  ou le bureau, et remis de côté s'il choisit une nouvelle tentative.
- **Attente de 10 minutes** seulement pour client absent, injoignable, adresse introuvable (et
  « autre ») ; refus du colis, refus de payer et colis abîmé se déclarent tout de suite.
- **3 renvois du code en tout par course**, partagés entre le livreur et la page de suivi.
- **Règle d'argent corrigée** : les frais payés en espèces par l'expéditeur à l'enlèvement sont
  pris sur le solde du livreur à l'enlèvement et ne restent plus mis de côté en plus (ils
  étaient comptés deux fois).
- **Anciennes déclarations « remise sans code »** (comme la course d'essai TR-7C3335) : réglées
  par l'équipe (« Valider la remise » du back-office, gardé pour elles) ou par le livreur qui
  saisit le code.

## Moto du livreur (décision du 08/12)

- **Couleur et marque obligatoires** (« Autre » ouvre une saisie libre de la marque), à
  l'inscription et dans Ma moto ; les livreurs déjà inscrits les remplissent une fois avant de
  passer en ligne. Fait à la PR 118.
- **Livreur bloqué avec un message clair** (réponse du 08/12) : sans marque ni couleur, le
  passage en ligne est refusé avec « Indiquez la marque et la couleur de votre moto… » et un
  bouton « Compléter ma moto » ; de même, conditions non acceptées : message et bouton « Lire
  et accepter » (déjà en place).
- **Marques proposées** : Nanfang, Haojue, Sanya, Lifan, Dayun, Jialing, Kymco, Honda, Yamaha,
  Suzuki, TVS, Bajaj, **Zongshen** (ajoutée le 08/12), et « Autre » avec saisie.
- **Aucun mot coupé** dans les pastilles : la grille passe à moins de colonnes plutôt que de
  couper un mot (toutes les grilles des deux apps).

## Photo du profil du livreur (décision du 08/12)

- La photo du profil est la **photo du visage validée par l'équipe** (la même que voit
  l'expéditeur) ; sans photo validée, les initiales restent. Même design (anneau dégradé).
- Le livreur **ne change pas sa photo depuis son profil** : une nouvelle photo passe par une
  nouvelle validation de l'équipe (lot à part si le porteur le demande).

## Véhicules (décision du 08/12)

- Tara ajoute la **voiture** et l'**utilitaire** (fourgon, camionnette). Le **petit camion**,
  le **fret** et le **déménagement** vont dans la **V2**, par des transporteurs partenaires.
- **Prix validés** (grilles créées inactives, activées par l'équipe) : voiture 2 000 F jusqu'à
  5 km, 3 000 F jusqu'à 10 km, puis +200 F/km, **70 %** au livreur ; utilitaire 5 000 F /
  7 500 F / 10 000 F (5 / 10 / 15 km), puis +400 F/km, manutention 2 500 F, **75 %** au livreur.
- **Pièces validées** : pour tous, CNI recto-verso, photo du visage, casier judiciaire, garant,
  carte grise ou contrat de location, assurance ; permis A moto et tricycle, permis B voiture et
  utilitaire ; visite technique à jour pour voiture et utilitaire ; assurance des marchandises
  conseillée pour l'utilitaire. Mise en œuvre : `LOTS_A_VENIR.md`, R12.
- **Règles du 09/12** (PR 119) :
  - l'expéditeur paie selon la taille du colis : moto pour S à XL, même si une voiture vient
    en renfort (le livreur touche alors la part moto) ; les grilles voiture et utilitaire ne
    s'appliquent que si l'expéditeur choisit ce véhicule ;
  - choix « Véhicule » chez l'expéditeur : Moto par défaut, Voiture (colis fragile ou
    plusieurs colis), Utilitaire pour un gros objet seulement ; une option n'apparaît que si
    sa grille est ouverte ;
  - gros objet : tricycle par défaut, utilitaire au choix, utilitaire directement si le
    tricycle n'est pas ouvert ;
  - attribution : motos d'abord, voiture en renfort au prix moto ; refuser un renfort est sans
    pénalité ;
  - marques : voiture Toyota, Hyundai, Kia, Nissan, Honda, Mercedes, Peugeot, Renault,
    Mitsubishi, Suzuki, Volkswagen, Autre ; utilitaire Toyota, Nissan, Hyundai, Kia,
    Mitsubishi, Mercedes, Peugeot, Renault, Isuzu, Ford, Foton, Autre ; tricycle comme la moto ;
  - pièces : les livreurs à moto gardent leur permis ; passer en voiture ou en utilitaire
    demande permis B et visite technique, hors ligne jusqu'à validation ; assurance des
    marchandises facultative et conseillée pour l'utilitaire ;
  - grilles créées en pause, ouvertes par l'équipe ; mêmes suppléments que la moto, retour à
    50 % ;
  - conditions livreurs et expéditeurs mises à jour, à faire relire par l'avocat.

## Apparence (décision du 08/12)

- **Bouton retour rond** sur tous les écrans des deux apps, un seul composant réutilisé
  (les maquettes le dessinent carré : écart voulu). Mise en œuvre : `LOTS_A_VENIR.md`, R7.
- **Code pays avec le drapeau** (case « Pays » de la connexion expéditeur) partout où l'on
  tape un numéro, un seul composant réutilisé. Mise en œuvre : `LOTS_A_VENIR.md`, R8.

## Lot finitions R6, R4 et R9 (décisions du 09/12)

- **R6** : sur la présentation « Envoyer » de l'app expéditeur, l'étiquette « 1 minute pour
  commander » descend sous la carte « livrée en 38 min » dès qu'elles se toucheraient (la
  maquette les fait déjà se chevaucher un peu : écart voulu).
- Présentation de l'app livreur : seulement vérifiée en captures (aucun chevauchement trouvé),
  pas de code tant que R12 n'est pas fusionné.
- **Bouton principal (R9, 09/12)** : **40 px de haut partout** (avant : 48 à 58 selon les
  écrans), même forme en pilule, **dans le socle de verre arrondi qui flotte** (la barre
  pleine du bas des maquettes n'est pas reprise ; maquettes : 58 px, écart voulu). Ne pas
  descendre plus bas (taille d'un doigt).
- **R4 et R9, écrans (09/12)** : **pas de retouche de l'apparence des écrans** ; le bouton
  plus petit partout (PR 120) suffit. R4 et R9 sont clos ; ne reprendre un écran que si le
  porteur le redemande précisément.

## R7 et R8 (précisions du 09/12, PR 122)

- Bouton retour rond partout, **y compris** la présentation du premier lancement.
- Case « Pays » **fixe** (drapeau du Cameroun et +237), **sans flèche ni menu** : seul le
  Cameroun est proposé. Les petits champs de numéro deviennent un peu plus hauts (même champ
  partout) ; « Demander l'adresse » : nom puis numéro l'un sous l'autre.

## Trajet des courses non modifiable (décision du 09/12, L1, PR 124)

- Un point de trajet enregistré ne se modifie jamais et la table ne se vide pas d'un coup, pour
  tous les comptes de la base (propriétaire compris) : règle posée dans la base (déclencheur).
- L'effacement ligne par ligne reste permis, pour la purge à la fin de la conservation
  (90 jours, sauf litige ou incident ouvert). Option plus stricte (effacement réservé aux points
  anciens) écartée pour l'instant.

## Tests qui échouent parfois (décision du 09/12, L2, PR 125)

- Simulateur de 50 livreurs : temps accéléré **20 fois** au lieu de 40 (la suite dure environ
  1 min de plus) ; le seuil de **95 % en moins de 2 minutes ne change pas**. L'horloge propre
  au simulateur est écartée pour l'instant (plus long à faire).
- Notifications : le test ne compte que les messages du destinataire et démarre sans livreur
  en ligne ; un nouveau test vérifie le cas « un livreur proche reçoit la course ».
- Troisième test fragile trouvé en route (Mobile Money, « trop de demandes ») corrigé dans le
  même lot : un numéro neuf à chaque lancement. La protection (5 invites sans réponse par
  numéro en 10 min) ne change pas. Aucune règle d'argent changée.

## Recette du cahier des charges (décisions du 09/12, L3, PR 127)

- État des lieux dans `docs/RECETTE.md` : 9 faits, 4 pas faits, 5 en attente du porteur,
  11 à vérifier (sur 29). Lots validés, dans l'ordre : L5, L11, L6, L7, L8, L9, L10.
- **Boutons** : le cahier des charges passe à **40 px** au moins (décision R9), au lieu de 48.
- **Position à l'arrêt** : toutes les **60 s** (cahier), au lieu de 30 s (fait, lot L11).
- **Langues** : back-office en **français seulement** (outil de l'équipe) ; traduction des
  conditions juridiques à voir avec l'avocat.
- **Garantie de 3 mois d'un prestataire** (critère C9) : **sans objet** tant qu'aucun
  prestataire externe ne développe.
- Aucune règle d'argent changée.

## Minutes GitHub (décision du 08/12)

- Économiser les minutes GitHub Actions (forfait gratuit, dépôt privé) : contrôles une seule
  fois, sur la demande de fusion ; plus de second passage après la fusion, ni de construction
  des APK sur GitHub (le serveur les construit avec `tara apk`) ; pas de tests du serveur pour
  un lot de notes seules. Tests complets toujours lancés en local avant. Écartés : rendre le
  dépôt public, faire tourner les contrôles sur le serveur de production (PR 115).

## Agences partenaires H11 et compte « Recettes Tara » (décisions du 09/12)

- **Agences de livraison partenaires** : elles gardent leurs propres expéditeurs et utilisent
  Tara comme outil. **Seule la marque Tara apparaît**, partout (apps, page de suivi, SMS).
  Une seule app livreur. Chaque livreur est **rattaché à son agence dès l'inscription** ;
  **Tara garde la validation finale** (pièces, entretien). Chaque agence a un espace du
  back-office limité à ses livreurs, ses courses et ses chiffres.
- **Argent** : Tara prend **20 % par course**, taux modifiable par agence dans le back-office.
  Les **frais de paiement et de SMS sont payés par l'agence**, en plus des 20 %. L'agence
  paie elle-même ses livreurs ; Tara ne garde que sa part.
- **Compte de l'agence** : un portefeuille avec **code PIN** pour les retraits et les
  changements importants (5 erreurs : blocage 30 min). Une course payée en ligne lui verse
  80 % moins les frais. Elle peut recharger par Mobile Money et voit l'historique de chaque
  mouvement.
- **Aucune dette possible** : pour une course payée en espèces, la part de Tara (20 % + frais)
  est **mise de côté sur le compte de l'agence avant la course**, puis passe à Tara à la
  livraison ou est rendue si la course est annulée. Si le solde ne suffit pas, la course va
  directement aux livreurs Tara, aux conditions de Tara, et l'agence ne touche rien. SMS et
  avertissement quand le solde couvre moins d'environ 10 courses.
- **Répartition** : une course d'agence est proposée **d'abord à ses livreurs pendant
  2 minutes**, puis à tous les livreurs Tara (toujours, l'agence ne peut pas l'empêcher).
  Un livreur Tara qui la fait est payé par Tara à 70 % ; l'agence ne touche rien. Les
  livreurs d'agence libres peuvent prendre les courses Tara, payés par Tara à 70 %.
- **Compte « Recettes Tara »** : un compte **Mobile Money** au nom de la société, séparé de
  l'argent en circulation. **Chaque semaine**, virement automatique de la part de Tara des
  courses terminées (commissions et frais d'encaissement, moins frais Mobile Money et
  promotions). Avant chaque virement, l'app vérifie que le compte Sebpay couvre tout ce qui
  est dû aux autres ; sinon, pas de virement et alerte. Relevé et export dans Finance.
- **Virement « Recettes Tara » : réglages** (accord du 09/12, lot H11a) : chaque **lundi à
  8 h**, pour les courses terminées jusqu'au lundi 0 h. Sous **30 000 F** (minimum Sebpay),
  rien ne part : le montant **s'ajoute à la semaine suivante**. Les **frais Mobile Money du
  virement sont payés par Tara** (retirés du virement suivant). Bouton **« Suspendre les
  virements »** dans Finance. La finance peut relancer le virement de la semaine (jamais en
  double). Coûts déduits : frais Mobile Money, promotions, avoirs, primes des livreurs, retours
  non payés. Le contrôle « Sebpay couvre tout » se fait avec le grand livre (Sebpay ne donne
  pas son solde).
- **Inscription du livreur d'agence** (accord du 09/12, lot H11-1) : le livreur tape le
  **code de son agence** (« ABC-2345 », sans O, 0, I ni 1, donné par l'agence) ; l'app montre
  le nom de l'agence et demande **« C'est bien votre agence ? »**. Code inconnu : message
  clair ; **5 erreurs : blocage d'une heure**. Sans code : livreur de Tara. **Tara vérifie
  l'agence à l'entretien** ; ensuite seule l'équipe Tara la change (journal). Le menu
  déroulant (façon Yango) a été écarté : la liste des agences resterait visible à tous.
- **Pièces des agences** (accord du 09/12, lot H11-1b) : **l'agence s'inscrit et dépose ses
  pièces elle-même** sur la page « Devenir agence partenaire » (lien `/agence`, numéro du
  responsable confirmé par code SMS) ; l'équipe Tara les vérifie et peut en déposer à sa
  place en secours. Agences déjà créées : repassées « en attente ». Limites « espèces par
  jour » et « retraits par semaine » : réglées dès maintenant, appliquées avec H11-3 et H11-2.
  Suspension : livreurs et boutiques passent chez Tara.
  Les **expéditeurs** d'une agence sont rattachés **par l'équipe Tara** dans le back-office.
- **Fiche d'une agence** (accord du 09/12) : nom, **responsable (nom et téléphone,
  obligatoires)** : ce numéro recevra les alertes de solde (H11-2) et ouvrira l'espace agence
  (H11-4) ; **RCCM, NIU et adresse** facultatifs. Le numéro Mobile Money de l'agence viendra
  avec son portefeuille (H11-2).
- **Vérification des agences** (accord du 09/12, lot H11-1b) : pièces de l'agence
  vérifiées par Tara, en **deux niveaux** : « démarrage encadré » (CNI du gérant, plan de
  localisation, contrat signé, 1 à 2 livreurs ; plafonné, RCCM et NIU sous 30 jours) puis
  « agence vérifiée » (RCCM, NIU, ACF ou patente, justificatif du siège, compte bancaire ou
  Mobile Money marchand au nom de l'entreprise). Pièces chiffrées, date et nom de
  l'administrateur qui valide gardés. Autorisations d'exercer : selon l'avis de l'avocat.
- **Niveau 1 des agences et délai des papiers** (accord du 09/12, lot H11-1b) : au plus
  **5 livreurs**, **10 boutiques**, **150 000 F d'espèces par jour** pour toute l'agence,
  **retraits une fois par semaine**. RCCM et NIU sous **30 jours** : rappels aux jours 20 et
  27 ; au jour 30 **mode restreint** (pas de nouveaux livreurs ni boutiques, retraits gelés,
  l'activité continue) ; au jour 60, **l'équipe décide**, jamais de suspension automatique ;
  en cas de suspension, livreurs et boutiques passent chez Tara. Une prolongation de
  30 jours possible, avec motif.
- **Validation des livreurs d'agence** (accord du 09/12, lot H11-4) : **l'agence valide
  d'abord** dans son espace (« c'est mon livreur, j'ai vu ses pièces et son véhicule »,
  attestation datée), **puis Tara confirme** (identité, photo, casier, permis) avant la
  première course. Un livreur non reconnu par l'agence est refusé ou rendu à Tara.
- **Espace agence : réglages** (accord du 10/12, lot H11-4) : alerte de solde quand le compte
  couvre moins de **10 courses en espèces**, calculé sur la **part de Tara moyenne des 30
  derniers jours** (sans course : 3 500 F à 20 %), SMS au plus un par jour, bandeau sur la
  page ; elle n'empêche rien. Livreurs d'agence **déjà décidés par Tara** avant le lot :
  rien ne change ; ceux en attente passent d'abord par leur agence. L'agence voit **le
  minimum** : nom, photo, téléphone, véhicule, état ; **jamais les pièces**. « Je ne le
  connais pas » : le livreur redevient livreur de Tara (SMS). L'agence est prévenue par SMS
  quand un livreur tape son code.
- **Tableaux de bord** (accord du 10/12, lot H11b) : dans Indicateurs, « Évolution de
  Tara » (6 ou 12 mois) : gains par origine (courses Tara, agences, SMS des agences, frais
  d'encaissement, frais Mobile Money facturés), coûts, reste net, croissance du **dernier
  mois terminé** comparé au précédent (le mois en cours n'est pas comparé), classement des
  agences du mois, virements « Recettes Tara ». Réservé à la **direction et la finance**.
  Sur la page `/agence`, « Mon activité » : courses par mois (ses livreurs / livreurs Tara),
  chiffre d'affaires, part versée à Tara, ce qui lui revient, et ses **meilleurs livreurs :
  les siens seulement** (jamais les livreurs Tara). Tout est lu dans le grand livre ; aucune
  règle d'argent changée. Ce que l'agence voit de ses livreurs (notes, délais) : à faire
  relire par l'avocat avec l'attestation H11-4.
- Contrat « agence partenaire » et conditions à faire relire par l'avocat.
- **Compte de l'agence : réglages** (accord du 10/12, lot H11-2) : **frais de SMS fixes de
  50 F par course**, modifiables dans le back-office (Boutiques › Agences, réglages) ; **frais
  de paiement** : les vrais frais Mobile Money de chaque course restés à la charge de Tara
  (le plus souvent 0 : l'expéditeur paie déjà la ligne « Frais Mobile Money »), rien pour une
  course en espèces ; **recharges et retraits** : frais Mobile Money payés par l'agence ;
  **espèces encaissées par un livreur d'agence sur une course de son agence** : elles sont à
  l'agence et ne comptent pas dans le plafond de 25 000 F du livreur (le plafond de
  150 000 F par jour de l'agence viendra avec H11-3).
- **Compte de l'agence : fonctionnement** (lot H11-2) : une course est « d'agence » si
  l'expéditeur est rattaché à une agence au niveau 1 ou 2 ; course en espèces (expéditeur en
  espèces ou destinataire qui paie) : part de Tara (taux de l'agence + 50 F) mise de côté à
  la création, sinon course de Tara. Faite par un livreur de l'agence : l'agence reçoit le
  prix moins cette part ; ses frais d'attente, d'annulation et de nouvelle tentative sont
  partagés au même taux (80 % agence, 20 % Tara). Faite par un livreur Tara : course de Tara,
  part rendue. Pas de primes d'approche ni de renfort sur les courses d'agence (l'agence paie
  ses livreurs). Tara ne prend jamais plus que ce que la course apporte. Code PIN de 4
  chiffres choisi sur la page `/agence` (5 erreurs : 30 minutes) ; nouveau code par SMS si
  oublié. Changement du numéro de retrait : retraits gelés 48 h (comme les boutiques).
- **Répartition des courses d'agence** (accord du 10/12, lot H11-3) : le plafond de
  150 000 F par jour du niveau 1 compte les **frais de livraison payés en espèces** des
  courses de l'agence créées dans la journée (annulées non comptées ; le contre-remboursement
  des boutiques n'en fait pas partie). Un livreur d'agence qui **rend** une course : l'agence
  a de nouveau 2 minutes avant les livreurs Tara.

## Surveillance (décision du 11/12, lot L7)

- Remontée des plantages par **Sentry** (offre gratuite, données en Union européenne),
  compte au nom de la société ; aucune donnée personnelle envoyée.
- **SMS à l'équipe quand 5 SMS ou 5 paiements échouent à la suite**, au plus une fois par
  heure et par type.
- Surveillance de disponibilité **24 h/24** (UptimeRobot, gratuit) ; l'objectif reste 99,5 %
  de 6 h à 23 h, les alertes de nuit peuvent être ignorées.

## Sauvegardes chiffrées (accord du 27/12, PR 162)

- Toutes les sauvegardes du serveur sont **chiffrées** ; la clé est gardée par le porteur, hors
  du serveur (`tara cle-sauvegarde`). Sans elle, si le serveur est perdu, elles sont illisibles.

## Course complète en un seul test (accord du 27/12, lot L13)

- Le test joue aussi, juste après la commande, le cas d'un livreur dont le solde Tara ne couvre
  pas la course (demande du porteur) : pas de proposition, puis recharge et proposition.
- Aucune règle d'argent changée. L14 à L16 ne sont pas encore acceptés.

## Mesures (décision du 12/12, lot L8)

- `tara apk` **refuse de publier** une app de plus de 25 Mo.
- Toutes les photos envoyées font **moins de 150 Ko**, pièces d'identité comprises (lisibles
  sur une fausse carte à 150 Ko, comparaison montrée au porteur ; confirmé par lui le 12/12).

## Protections du téléphone (accord du 13/12, lot L10)

- **Livreur** : téléphone modifié (« rooté ») ou app qui ne vient pas de Google Play → il ne
  passe pas en ligne, avec un message clair (« Ce téléphone a été modifié… »).
- **Expéditeur** : jamais bloqué ; le résultat est seulement noté et visible de l'équipe.
- **Google injoignable** : on laisse passer, et c'est noté (une panne chez Google n'arrête pas
  les livraisons).
- Contrôle **coupé** jusqu'à la mise en ligne sur Google Play ; ensuite une semaine en
  « observe » (noté seulement), puis « enforce ». Réglage par `tara config`, partie 8.

## Appels dans l'application (décision du 13/12, lots A1 et A2)

- Appels **gratuits par internet** (seulement la connexion), comme Yango : livreur ↔
  expéditeur dans les apps, livreur ↔ destinataire par la page de suivi.
- **Seulement pendant une course**, numéros jamais montrés.
- Bouton « Appel gratuit (internet) » mis en avant, « Appel normal » toujours possible
  en dessous ; proposé d'office après 30 s sans réponse.
- **Notre propre serveur d'appels** sur le VPS (pas de service payant à la minute).
- **Aucun enregistrement de la voix** ; seule la trace (qui, quand, durée) est gardée.
  Politique de confidentialité à mettre à jour et à faire relire par l'avocat.

## Appels : écrans et poids (décision du 13/12, A1)

- Maquettes « premium » des écrans d'appel validées (halo, photo qui pulse, badge « Appel
  gratuit Tara ») ; la consommation (Mo par minute) n'est **pas affichée**.
- Poids des apps : au plus **45 Mo une fois installées** (au lieu de 32, décision 31 révisée
  pour le moteur d'appel) ; toujours moins de **25 Mo au téléchargement**.

## Appels avec le destinataire (décision du 14/12, A2)

- Écran d'appel de la page de suivi repris des maquettes d'appel validées des apps (pas de
  maquette web dédiée).
- La page ouverte vérifie toutes les 3 s s'il y a un appel (chaque seconde pendant un appel),
  sans connexion temps réel permanente : page légère, sous 200 Ko.
- Le destinataire figure comme « Destinataire » dans la même trace, accès par le lien de suivi ;
  voix jamais enregistrée ; durée de conservation à fixer avec l'avocat.
- SMS « Votre livreur Tara vous appelle » si la page est fermée, un au plus toutes les 2 minutes
  par course.

## Annulation d'une course après l'enlèvement (décision du 14/12)

- Le dispatch et les administrateurs peuvent annuler une course dont le colis est déjà chez
  le livreur (récupéré, en route, ou après un échec), avec une raison obligatoire.
- **Argent** : tout ce que l'expéditeur avait payé pour la course lui revient (frais, nouvelle
  tentative, retour) ; le livreur n'est pas payé ; aucun contre-remboursement. Frais reçus en
  espèces par le livreur à l'enlèvement : rendus sur le solde Tara de l'expéditeur et repris
  sur le solde du livreur. Les frais d'attente à l'enlèvement restent dus.
- Refusée si le destinataire a déjà payé quoi que ce soit (frais de livraison ou vente, en
  espèces ou par Mobile Money) ou paie en ce moment : il faut finir par la remise ou le retour.
  Précisé le 15/12 après la course d'essai TR-7C3335 (frais payés en espèces par le
  destinataire, versés à tort à l'expéditeur, corrigé : 1 000 F repris à l'expéditeur et
  rendus au livreur, qui rend les espèces au destinataire).
- Le livreur est prévenu de garder le colis ; l'équipe l'appelle pour qu'il le rapporte.

## Conditions expéditeurs officielles 2026-12.5 (décision du 20/12)

- Texte de l'avocat repris : **Tara est une plateforme de mise en relation et ne répond
  d'aucun colis** ; le transporteur effectif est l'agence partenaire ou le livreur indépendant.
  Exploitant provisoire : le porteur, à Douala, Bali (SARLU à venir) ; service client
  640-1140-64 ; bureau Tara à Bali (`OFFICE_ADDRESS` « Bureau Tara, Bali, Douala »).
- Le texte suit l'app, qui ne change pas : 2 minutes réservées aux livreurs de l'agence ;
  commission 20 % (agence) et 30 % (réseau Tara) ; l'agence paie ses frais de paiement et de
  SMS ; Tara paie les SMS des livreurs indépendants ; frais de retrait des indépendants sous
  le montant gratuit partagés 50/50 avec Tara.
- **Option A** pour le 1 % au-delà de 25 000 F : renommé « frais de déclaration de valeur »,
  gardé pour Tara, ni assurance ni remboursement ; la valeur fixe le plafond de ce que doit
  l'agence ou le livreur. « Signaler un problème » reste : Tara enregistre, répond, transmet
  les preuves ; avoir possible à titre commercial.
- Textes de l'app et page « À savoir » du destinataire mis d'accord. Conditions livreurs
  (fichier de l'avocat reçu le 20/12) : lot suivant.

## Conditions livreurs officielles 2026-12.5 (décision du 20/12)

- Texte de l'avocat repris, ajusté pour suivre l'app : commission de Tara 30 % (25 % en
  utilitaire) sur le réseau direct, 20 % sur les courses d'agence ; retraits sous le montant
  gratuit partagés 50/50.
- Le livreur indépendant répond **directement envers l'expéditeur** d'un colis perdu, volé ou
  abîmé ; Tara ne prend rien sur son solde ni à son garant pour un colis, et ne lui reprend
  jamais un avoir commercial. Le garant ne couvre plus que les sommes dues à Tara (espèces).
- Contrat de partenariat papier aligné ; app livreur : message « colis abîmé » corrigé.

## Registre des traitements officiel 2026-12.5 (décision du 21/12)

- Texte de l'avocat repris ; « 25 % en utilitaire » ajouté à la répartition.
- La politique de confidentialité (2026-12.1) reprend le responsable et le référent
  provisoires, **avec le nom du porteur**, visible dans les apps (accord du porteur).

## Textes affichés aux agences 2026-12.5 (décision du 21/12)

- Textes de l'avocat repris sur `/agence` (« Vos données », attestation, reconnaissance).
- L'attestation contient désormais l'engagement de responsabilité de l'agence : **les
  attestations faites avant le 21/12/2026 ne comptent plus**, l'agence atteste de nouveau
  avant de reconnaître un livreur.
- La partie « documents qui n'existent pas encore » n'est pas affichée : base du contrat et des
  CGU agences, dans `docs/juridique/textes-agences.md`.

## Politique de confidentialité 2026-12.5 (décision du 23/12)

- Texte officiel de l'avocat repris tel quel, avec « 25 % en utilitaire » ajouté à la
  répartition pour suivre l'app. Sentry figure désormais parmi les prestataires.

## « À savoir pour le destinataire » 2026-12.5 (fichier de l'avocat reçu le 23/12)

- Texte officiel de l'avocat repris tel quel : Tara ne traite aucune réclamation, le
  destinataire s'adresse à l'expéditeur, à l'agence ou au livreur ; Tara n'aide que pour le suivi.
- Page de suivi : « Colis abîmé ? … Tara s'en occupe » remplacé par « … le livreur le
  photographie et le ramène, puis voyez avec l'expéditeur » (français et anglais).
- Texte affiché sur une page `/a-savoir`, avec un lien en bas de la page de suivi.

## Contact du destinataire (décision du 24/12)

- Livreur d'agence : la page de suivi montre **le nom de l'agence et son numéro de service
  client**, choisi par elle ; jamais le numéro du responsable. Remplace « seule la marque Tara
  est visible » pour le destinataire (l'expéditeur ne voit toujours pas l'agence).
- Agence sans numéro ou suspendue : son nom et le support Tara. Livreur indépendant : le support
  Tara, qui enregistre et transmet, sans trancher ni indemniser.
- Montré dès qu'un livreur a la course, jusqu'à la fin du délai de réclamation. L'agence est
  retenue sur la course : un livreur qui change d'agence ne change pas le contact.

## Frais de l'agrégateur (décision du 27/12)

- **Seulement les frais de l'agrégateur** : Tara n'ajoute rien et n'y gagne rien. Celui qui paie
  par Mobile Money les paie en plus : 6 % du total chez Sebpay aujourd'hui (152 000 F → 9 120 F).
- **Recharge du livreur** : il paie lui-même les frais (remplace « payés par Tara »).
- Constat qui a mené là : Sebpay ajoute déjà ses 6 % (recharge de 500 F du 23/11 : 530 F payés,
  500 F reçus). Tara les ajoutait aussi pour les clients : ils les auraient payés deux fois.
- Sebpay affiche 3,5 % (paiement), 2,5 % (envoi) et 1 % (« settlement ») pour le Cameroun sur
  `sebpay.africa/tarifs` ; le compte paie 6 %, soit peut-être 3,5 + 2,5. **À confirmer par Sebpay** :
  les 6 % couvrent-ils l'envoi vers la boutique ?

## Paiement à la livraison (discuté le 27/12, plan à valider par le porteur)

Voir « Nouveau paiement à la livraison » dans `docs/LOTS_A_VENIR.md`. Rien n'est codé.

## Façon de travailler

- Voir `CLAUDE.md` : une branche par lot, fusion seulement sur « ouvre et fusionne », captures
  et tests avant, données fictives, secrets jamais dans le dépôt, points juridiques à l'avocat.
