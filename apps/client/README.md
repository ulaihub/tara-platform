# App Tara (Flutter, Android puis iOS)

Application des expéditeurs, particuliers et marchands (phase 5 : A1, A2, A4, B1 à B5,
C1 à C6, F1, F4, G1). Priorité : le lien de localisation (B3), qui permet au destinataire
de placer lui-même son point.

Même style que l'app livreur : le design (`packages/tara_ui`), le client de l'API et la
session (`packages/tara_core`) et l'outillage de test (`packages/tara_test`) sont partagés.
Pas de maquette dédiée : chaque écran est soumis au porteur du projet avant d'être gardé.

```sh
flutter pub get
flutter gen-l10n
flutter test                      # tests et captures (2 thèmes, 390×844 et 360×640, texte 130 % ;
                                  # présentation aussi à 360, 393, 412 et texte 200 %)
flutter run --dart-define=TARA_API_URL=http://10.0.2.2:3000
```

Identifiant Android : `cm.tara.app` (icône claire ; l'app livreur a l'icône sombre).
Notifications : à brancher quand l'app sera enregistrée dans le projet Firebase.

**Portefeuille** (PR 99) : chaque action (Recevoir, Recharger, Retirer) ouvre sa feuille, la
réserve s'ouvre directement ; la page garde les cartes, les actions, « Cette semaine » (boutique,
chiffres de `GET /me/merchant/activity?period=week`, ouvre l'écran Activité) et les
mouvements. La feuille ouverte est retenue une seule fois à l'ouverture et oubliée à la
fermeture (PR 116, R5) : avant, une feuille fermée pendant un nouveau dessin bloquait les
suivantes.

**Retour sans dette** (PR 94) : après un échec, le prix du retour est annoncé (frais, part du
solde, reste à payer) ; le reste se paie par Mobile Money dans l'app. Non payé à temps : le
colis part au bureau Tara ; l'écran « Colis gardé au bureau Tara » montre l'adresse, les
horaires, les jours restants et le paiement, puis le code de retrait.

**Choix du véhicule** (PR 119, R12) : au récapitulatif d'une livraison seule, « Véhicule »
(Moto, Voiture, ou Tricycle et Camionnette pour un gros objet) apparaît quand le devis
propose plus d'une option (`vehicleOptions`) ; le choix relance le devis et part avec la
commande (`vehicleType`). Au suivi, le véhicule s'écrit « Camionnette blanche Toyota · LT 456
CC » (`vehicleDescription` de `tara_ui`). Capture : `05_recapitulatif/camionnette_*`.

**Paiement refusé faute de solde** (PR 114, R1) : commande, recharge du portefeuille et
paiements du suivi disent « Solde Mobile Money insuffisant. Rechargez votre compte Orange Money
ou MTN MoMo, puis réessayez (ou rechargez au bureau Tara). » quand le serveur renvoie
`failureCode: INSUFFICIENT_FUNDS`, et « Paiement refusé par l'opérateur : solde insuffisant, code
secret incorrect ou demande refusée… » pour `OPERATOR_REFUSED` (refus de Sebpay sans cause
précise).

**Plantages remontés** (L7) : `tara_core/monitoring` envoie à Sentry les erreurs Dart
(sans numéro, nom, position ni code) quand l'app est construite avec `TARA_SENTRY_DSN`
(`tara apk`, `tara aab`) ; sans adresse, rien ne part.

**Protections du téléphone** (L10) : à l'ouverture, le téléphone est contrôlé (Google Play
Integrity et signes d'un téléphone modifié, `android/…/DeviceIntegrityChannel.kt`) ; le
résultat est seulement noté par le serveur, l'expéditeur n'est jamais bloqué.

**Photos sous 150 Ko** (L8) : chaque photo est réduite par `tara_core/media/photo_size.dart`
avant l'envoi (qualité, puis taille) ; testé sans téléphone.
