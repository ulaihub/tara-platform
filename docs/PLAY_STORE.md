# Google Play : test fermé des deux apps

But (phase 7, lot L5) : un test fermé sur Google Play avec 30 marchands et 40 livreurs.
**Textes à faire relire par le porteur** avant de les coller dans la Play Console.

## Ce qui est prêt

- `tara aab` sur le serveur fabrique les deux fichiers pour Google Play, signés avec la clé
  d'envoi de chaque app, et un numéro de version qui monte de 1 à chaque passage
  ([`DEPLOIEMENT.md`](DEPLOIEMENT.md), « Apps pour Google Play »).
- Identifiants des apps : `cm.tara.app` (Tara, expéditeurs) et `cm.tara.rider` (Tara Livreur).
  Ils ne pourront plus changer après le premier envoi.
- Android 8.0 et plus (cahier des charges).

## Ce qui dépend du porteur

1. **Compte Google Play Console**, au nom de la société (25 dollars une fois ; vérification
   d'identité de Google, qui peut prendre plusieurs jours).
2. Créer les deux apps dans la Play Console, accepter **la signature par Google Play** (Google
   garde la clé finale ; notre clé d'envoi perdue peut alors être remplacée).
3. Envoyer les fichiers `.aab` dans **Tests → Test fermé**, coller les textes ci-dessous,
   ajouter les captures.
4. **Liste des testeurs** : adresses Gmail des 30 marchands et 40 livreurs (une liste par
   app). Chaque testeur accepte l'invitation par le lien que donne la Play Console.
5. **Avant d'installer la version du Play Store**, chaque testeur **désinstalle l'app de
   test** (`tara apk`) : la signature est différente, Android refuse la mise à jour.
6. **Page de la politique de confidentialité** : adresse à donner à Google,
   `https://suivi.<votre domaine>/confidentialite` (lot L12). Elle affiche
   `docs/juridique/politique-confidentialite.md` tel quel : **avant l'envoi**, remplir les blancs
   « [À COMPLÉTER] » (surlignés en jaune sur la page) et faire relire le texte par l'avocat.
7. **Questionnaires de la Play Console** à remplir par le porteur : classification du
   contenu, public visé (adultes), « sécurité des données ». Réponses à reprendre du
   [registre des traitements](juridique/registre-des-traitements.md) : numéro de téléphone,
   nom, position (livreur en course, adresse de livraison), photos, pièces d'identité des
   livreurs ; données chiffrées en transit ; suppression du compte possible depuis l'app.
   App livreur : position en arrière-plan pendant le service, à justifier (suivi de la course
   par l'expéditeur et le destinataire).
8. Après le premier envoi : ajouter l'empreinte SMS des apps du Play Store à
   `SMS_APP_HASHES` (lecture automatique du code, voir [`DEPLOIEMENT.md`](DEPLOIEMENT.md)).

## Fiche de l'app expéditeur « Tara »

**Titre** (30 caractères au plus) : `Tara : livraison à Douala`

**Description courte** (80 caractères au plus) :
`Envoyez vos colis à Douala : un livreur vient chercher, vous suivez la course.`

**Description longue** :

> Tara vous aide à faire livrer vos colis à Douala, simplement.
>
> • Commandez en une minute : où prendre le colis, où le livrer, et c'est parti.
> • Le prix est annoncé avant de commander.
> • Vous ne connaissez pas l'adresse exacte ? Envoyez un lien à votre client : il place
> lui-même son point sur la carte.
> • Un livreur proche accepte la course ; suivez-le sur la carte jusqu'à la remise.
> • La remise se fait avec un code envoyé par SMS au destinataire : votre colis arrive à la
> bonne personne.
> • Payez en espèces, par Orange Money ou MTN Mobile Money, ou avec votre solde Tara.
> • Vendeurs : faites encaisser le prix de vos articles à la livraison, l'argent arrive sur
> votre solde.
>
> L'app fonctionne sur les téléphones Android d'entrée de gamme et avec une connexion faible.
> Disponible en français et en anglais.

## Fiche de l'app livreur « Tara Livreur »

**Titre** : `Tara Livreur`

**Description courte** :
`Livrez avec Tara à Douala : recevez des courses près de vous et suivez vos gains.`

**Description longue** :

> Tara Livreur est l'app des livreurs partenaires de Tara à Douala, à moto, en voiture ou en
> utilitaire.
>
> • Passez en ligne et recevez les courses proches de vous.
> • Le trajet, l'adresse et le repère du client sont affichés ; ouvrez l'itinéraire dans
> votre app de navigation.
> • Enlèvement et remise avec un code : pas de litige sur le colis.
> • L'app garde vos actions quand le réseau coupe et les envoie dès qu'il revient.
> • Suivez vos gains, rechargez et retirez votre solde par Mobile Money.
> • Bouton d'alerte en cas de danger.
>
> Inscription avec vérification de vos pièces par l'équipe Tara avant la première course.
> Disponible en français et en anglais.

## Captures proposées

Prises dans les captures de test (données fictives), thème clair, 390×844 :
`apps/<app>/test/goldens/<écran>/light_390x844_text100.png`. Google demande au moins
2 captures par app (8 au plus).

- **Tara** (`apps/client/test/goldens/`) : `04_accueil_particulier`, `05_adresse_carte`,
  `05_recapitulatif`, `06_suivi_en_route`, `06_suivi_livre`.
- **Tara Livreur** (`apps/rider/test/goldens/`) : `06_accueil_en_ligne`, `07_proposition`,
  `09_en_route`, `09_livraison`, `13_activite`.

Il faudra aussi une **icône de 512×512** et une **image de présentation de 1024×500** par app
(non faites : à préparer à partir du logo, sur demande du porteur).
