# Fidélité aux maquettes — inventaire (25 nov.)

Outils : `tools/design/rendre.cjs` (rend les maquettes avec leur état par défaut, code évalué en vm vide),
`tools/design/photo.cjs` (captures 390×844 / 1440×900), `tools/design/cmp.py app planche.png Maquette:golden…`.
Rendus : `tools/design/rendus/<Page>.<clair|sombre>.png` (voir tools/design/README.md).

Décisions à garder (prises par l'utilisateur, différentes des maquettes) :
- carte réelle (MapLibre) sur les écrans de suivi / adresse / course : la carte 3D est en attente (#167)
- barre d'onglets en pilule de l'app livreur (PR #73)

## Fait (fusionné)
- Présentation expéditeur (4) + livreur (3) : PR 77
- Expéditeur lot 1 : connexion, code, conditions, bienvenue : PR 78
- Expéditeur lot 2 : accueil, commandes, nouvelle livraison (6 écrans) : PR 80
- Cloche des notifications, « Mon activité » de la boutique : PR 81
- Expéditeur lot 3 : paiement en attente, suivi (livreur trouvé, livré, échec, retour), profil : PR 82, 87
- Pages web : vraie carte, code de livraison : PR 88 (le reste des pages web et le back-office ne sont pas refaits : choix du porteur)
- Livreur lot A : enlèvement (scan QR + 4 chiffres), en route : PR 89
- Livreur lot B : livraison impossible, retour du colis : PR 90
- Retour sans dette (PR 94), écrans **sans maquette**, dans le style des écrans Échec et Retour :
  expéditeur `06_suivi_retour_a_payer`, `06_suivi_vers_bureau`, `06_suivi_bureau`,
  `06_suivi_bureau_paye`, `06_suivi_non_reclame` ; livreur `11_depot_bureau` (l'étape « frais à
  encaisser » de `11_retour` est retirée) ; back-office « Bureau Tara ». À comparer si une
  maquette est dessinée plus tard.

- Livreur lot C : Recharger, Retirer, Reverser, Pièces, Profil : PR 96. Écarts gardés :
  - Recharger : solde **masqué** dans la carte (code secret, comme partout) ; minimum 500 F
    (maquette : 1 000 F) ; numéro Mobile Money modifiable et écrit en entier.
  - Retirer : « Retrait gratuit » seulement à partir de 50 000 F, frais affichés en dessous
    (règle actuelle, maquette : toujours gratuit) ; la carte de l'opérateur se touche pour en
    changer (« Changer ») ; bouton « Fermer » une fois le retrait parti (maquette : bouton
    grisé « Retrait en cours… »).
  - Reverser : précision de la carte « Espèces encaissées avant le solde prépayé » (la
    maquette cite une course : l'app ne garde que le total).
  - Pièces : liste du serveur (7 pièces, dont assurance et photo du visage ; maquette : 5) ;
    lien « ou Contrat de location » gardé ; bouton « Envoyer mon dossier » gardé ; l'encadré
    « Dossier en cours de vérification » est l'écran `00_verification` qui suit.
  - Profil : déjà conforme, inchangé ; pas de « note 4,8 ★ » sous le nom (le serveur ne donne
    pas la note du livreur à l'app) ; lignes en plus gardées (Ma moto, Support Tara, Code
    secret, Langue et sons).

- Livreur, comparés au lot C (27/11) mais **pas encore refaits** :
  - Fermer le compte (`16_fermer_compte`) : la maquette montre 3 contrôles cochés (aucune
    course en cours, rien à reverser, solde restant en orange) puis l'encadré « pièces
    effacées » ; l'app : un seul encadré et une ligne rouge. Point d'argent (décision du 30/11 :
    réglé plus tard par un autre agrégateur, `DECISIONS.md`) :
    pour un solde **sous le minimum de retrait (30 000 F)**, la maquette dit « appelez le
    service client pour les récupérer » ; l'app dit « retirez-les d'abord vers votre Mobile
    Money », ce qui est impossible sous le minimum. Texte de la maquette **validé le 30/11**
    (`DECISIONS.md`), à mettre au prochain lot livreur.
  - Support (`Livreur-Support`) : **refait à la PR 99** avec l'expéditeur (écran commun
    `tara_ui`, capture `18_service_client`, voir plus bas).
  - Gain (`17_course_livree`) : proche. Maquette : détail « 950 F de course + 100 F de prime
    d'approche · ajoutés à vos gains » (l'app : « Ajoutés à vos gains du jour ») et « Encore
    5 courses pour la prochaine célébration » ; pas de « +1 050 F » au-dessus du colis.
  - Noter (`Livreur-Noter`) : **écran absent** de l'app (la note se donne avec les étoiles de
    l'écran Gain, envoyée tout de suite). La maquette : écran à part, étoiles, mot (« Bien »),
    pastilles (Colis prêt à temps, Bien emballé, Accueil aimable, Adresse précise), « Envoyer
    ma note », « Plus tard ». Les pastilles demandent un changement du serveur (la note
    n'envoie qu'un chiffre).

- Expéditeur, envoi en masse : PR 98 (30/11). Coller une liste, Contacts, Liste d'envoi,
  Vérifier et envoyer, Colis en attente. Choix du porteur (`DECISIONS.md`) et écarts gardés :
  - Coller : la liste collée garde la police de l'app avec des chiffres alignés (l'app
    n'embarque pas de police à chasse fixe) ; lien « Coller ce que j'ai copié » gardé ; une
    ligne à corriger est ajoutée aussi (« à compléter »), d'où « Ajouter 6 clients » (la
    maquette n'ajoute que les lignes comprises).
  - Contacts : la demande d'accès aux contacts reste (la maquette suppose l'accès donné) ;
    numéros écrits en entier (maquette : masqués).
  - Liste d'envoi : la taille d'un colis n'est écrite que si elle diffère de celle de la liste ;
    coche de l'adresse en icône. « Saisir » ouvre la fiche d'un client.
  - Vérifier et envoyer : « Qui paie la course ? » gardé ; « Payer avec » ouvre le choix
    (ventes, MTN, Orange) ; pas de lien « Voir le reçu de l'envoi » (pas d'écran de reçu dans
    l'app : l'écran « Envoi parti » montre le code et les numéros). Texte du paiement d'un colis
    qui attend son point : ce que fait le serveur (Solde Tara puis ventes, sinon on demande de
    payer), la maquette disait « sinon par votre Solde Tara ».
  - Colis en attente : écran à part ouvert depuis une ligne en tête de Commandes ; lien valable
    **72 h** (la maquette dit 7 jours) ; colis bloqué : bouton « Payer » (Mobile Money ou nouvel
    essai) ; lien expiré : « Renvoyer le lien ».

- Expéditeur, PR 99 (30/11) : portefeuille, demander l'adresse, supprimer le compte, service
  client (commun avec le livreur). Choix du porteur (`DECISIONS.md`) et écarts gardés :
  - Portefeuille (`09_portefeuille`) : actions qui ouvrent une feuille (Recevoir, Recharger,
    Retirer ; Réserve ouvre son choix), tuile « Cette semaine » (boutique) avec le vrai
    pourcentage du serveur et la courbe des jours, mouvements en ronds (colis pour une
    commande). Gardés : vraie carte, solde masqué par le code secret, barre en pilule. Pas de
    lien « Tout voir » (pas d'écran de tous les mouvements : « Voir plus » en bas de la liste) ;
    pas de logo MTN / Orange sur les mouvements (le serveur ne dit pas l'opérateur d'une ligne) ;
    reversements et relevés restent sous les mouvements. La tuile montre l'encaissé de la
    semaine en clair, comme l'écran Activité.
  - Demander l'adresse (`10_demander_adresse`) : en-tête et sous-titre, Nom / Numéro côte à
    côte, « Envoyer par WhatsApp » vert avec le logo, « Par SMS » à côté, cartes à jauge ronde
    (vert reçu, liquide orange en attente, gris expiré). Gardés : petit bouton « Créer la
    livraison » sur un lien en attente ; date « jusqu'au 7 nov. à 11h00 » (maquette : 21/11) ;
    numéro tapé en clair (maquette : masqué). Petit écran ou grand texte : champs, boutons et
    petit bouton passent l'un sous l'autre.
  - Supprimer le compte (`06_supprimer_compte`, nouvelle capture `solde_…`) : « Mon compte et mes
    données », carte « Télécharger mes données », titre rouge, encadré orange, bouton à contour
    rouge (gris tant que quelque chose bloque). Texte validé du solde sous 30 000 F, lien
    « Appeler le service client » et « Ouvrir mon portefeuille » sous l'encadré. Gardé : la
    phrase « Vos livraisons passées restent, sans votre nom, pour la comptabilité ».
  - Service client (`17_service_client`, nouvelle capture `demandes_…` ; livreur :
    `18_service_client`) : en-tête et sous-titre, grand bouton orange en haut, demandes en
    cartes avec pastille (Envoyée et En cours en orange, Résolue en vert, Close en gris) et
    « ● Réponse » quand l'équipe a répondu (maquette du livreur, gardé aussi chez
    l'expéditeur), « Urgent ? Appelez le service client » en bas. Nouvelle demande : commande
    liée en carte, champs à libellé dans la case. Pas de lien « Mes demandes » sous le bouton
    d'envoi (le retour y mène) ; pas d'étiquette « AIDE » au-dessus du titre chez le livreur.

## Reste à comparer
- Expéditeur : tous les écrans du premier passage sont refaits ou comparés (voir ci-dessus).

Les listes d'écarts ci-dessous datent du premier passage (25 nov.).

## Expéditeur — écarts constatés (maquette → écran)
- Connexion : logo en tuile + colis 3D, titre bas, champs Pays / Numéro séparés, « WhatsApp ou SMS » ; à refaire
- Code : titre dans l'en-tête, ligne WhatsApp (point vert), 6 cases, « Lecture automatique du code… », « Recevoir par SMS · Renvoyer dans 0:42 » ; à refaire
- Conditions (nouvelle version) : comparer avec 02_conditions_nouvelle_version
- Bienvenue : « NOUVEAU COMPTE », nom de boutique seul, segment, colis 3D, champ Mobile Money ; comparer 03_bienvenue_boutique
- Accueil : 4 raccourcis (+ Activité), cartes en cours avec chip temps / « Décider », espacements
- Commandes : proche ; texte de recherche différent
- NL Carte (adresse) : en-tête titre+sous-titre, bulle d'aide, feuille « Point placé », repère, photo façade + note vocale
- NL Colis : en-tête « Nouvelle livraison / Étape 3 sur 5 · Colis / Fermer », tailles en cartes 3D, nature en puces, valeur, garantie, objets interdits
- NL Destinataire : champs nom/numéro, choix « Où livrer ? » en radios, carte adresse connue
- NL Enlèvement : radios, adresses détaillées, « Nouvelle adresse sur la carte » en pointillés
- NL Quand : deux cartes côte à côte + colis 3D
- NL Récap : résumé A/B, segment payeur, moyens de paiement radios, à encaisser, glisser pour commander
- Paiement en attente : jauge liquide + logo opérateur, numéro qui paie
- Profil : statistiques (livraisons, réussies, depuis), badges, « Revoir la présentation »
- Suivi (livreur trouvé) : barre d'étapes à 4 libellés, titre + chip « 4 min », ligne livreur, bloc QR « Code d'enlèvement »
- Suivi échec : compte à rebours 12', photo du lieu, options radios, « Relancer la livraison »
- Suivi livré : coche liquide, photo de remise, étoiles, mot pour l'équipe, « Envoyer ma note »
- Suivi retour : « Code de retour » en grand, frais
- Supprimer compte : « Mon compte et mes données », télécharger, avertissement solde
- Portefeuille : en-tête titre + œil + relevé, carte ventes, 3 actions, « Cette semaine », mouvements
- Demander l'adresse : champs côte à côte, WhatsApp vert / SMS, adresses demandées
- Service client : proche
- Démarrage : sans capture

## Livreur — écarts constatés (premier passage)
- Connexion : champs Pays / Numéro séparés, WhatsApp ou SMS
- Conditions : écran propre au livreur (sections numérotées, « Lu à 35 % », case à cocher)
- Hors ligne / En ligne : proches (carte réelle et pilule gardées)
- Proposition : proche (carte réelle)
- Non conforme : radios en liste, photo obligatoire
- Enlèvement : adresse + façade, attente, photo, code (Scanner / Taper 4 chiffres), liens
- Encaissement : proche
- Mes gains : jauge du jour, tuiles courses / en ligne / distance / note, meilleures heures
- (à finir : 01-02, 05-06, 08-11)

## Back-office, pages web : à vérifier
