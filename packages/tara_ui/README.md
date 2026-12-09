# tara_ui

Design Tara partagé par l'app livreur (`apps/rider`) et l'app expéditeur (`apps/client`) :
couleurs et thèmes clair et sombre, typographie, composants (boutons, cartes de verre,
champs, puces), animations liquides, icônes de la maquette, polices embarquées.

Un écran s'écrit avec ces briques ; une nouvelle couleur ou un nouveau composant s'ajoute
ici, jamais dans une seule app. Polices : `packages/tara_ui/Sora` et
`packages/tara_ui/PlusJakartaSans` (déclarées dans ce paquet, embarquées par les apps).

Écrans d'argent (`components/money.dart`, PR 96) : carte de solde en relief `MoneyCard`, pavé
« Autre montant » `showAmountSheet` (le contrôle du montant reste à l'app : il suit les règles
du serveur), bouton de demande Mobile Money `MoneyActionButton` (orange, liquide pendant
l'attente, vert une fois payé), encadré vert `DoneBox`, fond `moneyBlobs`.

En-tête des maquettes (`components/title_bar.dart`, PR 98) : `TitleBar`, bouton retour rond `BackButtonRound` (R7, PR 122, partout),
titre, sous-titre et action facultative à droite (« Vider »).

Ajouts de la PR 99 : bouton vert `WhatsAppButton` (`buttons.dart`, logo `TaraIcons.whatsapp`
dessiné plein) ; `BoxedField` sur plusieurs lignes (`minLines`, `maxLines`, `maxLength`) ;
service client (`support_flow.dart`, commun aux deux apps) refait selon les maquettes
Client-Support et Livreur-Support : `SupportStrings` demande en plus `subtitle` et `day`, et
`callUs` est devenu un texte simple (« Urgent ? Appelez le service client », le numéro est lu
par le lecteur d'écran).

Ajouts de la PR 119 : `vehicleTypes`, marques par type (`vehicleBrandsFor`, `carBrands`,
`vanBrands`) et `vehicleDescription` (« Camionnette blanche Toyota · LT 456 CC ») dans
`vehicle_labels.dart` ; icônes `TaraIcons.car`, `van`, `tricycle` et `TaraIcons.vehicle(type)`.

Bouton principal `PrimaryButton` : **une seule hauteur, 40 px** (`PrimaryButton.height`, PR 120,
R9), aussi utilisée par `MoneyActionButton` et le bouton « Suivant » de la présentation ;
ne pas passer de hauteur écran par écran.

Champ téléphone `PhoneField` (`inputs.dart`, R8, PR 122) : case « Pays » fixe (drapeau + « +237 »)
puis le numéro, partout où l'on tape un numéro ; `PhonePrefixButton` est retiré.
