// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get addLegalIds => 'Add RCCM and NIU (optional)';

  @override
  String get back => 'Back';

  @override
  String get categoryBeauty => 'Beauty';

  @override
  String get categoryElectronics => 'Electronics';

  @override
  String get categoryFashion => 'Fashion';

  @override
  String get categoryFood => 'Food';

  @override
  String get categoryHome => 'Home';

  @override
  String get categoryOther => 'Other';

  @override
  String get change => 'Change';

  @override
  String codeSentTo(String phone) {
    return 'Code sent by text message to $phone';
  }

  @override
  String get codeAutoReading => 'Reading the code automatically…';

  @override
  String resendShort(String time) {
    return 'Resend in $time';
  }

  @override
  String get resendCode => 'Resend the code';

  @override
  String smsAvailableIn(String time) {
    return 'You can ask for the text message in $time.';
  }

  @override
  String get codeTitle => 'Enter the code you received';

  @override
  String get continueLabel => 'Continue';

  @override
  String get countryLabel => 'Country';

  @override
  String countryCodeLabel(String code) {
    return 'Country code $code';
  }

  @override
  String digitLabel(int index) {
    return 'Digit $index';
  }

  @override
  String get firstName => 'First name';

  @override
  String get genericError => 'Something went wrong. Please try again.';

  @override
  String get getCode => 'Get the code';

  @override
  String get haveReferral => 'I have a referral code';

  @override
  String get kindPerson => 'For myself';

  @override
  String get kindPersonHelp => 'You can switch to shop mode later, from your profile.';

  @override
  String get kindQuestion => 'You send parcels…';

  @override
  String get kindShop => 'For my shop';

  @override
  String get kindShopHelp => 'Money collected on delivery is paid out to you by Mobile Money.';

  @override
  String get lastName => 'Last name';

  @override
  String get legalAnd => ' and the ';

  @override
  String get legalPrefix => 'New account: you will read and accept the ';

  @override
  String get logout => 'Sign out';

  @override
  String get networkError => 'No internet connection. Check the network and try again.';

  @override
  String get niu => 'NIU';

  @override
  String get niuHint => 'e.g. M012345678901A';

  @override
  String get noSms => 'No SMS? Contact support';

  @override
  String get payoutHelp => 'Mobile Money number that receives your collected sales.';

  @override
  String get payoutNumber => 'Mobile Money number';

  @override
  String get payoutTitle => 'Payouts';

  @override
  String get phoneHelp => 'You will receive a free text message. No email needed.';

  @override
  String get phoneHint => '6XX XX XX XX';

  @override
  String get phoneInvalid => '9-digit Cameroonian mobile number starting with 6.';

  @override
  String get phoneLabel => 'Phone number';

  @override
  String get privacy => 'privacy policy';

  @override
  String get rccm => 'RCCM';

  @override
  String get rccmHint => 'e.g. RC/DLA/2024/B/1234';

  @override
  String get referralHint => 'e.g. TARA-7KQ2PM';

  @override
  String get referralLabel => 'Referral code';

  @override
  String get requiredField => 'Required';

  @override
  String get resend => 'Resend';

  @override
  String resendIn(String time) {
    return 'Resend the code in $time';
  }

  @override
  String get resendNow => 'Didn’t get anything?';

  @override
  String get retry => 'Retry';

  @override
  String get senderSpace => 'Send your parcels';

  @override
  String get shopCategory => 'Category (optional)';

  @override
  String get shopName => 'Shop name';

  @override
  String get shopNameHint => 'e.g. Awa Fashion';

  @override
  String get signInBody =>
      'Sign in with your number, or create your account. We send you a code on WhatsApp or by text message.';

  @override
  String get signInTitle => 'Your parcels delivered in Douala';

  @override
  String get terms => 'terms of use';

  @override
  String get validate => 'Confirm';

  @override
  String get welcomeBody => 'Your name appears in the messages sent to your recipients.';

  @override
  String get welcomeKicker => 'New account';

  @override
  String get yourName => 'Your name';

  @override
  String get yourNameHint => 'e.g. Awa Ngono';

  @override
  String get shopNameLabel => 'Your shop name';

  @override
  String get payoutReceives => 'It receives your collected sales';

  @override
  String get welcomeTitle => 'Welcome to Tara';

  @override
  String get appTitle => 'Tara';

  @override
  String get goodMorning => 'Good morning,';

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String notificationsUnread(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count new', one: '1 new');
    return 'Notifications, $_temp0';
  }

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count unread', one: '1 unread');
    return '$_temp0';
  }

  @override
  String get unreadLabel => 'Unread';

  @override
  String get allRead => 'All read';

  @override
  String get readAll => 'Read all';

  @override
  String get noNotifications => 'Nothing new. Your deliveries, payments and received addresses will show here.';

  @override
  String get notificationsError => 'Couldn’t load notifications.';

  @override
  String get justNow => 'just now';

  @override
  String minutesAgo(int minutes) {
    return '$minutes min ago';
  }

  @override
  String yesterdayAt(String time) {
    return 'yesterday $time';
  }

  @override
  String get quickActivity => 'Activity';

  @override
  String get activityTitle => 'My activity';

  @override
  String get activityToday => 'today';

  @override
  String get activityThisWeek => 'this week';

  @override
  String get activityThisMonth => 'this month';

  @override
  String get activityPeriod => 'Period';

  @override
  String get periodDay => 'Day';

  @override
  String get periodWeek => 'Week';

  @override
  String get periodMonth => 'Month';

  @override
  String get activityError => 'Couldn’t load your activity.';

  @override
  String get kpiDeliveries => 'Deliveries';

  @override
  String get kpiCollected => 'Collected';

  @override
  String get kpiSuccess => 'Success';

  @override
  String pointsShort(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count pts', one: '1 pt');
    return '$_temp0';
  }

  @override
  String get topZones => 'Most delivered areas';

  @override
  String averageDelay(String delay) {
    return 'Average time $delay';
  }

  @override
  String get noZonesYet => 'No deliveries in this period yet.';

  @override
  String minutesShort(int minutes) {
    return '$minutes min';
  }

  @override
  String hoursMinutes(int hours, String minutes) {
    return '$hours h $minutes';
  }

  @override
  String get chartSales => 'Collected sales';

  @override
  String get legendSales => 'Sales';

  @override
  String get legendDeliveries => 'Deliveries';

  @override
  String hourShort(int hour) {
    return '${hour}h';
  }

  @override
  String hourLong(int hour) {
    return '$hour:00';
  }

  @override
  String weekShort(int number) {
    return 'Wk $number';
  }

  @override
  String daysRange(int from, int to, String month) {
    return '$month $from–$to';
  }

  @override
  String get goodEvening => 'Good evening,';

  @override
  String get tabHome => 'Home';

  @override
  String get tabOrders => 'Orders';

  @override
  String get tabProfile => 'Profile';

  @override
  String get sendTitle => 'Send a parcel';

  @override
  String get sendBody => 'A rider picks it up and delivers it in Douala, with live tracking.';

  @override
  String get newDelivery => 'New delivery';

  @override
  String get askAddress => 'Ask the recipient for their address';

  @override
  String get shopBalance => 'Shop sales';

  @override
  String get shopBalanceDaily => 'To receive · paid to your Mobile Money every night';

  @override
  String get shopBalanceOnDemand => 'To receive · paid out when you ask';

  @override
  String get inProgress => 'In progress';

  @override
  String get ordersSearchHint => 'Customer, landmark or TR-…';

  @override
  String ordersActiveTab(int count) {
    return 'In progress · $count';
  }

  @override
  String ordersSummaryActive(int count, int decide) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count in progress',
      one: '1 in progress',
      zero: 'Nothing in progress',
    );
    String _temp1 = intl.Intl.pluralLogic(decide, locale: localeName, other: ' · $decide to decide', zero: '');
    return '$_temp0$_temp1';
  }

  @override
  String ordersSummaryHistory(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count finished deliveries',
      one: '1 finished delivery',
      zero: 'No finished deliveries',
    );
    return '$_temp0';
  }

  @override
  String get ordersNoMatch => 'No delivery matches your search.';

  @override
  String get ordersTomorrow => 'tomorrow';

  @override
  String ordersReceiptOf(String reference) {
    return 'Receipt for $reference';
  }

  @override
  String heroTonight(String hour) {
    return 'Tonight at $hour:00';
  }

  @override
  String heroPaidOut(String amount) {
    return '$amount paid out';
  }

  @override
  String get heroOnDemand => 'When you ask';

  @override
  String heroToReceive(String amount) {
    return '$amount to receive';
  }

  @override
  String get whereToDeliver => 'Where to deliver?';

  @override
  String get whereToDeliverHint => 'Customer’s name, number or area';

  @override
  String get quickBulk => 'Several parcels';

  @override
  String get quickAskAddress => 'Ask for the address';

  @override
  String get quickReceipts => 'My receipts';

  @override
  String get seeAll => 'See all';

  @override
  String get chipDecide => 'Decide';

  @override
  String get chipPay => 'Pay';

  @override
  String get noOrdersInProgress => 'No delivery in progress. Your parcels show up here as soon as they are sent.';

  @override
  String statusScheduled(String when) {
    return 'Scheduled $when';
  }

  @override
  String get statusSearching => 'Looking for a rider';

  @override
  String get statusRiderComing => 'Rider on the way to pickup';

  @override
  String get statusInDelivery => 'Out for delivery';

  @override
  String get statusFailed => 'Delivery failed · your decision needed';

  @override
  String get statusRiderComingYou => 'Rider on the way to you';

  @override
  String get statusRiderComingShop => 'Rider on the way to your shop';

  @override
  String statusRiderArriving(String name) {
    return '$name is coming';
  }

  @override
  String get statusFailedYouDecide => 'Delivery failed · your call';

  @override
  String etaMinutes(int minutes) {
    return '$minutes min';
  }

  @override
  String todayAt(String time) {
    return 'today at $time';
  }

  @override
  String tomorrowAt(String time) {
    return 'tomorrow at $time';
  }

  @override
  String get ordersError => 'Could not load your deliveries.';

  @override
  String get finished => 'Finished';

  @override
  String get noOrdersFinished => 'No finished delivery yet.';

  @override
  String statusDelivered(String day) {
    return 'Delivered · $day';
  }

  @override
  String get statusReturned => 'Returned to sender';

  @override
  String get statusCancelled => 'Cancelled';

  @override
  String get today => 'today';

  @override
  String get yesterday => 'yesterday';

  @override
  String get referralTitle => 'Referral';

  @override
  String get profileSecurityValue => 'PIN, fingerprint';

  @override
  String get profileDisplayRow => 'Display and sounds';

  @override
  String get profileTermsRow => 'Terms and my data';

  @override
  String get profilePlanChip => 'Pro plan';

  @override
  String get profileReferShop => 'Refer a shop';

  @override
  String get profileReferBody => 'They get a discount on their first deliveries.';

  @override
  String get profileShare => 'Share';

  @override
  String get profileSupportRow => 'Customer service';

  @override
  String profileReferralShare(String code) {
    return 'Deliver with Tara in Douala: when you sign up, enter my code $code for a discount on your first deliveries.';
  }

  @override
  String get referralBody => 'Share your code: your friends enter it when signing up and get a discount.';

  @override
  String appVersion(String version) {
    return 'Tara · version $version';
  }

  @override
  String get cancel => 'Cancel';

  @override
  String get displaySection => 'Display';

  @override
  String get effectsAutoReduced => 'Reduced automatically on this phone.';

  @override
  String get effectsFull => 'Full';

  @override
  String get effectsHint => 'Reduced: fewer effects, smoother on a modest phone.';

  @override
  String get glassLabel => 'Bar transparency';

  @override
  String get glassClear => 'Glass';

  @override
  String get glassBalanced => 'Balanced';

  @override
  String get glassOpaque => 'Solid';

  @override
  String get glassHint => 'Changes how see-through the bottom bar and the buttons at the bottom of the screen are.';

  @override
  String get effectsLabel => 'Animations';

  @override
  String get effectsReduced => 'Reduced';

  @override
  String get helpSection => 'Help';

  @override
  String get languageLabel => 'Language';

  @override
  String get logoutConfirm => 'You will no longer receive notifications on this phone until you sign in again.';

  @override
  String get optionAuto => 'Auto';

  @override
  String get supportTara => 'Tara support';

  @override
  String get themeDark => 'Dark';

  @override
  String get themeLabel => 'Theme';

  @override
  String get themeLight => 'Light';

  @override
  String get prohibitedTitle => 'Prohibited items';

  @override
  String get prohibitedWeapons => 'Weapons, including knives, and ammunition';

  @override
  String get prohibitedIllegal => 'Illegal goods: drugs, counterfeits';

  @override
  String get prohibitedDangerous => 'Dangerous goods: gas, fuel, flammable, explosive or corrosive products';

  @override
  String get prohibitedAnimals => 'Live animals';

  @override
  String get prohibitedCash => 'Bundles of cash';

  @override
  String get prohibitedPledge => 'By sending the parcel, you confirm it contains none of these.';

  @override
  String get close => 'Close';

  @override
  String stepOf(int current, int total, String title) {
    return 'Step $current of $total · $title';
  }

  @override
  String get stepPickup => 'Pickup';

  @override
  String get stepRecipient => 'Recipient';

  @override
  String get stepPackage => 'Parcel';

  @override
  String get stepWhen => 'When';

  @override
  String get stepSummary => 'Summary';

  @override
  String get pickupTitle => 'Where should we collect the parcel?';

  @override
  String get pickupBody => 'The rider picks it up at this address.';

  @override
  String get noPickupYet => 'No saved address yet. Place your shop or home on the map: it will be here next time.';

  @override
  String get addressesError => 'Couldn’t load your addresses.';

  @override
  String get newAddress => 'New address';

  @override
  String get newAddressOnMap => 'New address on the map';

  @override
  String get pickupRequired => 'Choose or add the pickup address.';

  @override
  String get pickupAddressTitle => 'Pickup address';

  @override
  String get locationUnavailable => 'Location not found: move the map to the right spot.';

  @override
  String get myPosition => 'My location';

  @override
  String get pinHint =>
      'Drag the map: the pin in the middle marks the exact entrance. The neighbourhood shows as soon as it lands.';

  @override
  String get pinHintShort => 'Drag the map: the pin in the centre marks the exact entrance.';

  @override
  String get placePointTitle => 'Place the point';

  @override
  String get landmarkForRider => 'Landmark for the rider';

  @override
  String get validatePoint => 'Confirm this point';

  @override
  String get pinPlaced => 'Pin placed';

  @override
  String get pinOutOfArea => 'Outside the delivery area';

  @override
  String get neighborhoodLabel => 'Neighbourhood';

  @override
  String get neighborhoodAuto => 'Taken from the point on the map';

  @override
  String get neighborhoodSearch => 'Search a neighbourhood';

  @override
  String get landmarkLabel => 'Landmark';

  @override
  String get landmarkHint => 'E.g. Blue gate after the crossroads pharmacy';

  @override
  String get landmarkRequired => 'Describe a visible landmark (at least 3 characters).';

  @override
  String get addressLabel => 'Label';

  @override
  String get labelShop => 'Shop';

  @override
  String get labelHome => 'Home';

  @override
  String get labelOffice => 'Office';

  @override
  String get saveAddress => 'Save address';

  @override
  String get recipientTitle => 'Who receives the parcel?';

  @override
  String get recipientBody => 'We send them delivery tracking by SMS.';

  @override
  String get recipientName => 'Recipient’s name';

  @override
  String get recipientNameHint => 'E.g. Marie Ngo';

  @override
  String get recipientPhone => 'Their number';

  @override
  String get recipientNameRequired => 'Enter the recipient’s name.';

  @override
  String get recentRecipients => 'Recent';

  @override
  String deliveriesCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count deliveries', one: '1 delivery');
    return '$_temp0';
  }

  @override
  String get deliveryAddress => 'Delivery address';

  @override
  String get placeOnMap => 'Place on the map';

  @override
  String get placeOnMapBody => 'You know where to deliver: place the pin yourself.';

  @override
  String get askRecipient => 'Ask the recipient';

  @override
  String get askRecipientBody => 'They get a link and place their own point on the map.';

  @override
  String get pickFromContacts => 'Pick from my contacts';

  @override
  String get whereToDeliverQ => 'Where to deliver?';

  @override
  String get knownAddress => 'Known address';

  @override
  String lastDeliveryTo(String name, String when) {
    return 'Last delivery to $name: $when';
  }

  @override
  String daysAgo(int days) {
    return '$days days ago';
  }

  @override
  String get placePointOnMap => 'Place the point on the map';

  @override
  String get placePointOnMapBody => 'You know the place';

  @override
  String get askRecipientShort => 'They get a link and place their own point';

  @override
  String get placedByYou => 'Placed by you';

  @override
  String get withPhotoAndVoice => 'photo and voice note';

  @override
  String get withPhoto => 'front photo';

  @override
  String get withVoice => 'voice note';

  @override
  String get viaWhatsapp => 'WhatsApp';

  @override
  String get viaSms => 'SMS';

  @override
  String get recipientFirst => 'First enter the recipient’s name and number.';

  @override
  String linkSentTitle(String name) {
    return 'Link sent to $name';
  }

  @override
  String get linkWaiting =>
      'Waiting for their point: the address shows here as soon as they place it. You can carry on meanwhile.';

  @override
  String get linkExpired => 'The link expired without an answer.';

  @override
  String get resendLink => 'Send the link again';

  @override
  String get placeMyself => 'Place it myself';

  @override
  String get changeAddress => 'Change address';

  @override
  String get addressVerified => 'Address confirmed by a delivery';

  @override
  String get addressVerifiedShort => 'confirmed by a delivery ✓';

  @override
  String get addressFromRecipient => 'Placed by the recipient';

  @override
  String get addressRequired => 'Say where to deliver the parcel.';

  @override
  String get whatsappUnavailable => 'WhatsApp didn’t open. Try SMS.';

  @override
  String get smsUnavailable => 'SMS didn’t open on this phone.';

  @override
  String locationLinkMessage(String name, String sender, String url) {
    return 'Hello $name, $sender is sending you a parcel with Tara. Tell us where to deliver it: $url';
  }

  @override
  String get packageTitle => 'What’s in the parcel?';

  @override
  String get packageBody => 'So the rider knows how to carry it.';

  @override
  String get parcelPhotoTitle => 'Take a photo of the parcel';

  @override
  String get parcelPhotoBody => 'Optional · we suggest the size and contents, you check.';

  @override
  String get parcelPhotoAnalyzing => 'Analysing the photo…';

  @override
  String get parcelPhotoAnalyzingBody => 'A few seconds.';

  @override
  String get parcelPhotoApplied => 'Suggestion applied';

  @override
  String parcelPhotoAppliedBody(String summary) {
    return '$summary. Check below.';
  }

  @override
  String get parcelPhotoNotParcel => 'No parcel recognised';

  @override
  String get parcelPhotoNotParcelBody => 'Retake the photo with only the parcel in frame.';

  @override
  String get parcelPhotoAttached => 'Photo attached';

  @override
  String get parcelPhotoAttachedBody => 'The rider will see it. Choose the size and contents below.';

  @override
  String parcelPhotoProhibited(String items) {
    return 'The photo seems to show: $items. These items are forbidden. If this is a mistake, you can continue: the Tara team and the rider will be informed.';
  }

  @override
  String sizeShort(String size) {
    return 'Size $size';
  }

  @override
  String parcelSize(String size) {
    return 'Parcel $size';
  }

  @override
  String get contentsLabel => 'Contents';

  @override
  String get contentsShortLabel => 'Type';

  @override
  String get contentsDocuments => 'Documents';

  @override
  String get contentsClothing => 'Clothes, shoes';

  @override
  String get contentsMedicine => 'Medicines';

  @override
  String get contentsLaundry => 'Laundry';

  @override
  String get contentsHousehold => 'Kitchen, home';

  @override
  String get contentsElectronics => 'Electronics';

  @override
  String get contentsFood => 'Food';

  @override
  String get contentsBeauty => 'Beauty';

  @override
  String get contentsSecondhand => 'Second-hand';

  @override
  String get contentsOther => 'Other';

  @override
  String get contentsRequired => 'Choose what the parcel contains.';

  @override
  String get descriptionLabel => 'Details (optional)';

  @override
  String get descriptionLabelRequired => 'Describe the contents';

  @override
  String get descriptionRequired => 'Say what the parcel contains.';

  @override
  String get descriptionHintDocuments => 'E.g. Signed contract, file';

  @override
  String get descriptionHintClothing => 'E.g. 2 pairs of shoes';

  @override
  String get descriptionHintMedicine => 'E.g. Pharmacy prescription';

  @override
  String get descriptionHintLaundry => 'E.g. 1 bag of ironed laundry';

  @override
  String get descriptionHintHousehold => 'E.g. Pot and 6 glasses';

  @override
  String get descriptionHintElectronics => 'E.g. Phone and charger';

  @override
  String get descriptionHintFood => 'E.g. Birthday cake';

  @override
  String get descriptionHintBeauty => 'E.g. Wig, creams';

  @override
  String get descriptionHintSecondhand => 'E.g. Vintage lamp';

  @override
  String get descriptionHintOther => 'E.g. Motorbike part';

  @override
  String get sizeLabel => 'Size';

  @override
  String sizeMax(int kg) {
    return '≤ $kg kg';
  }

  @override
  String get sizeHelpS => 'Up to 2 kg · fits in one hand: envelope, phone, medicines.';

  @override
  String get sizeHelpM => 'Up to 5 kg · shoe box, small bag of clothes.';

  @override
  String get sizeHelpL => 'Up to 10 kg · medium box, laundry bag.';

  @override
  String get sizeHelpXL => 'Up to 20 kg · large box, small appliance. XL parcel surcharge.';

  @override
  String get sizeBulky => 'Bulky item';

  @override
  String get sizeBulkyShort => 'Big';

  @override
  String get sizeBulkyVehicle => 'tricycle';

  @override
  String get sizeBulkyBody => 'Fridge, cooker, mattress, furniture · delivered by tricycle';

  @override
  String get sizeHelpBulky => 'Too big or too heavy for a motorbike: tricycle or van rate, shown before you order.';

  @override
  String get loadingHelpTitle => 'Help with loading';

  @override
  String get loadingHelpBody => 'The rider comes with a helper. Handling surcharge shown before you order.';

  @override
  String get loadingHelpShort => 'two-person loading';

  @override
  String get fragileTitle => 'Fragile';

  @override
  String get fragileBody => 'The rider carries it with care.';

  @override
  String get codLabel => 'To collect from the recipient';

  @override
  String get codHint => '0 if nothing to collect';

  @override
  String get codHelp =>
      'The rider collects this amount on delivery; it goes to your sales, minus a 2% collection fee (at least 250 F), and is paid out to your Mobile Money.';

  @override
  String get codTooHigh => '500,000 F at most per delivery.';

  @override
  String get valueLabel => 'Value of the contents (optional)';

  @override
  String get valueHint => 'E.g. 25,000';

  @override
  String get valueHelp =>
      'In FCFA. Never shown to the rider. Sets the cap on what the rider or their agency owes for loss or damage: free up to 25,000 F, then a 1% fee on the value above.';

  @override
  String get valueHelpShort =>
      'Never shown to the rider. Sets the cap on what the rider or their agency owes if it is lost.';

  @override
  String guaranteeFree(String amount) {
    return 'Value declaration free up to $amount.';
  }

  @override
  String valueFeeHint(String amount) {
    return 'Value declaration fee: +$amount on the delivery price.';
  }

  @override
  String get valueFeeLine => 'Value declaration fee';

  @override
  String get valueTooHigh => '500,000 F at most. For a more valuable parcel, call customer service before sending.';

  @override
  String get instructionsLabel => 'Instructions for the rider (optional)';

  @override
  String get instructionsHint => 'E.g. Call on arrival, ring at the green gate';

  @override
  String get soundsLabel => 'Sounds';

  @override
  String get soundsHint => 'Order sent, address received, parcel delivered… Your phone’s silent mode is respected.';

  @override
  String get whenTitle => 'When should the rider come?';

  @override
  String get whenBody => 'They collect the parcel, then deliver it right away.';

  @override
  String get whenNow => 'Now';

  @override
  String get whenNowBody => 'A rider sets off as soon as possible.';

  @override
  String get whenLater => 'Schedule';

  @override
  String get whenLaterBody => 'A day and time, up to 7 days ahead.';

  @override
  String get dayLabel => 'Day';

  @override
  String get timeLabel => 'Pickup time';

  @override
  String get dayToday => 'Today';

  @override
  String get dayTomorrow => 'Tomorrow';

  @override
  String get dayTodayShort => 'Today';

  @override
  String get dayTomorrowShort => 'Tmrw';

  @override
  String dateAt(String date, String time) {
    return '$date at $time';
  }

  @override
  String scheduledSummary(String when) {
    return 'Pickup planned $when.';
  }

  @override
  String get nightSurcharge => 'Between 8 pm and 6 am, a night surcharge applies.';

  @override
  String get slotRequired => 'Choose a pickup time.';

  @override
  String get salesToday => 'Collected today';

  @override
  String salesDeliveries(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count deliveries',
      one: '1 delivery',
      zero: 'No delivery',
    );
    return '$_temp0';
  }

  @override
  String toReceiveDaily(String amount) {
    return '$amount to receive tonight';
  }

  @override
  String toReceiveOnDemand(String amount) {
    return '$amount to receive';
  }

  @override
  String payoutSent(String amount) {
    return '$amount sent to your Mobile Money';
  }

  @override
  String get summaryTitle => 'Check and order';

  @override
  String get summaryBody => 'The price is worked out for this route and time.';

  @override
  String get whenNowShort => 'As soon as possible';

  @override
  String deliveryNumber(int n) {
    return 'Parcel no. $n';
  }

  @override
  String waitingPoint(String name) {
    return 'Waiting for $name to place their point';
  }

  @override
  String get removeDelivery => 'Remove';

  @override
  String get addDelivery => 'Add a delivery';

  @override
  String get addDeliveryHint =>
      'Up to 10 parcels from the same pickup: one code, one payment. Each parcel goes with a rider suited to its size.';

  @override
  String get priceBase => 'Delivery';

  @override
  String get mobileMoneyFeeLine => 'Mobile Money fee';

  @override
  String get priceBaseTricycle => 'Delivery by tricycle';

  @override
  String get surchargeExpress => 'Express';

  @override
  String get surchargeHeavy => 'XL parcel';

  @override
  String get surchargeHandling => 'Handling (two-person loading)';

  @override
  String get surchargeNight => 'Night surcharge';

  @override
  String get surchargeWeather => 'Weather surcharge';

  @override
  String get surchargeOther => 'Surcharge';

  @override
  String get discount => 'Discount';

  @override
  String proDiscountLine(String percent) {
    return 'Pro rate ($percent)';
  }

  @override
  String promoBeatenByPro(String percent) {
    return 'Your pro rate (−$percent) is better: this code isn\'t used.';
  }

  @override
  String get totalLabel => 'Total';

  @override
  String get courseFreeCover => 'Delivery · free value declaration';

  @override
  String get quoting => 'Working out the price…';

  @override
  String get promoLabel => 'Promo code';

  @override
  String get promoHint => 'E.g. WELCOME';

  @override
  String get applyPromo => 'Apply';

  @override
  String promoApplied(String code) {
    return 'Code $code applied';
  }

  @override
  String get whoPays => 'Who pays for the delivery?';

  @override
  String get payerMe => 'Me';

  @override
  String get payerRecipient => 'The recipient';

  @override
  String get recipientPaysBody => 'The recipient pays on delivery, in cash or by Mobile Money.';

  @override
  String codToCollectFrom(String name) {
    return 'To collect from $name';
  }

  @override
  String get codPaidToSales => 'Paid out with your sales';

  @override
  String get payMtn => 'MTN Mobile Money';

  @override
  String get payOrange => 'Orange Money';

  @override
  String get mobileMoney => 'Mobile Money';

  @override
  String get payMomoBody => 'You confirm the payment on your phone.';

  @override
  String get payWallet => 'Tara balance';

  @override
  String get payWalletShop => 'My sales';

  @override
  String payWalletBody(String amount) {
    return 'Available: $amount';
  }

  @override
  String walletTooLow(String amount) {
    return 'Available: $amount, not enough for this order.';
  }

  @override
  String get payCash => 'Cash at pickup';

  @override
  String get payCashBody => 'You pay the rider when they collect the parcel.';

  @override
  String get payerPhoneLabel => 'Paying number';

  @override
  String orderFor(String amount) {
    return 'Order · $amount';
  }

  @override
  String get orderSlide => 'Slide to order';

  @override
  String get paymentRequired => 'Choose how to pay.';

  @override
  String linkPendingBlock(String name) {
    return 'Wait for $name to place their point, or place it yourself.';
  }

  @override
  String get payingTitle => 'Confirm the payment on your phone';

  @override
  String payingBody(String amount, String phone) {
    return 'A $amount request is arriving on $phone: enter your Mobile Money PIN to confirm it.';
  }

  @override
  String payingBodyOperator(String amount, String phone, String operator) {
    return 'A request for $amount is coming to $phone: enter your $operator PIN to approve it. We start looking for a rider right after.';
  }

  @override
  String get paymentFailedBody => 'Payment refused, cancelled or expired. Try again, or cancel the delivery.';

  @override
  String payerPhoneHelp(String operator) {
    return 'The payment request goes to this $operator number.';
  }

  @override
  String get cancelDelivery => 'Cancel the delivery';

  @override
  String get paymentFailed => 'The payment didn’t go through.';

  @override
  String get retryPayment => 'Send the request again';

  @override
  String get cancelOrder => 'Cancel the order';

  @override
  String get cancelReasonUnpaid => 'Mobile Money payment not completed';

  @override
  String get placedTitle => 'Order sent!';

  @override
  String get placedScheduledTitle => 'Delivery scheduled!';

  @override
  String get pickupCodeLabel => 'Pickup code';

  @override
  String get pickupCodeDictate => 'Show this QR to the rider or read out the 4 digits. Tap to enlarge.';

  @override
  String get pickupCodeHelp =>
      'The rider scans this QR or types the 4 digits when collecting the parcel. Write the code down: it won’t be shown again.';

  @override
  String get searchingRider => 'Looking for a rider…';

  @override
  String get riderFound => 'Rider found! They’re coming for the parcel.';

  @override
  String scheduledPickup(String when) {
    return 'The rider will come $when.';
  }

  @override
  String get backHome => 'Back to home';

  @override
  String payWalletShopBody(String amount) {
    return 'Taken from your sales: $amount left to receive.';
  }

  @override
  String get trackAwaitingPayment => 'Waiting for payment';

  @override
  String get trackAwaitingPaymentBody => 'Confirm the Mobile Money payment to start looking for a rider.';

  @override
  String get trackScheduled => 'Scheduled delivery';

  @override
  String get trackSearching => 'Looking for a rider…';

  @override
  String get trackSearchingBody => 'Riders near the pickup are receiving the job.';

  @override
  String trackAssigned(String rider) {
    return '$rider is coming for the parcel';
  }

  @override
  String get trackAssignedBody => 'Give them the pickup code when they arrive.';

  @override
  String get trackSenderAbsent => 'The rider has left';

  @override
  String trackSenderAbsentBody(int minutes, String fee) {
    return 'They waited $minutes min and called you. The order is cancelled; cancellation and waiting are charged to you: $fee.';
  }

  @override
  String trackRiderWaiting(String rider) {
    return '$rider is waiting for you';
  }

  @override
  String trackRiderWaitingBody(String until, String fee, int step, String max) {
    return 'Hand over the parcel and the pickup code. Waiting is free until $until, then $fee per $step min started, $max at most.';
  }

  @override
  String trackOnTheWay(String recipient) {
    return 'On the way to $recipient';
  }

  @override
  String trackOnTheWayBody(String time) {
    return 'Parcel collected at $time.';
  }

  @override
  String get trackFailed => 'Delivery failed';

  @override
  String get trackFailedBody => 'The rider couldn’t deliver. Choose what’s next: try again or return.';

  @override
  String get trackDelivered => 'Parcel delivered!';

  @override
  String trackDeliveredBody(String recipient, String time) {
    return 'Handed to $recipient at $time';
  }

  @override
  String get trackReturned => 'Parcel returned';

  @override
  String get trackCancelled => 'Delivery cancelled';

  @override
  String get trackRefused => 'Parcel refused at pickup';

  @override
  String trackRefusedBody(String reason, String fee) {
    return '$reason. The order is cancelled; the rider’s trip ($fee) is charged to you. Disagree? Call customer service.';
  }

  @override
  String trackEta(int minutes) {
    return 'About $minutes min';
  }

  @override
  String get stepOrdered => 'Order';

  @override
  String get stepRiderFound => 'Rider';

  @override
  String get stepPickedUp => 'Collected';

  @override
  String get stepDelivered => 'Delivered';

  @override
  String get vehicleMotorbike => 'Motorbike';

  @override
  String get vehicleTricycle => 'Tricycle';

  @override
  String get vehicleCar => 'Car';

  @override
  String callRider(String name) {
    return 'Call $name';
  }

  @override
  String forRecipient(String name) {
    return 'For $name';
  }

  @override
  String get newPickupCode => 'New pickup code';

  @override
  String pickupCodeShown(String code) {
    return 'Pickup code: $code';
  }

  @override
  String get cancelConfirm => 'Tap again to confirm the cancellation.';

  @override
  String cancelConfirmFee(String amount) {
    return 'The rider is already on the way: cancelling costs $amount, for their trip. Tap again to confirm.';
  }

  @override
  String get cancelReasonSender => 'Cancelled by the sender';

  @override
  String deliveredBy(String rider) {
    return 'Delivered by $rider';
  }

  @override
  String deliveredIn(int minutes) {
    return 'in $minutes min';
  }

  @override
  String collectedAmount(String amount) {
    return '$amount collected';
  }

  @override
  String get shareRecap => 'Share';

  @override
  String recapShareText(String reference, String recipient, String time) {
    return 'Parcel delivered by Tara · $reference · $recipient · $time';
  }

  @override
  String get trackOrderError => 'Couldn’t load the tracking.';

  @override
  String get trackDelivery => 'Track the delivery';

  @override
  String get statusRetrying => 'Trying again';

  @override
  String get statusReturning => 'Coming back to you';

  @override
  String get failureReasonRecipientAbsent => 'Recipient not there';

  @override
  String get failureReasonRecipientUnreachable => 'Recipient unreachable';

  @override
  String get failureReasonRefused => 'Parcel refused by the recipient';

  @override
  String get failureReasonAddressNotFound => 'Address not found';

  @override
  String get failureReasonPaymentRefused => 'The recipient refused to pay';

  @override
  String get failureReasonOther => 'Other reason';

  @override
  String failureReported(String reason, String rider, String time) {
    return '$reason · reported by $rider at $time';
  }

  @override
  String failureDue(String time) {
    return 'Before $time';
  }

  @override
  String get failureDueBody => 'Without an answer or payment by then, the parcel goes to the Tara office.';

  @override
  String get failureRetryTitle => 'Try again';

  @override
  String failureRetryBody(String rider, String recipient) {
    return '$rider goes back to $recipient. Call first to agree on a time.';
  }

  @override
  String get failureReturnTitle => 'Back to the pickup point';

  @override
  String failureReturnBody(String rider, String place) {
    return '$rider brings the parcel back to you: $place.';
  }

  @override
  String get failureChoose => 'Choose an option';

  @override
  String get failureConfirmRetry => 'Confirm retry';

  @override
  String get failureConfirmReturn => 'Confirm return';

  @override
  String get failureConfirmRetrySemantics => 'Swipe to ask for another attempt';

  @override
  String get failureConfirmReturnSemantics => 'Swipe to have the parcel returned';

  @override
  String callRecipient(String name) {
    return 'Call $name';
  }

  @override
  String get trackRetrying => 'Trying again';

  @override
  String trackRetryingBody(String rider, String recipient) {
    return '$rider is heading back to $recipient.';
  }

  @override
  String get trackReturning => 'Parcel coming back';

  @override
  String trackReturningBody(String rider) {
    return '$rider is bringing the parcel back to you.';
  }

  @override
  String get returnCodeHint =>
      'When the rider hands the parcel back, give them the return code you got by SMS: it proves you received it.';

  @override
  String get newReturnCode => 'New return code';

  @override
  String returnCodeShown(String code) {
    return 'Return code: $code';
  }

  @override
  String trackReturnedBody(String time) {
    return 'The parcel was handed back to you at $time.';
  }

  @override
  String get stepFailed => 'Failed';

  @override
  String get stepReturned => 'Returned';

  @override
  String riderNoteQuoted(String note) {
    return '“$note”';
  }

  @override
  String get returnToPickup => 'Back to the pickup point';

  @override
  String failureBannerTitle(String reference) {
    return 'Delivery failed · $reference';
  }

  @override
  String get failureBannerBody => 'Tap to choose: try again or return.';

  @override
  String get rateTitle => 'How did the delivery go?';

  @override
  String rateBody(String rider) {
    return 'Rate $rider: the best-rated riders get more deliveries.';
  }

  @override
  String starsLabel(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count stars', one: '1 star');
    return '$_temp0';
  }

  @override
  String get starWord1 => 'Very poor';

  @override
  String get starWord2 => 'Poor';

  @override
  String get starWord3 => 'Okay';

  @override
  String get starWord4 => 'Good';

  @override
  String get starWord5 => 'Perfect!';

  @override
  String get rateCommentHint => 'A word for the Tara team (optional)';

  @override
  String get rateSend => 'Send my rating';

  @override
  String get rateThanks => 'Thanks for your rating!';

  @override
  String get rateThanksBody => 'Your feedback stays between you and Tara.';

  @override
  String failureFeesNote(String retry, String ret) {
    return 'If delivery fails: another attempt $retry, return of the parcel $ret, charged to you. A returned parcel is handed back against payment of what your Tara balance doesn’t cover.';
  }

  @override
  String refusalFeeNote(String fee) {
    return 'Parcel different from what you declare (too big, too heavy, forbidden): the rider may refuse it, and their trip ($fee) is charged to you.';
  }

  @override
  String get retryUsed => 'Only one more attempt is possible: the parcel will be brought back to you.';

  @override
  String returnFeeHint(String amount) {
    return 'Return fees: $amount, already paid. Nothing to pay the rider.';
  }

  @override
  String topUpTitle(String amount) {
    return 'Top up $amount for another attempt';
  }

  @override
  String get topUpBody =>
      'Your Tara balance doesn’t cover the fee. Pay by Mobile Money: the new attempt is confirmed as soon as the payment goes through.';

  @override
  String topUpPay(String amount) {
    return 'Pay $amount';
  }

  @override
  String topUpPending(String amount) {
    return 'Approve the $amount payment on your phone with your Mobile Money PIN.';
  }

  @override
  String get topUpFailed => 'The payment didn’t go through. Try again, or choose the return.';

  @override
  String get topUpCancel => 'Choose the return instead';

  @override
  String get termsTitle => 'Terms of use';

  @override
  String get termsUpdateTitle => 'Our terms have changed';

  @override
  String get termsSignupIntro =>
      'Before creating your account, read the terms and the privacy policy to the end. They explain prices, the fees when a delivery fails and what we do with your data.';

  @override
  String get termsUpdateIntro =>
      'Read the new version to the bottom, then accept it. Without accepting, your current deliveries continue, but you cannot order new ones.';

  @override
  String get termsSignupKicker => 'Before you start';

  @override
  String termsReadPercent(int percent) {
    return '$percent% read';
  }

  @override
  String get termsLater => 'Later';

  @override
  String get termsEnd => 'You have reached the end of the texts.';

  @override
  String get termsScrollFirst => 'Scroll to the bottom to be able to accept.';

  @override
  String get termsCheckPrefix => 'I have read and accept the ';

  @override
  String termsCheckTerms(String version) {
    return 'terms of use (version $version)';
  }

  @override
  String get termsCheckAnd => ' and the ';

  @override
  String get termsCheckPrivacy => 'privacy policy';

  @override
  String get termsCreateAccount => 'Accept and create my account';

  @override
  String get termsAcceptUpdate => 'I accept the new version';

  @override
  String termsAcceptedOn(String version, String date) {
    return 'Version $version accepted on $date';
  }

  @override
  String termsVersionLine(String version) {
    return 'Version $version';
  }

  @override
  String get termsSection => 'Terms and privacy';

  @override
  String get termsToSign => 'New version to read and accept';

  @override
  String get termsSigned => 'Terms accepted. Thank you!';

  @override
  String get termsPrivacyTitle => 'Privacy policy';

  @override
  String get walletTitle => 'Wallet';

  @override
  String get shopToReceive => 'Sales to receive';

  @override
  String shopPayoutWaitsMinimum(String min) {
    return 'Mobile Money does not send less than $min: your sales stay on your balance and go out the evening they reach that amount.';
  }

  @override
  String shopPayoutFromMinimum(String min) {
    return 'Payout possible from $min (Mobile Money minimum).';
  }

  @override
  String taraWithdrawFromMinimum(String min) {
    return 'Withdrawal to Mobile Money possible from $min. Until then, this balance pays for your deliveries.';
  }

  @override
  String deleteAccountSmallBalance(String amount, String min) {
    return 'You still have $amount with Tara, less than the smallest Mobile Money transfer ($min). Use it for your deliveries, or call customer service to get it back.';
  }

  @override
  String shopPayoutDaily(String hour, String phone) {
    return 'Paid out every day at $hour:00 to $phone.';
  }

  @override
  String shopPayoutOnDemand(String phone) {
    return 'Paid out on request to $phone.';
  }

  @override
  String shopToday(String amount, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count deliveries',
      one: '1 delivery',
      zero: 'no deliveries',
    );
    return 'Today: $amount collected · $_temp0';
  }

  @override
  String shopWithdrawalRule(String amount, String rate) {
    return 'Payouts and withdrawals free from $amount; below that, a $rate Mobile Money fee is deducted.';
  }

  @override
  String shopDebt(String amount) {
    return 'Failure fees due: $amount. They will be taken from your next sales; above 3,000 F, new orders wait until they are paid.';
  }

  @override
  String payoutOpen(String amount) {
    return 'Payout in progress: $amount';
  }

  @override
  String payoutNow(String amount) {
    return 'Receive $amount now';
  }

  @override
  String get payoutRequested => 'Payout requested: the money is on its way to your Mobile Money.';

  @override
  String get taraBalance => 'Tara balance';

  @override
  String get taraBalanceBody => 'Pays for your deliveries and any failure fees.';

  @override
  String get topUpAction => 'Top up';

  @override
  String get withdrawAction => 'Withdraw';

  @override
  String topUpWithdrawRule(String min) {
    return 'This balance pays for your deliveries. It can be withdrawn to Mobile Money from $min.';
  }

  @override
  String get topUpHowMuch => 'How much do you want to add?';

  @override
  String topUpFeeNote(String fee) {
    return '+ $fee Mobile Money fee (operator fee).';
  }

  @override
  String topUpDone(String amount) {
    return 'Balance topped up by $amount.';
  }

  @override
  String withdrawBody(String amount, String phone) {
    return 'Your whole balance ($amount) goes to your number $phone.';
  }

  @override
  String withdrawConfirm(String amount) {
    return 'Withdraw $amount';
  }

  @override
  String get withdrawDone => 'Withdrawal requested: the money is on its way to your Mobile Money.';

  @override
  String get movements => 'Activity';

  @override
  String get walletSalesFront => 'Sales to receive, in front';

  @override
  String get walletSalesShow => 'Bring sales to receive to the front';

  @override
  String get walletTaraFront => 'Tara balance, in front';

  @override
  String get walletTaraShow => 'Bring the Tara balance to the front';

  @override
  String get walletReceive => 'Receive';

  @override
  String get walletReserve => 'Reserve';

  @override
  String get walletStatement => 'Statement';

  @override
  String get walletStatements => 'Monthly statements';

  @override
  String shopTodayChip(String amount) {
    return '+$amount today';
  }

  @override
  String shopPayoutTonight(String hour) {
    return 'Paid out tonight at $hour:00';
  }

  @override
  String get shopPayoutWhenAsked => 'Paid out when you ask';

  @override
  String get taraCardLine => 'Pays for your deliveries';

  @override
  String get taraCardShopLine => 'Pays for your deliveries first';

  @override
  String taraCardWithdrawFrom(String amount) {
    return 'withdraw from $amount';
  }

  @override
  String get movementsShop => 'Shop';

  @override
  String get movementsBalance => 'Tara balance';

  @override
  String get movementsEmpty => 'No activity yet.';

  @override
  String get seeMore => 'See more';

  @override
  String get lineCodCollected => 'Sale collected';

  @override
  String get lineOrderCharged => 'Delivery paid';

  @override
  String get lineOrderReleased => 'Fees returned (cancelled)';

  @override
  String get lineFailureFee => 'Failure fee';

  @override
  String get lineCredit => 'Credit from Tara';

  @override
  String get lineTopUp => 'Top-up';

  @override
  String get lineReserve => 'Reserve for your deliveries';

  @override
  String get lineCancellationFee => 'Cancellation, rider on the way';

  @override
  String get lineWaitingFee => 'Rider waiting time';

  @override
  String get linePayout => 'Payout';

  @override
  String get lineWithdrawal => 'Withdrawal';

  @override
  String get linePayoutFailed => 'Payout failed, amount returned';

  @override
  String get lineRefund => 'Refund';

  @override
  String get payoutsTitle => 'Payouts';

  @override
  String get payoutStatusDone => 'Received';

  @override
  String get payoutStatusOpen => 'In progress';

  @override
  String get payoutStatusFailed => 'Failed, amount returned';

  @override
  String get statementsTitle => 'Monthly statements';

  @override
  String get statementsBody => 'Each month’s PDF statement: sales, fees, payouts, balances.';

  @override
  String statementCurrent(String month) {
    return '$month (in progress)';
  }

  @override
  String statementShare(String month) {
    return 'Tara statement for $month';
  }

  @override
  String walletBalanceTile(String amount) {
    return 'Tara balance: $amount';
  }

  @override
  String get askTitle => 'Ask for the address';

  @override
  String get askIntro =>
      'Send your customer a link: they place their own pin and write a landmark. You are notified as soon as it is done.';

  @override
  String get askSendWhatsapp => 'Send by WhatsApp';

  @override
  String get askSendSms => 'By SMS';

  @override
  String askSent(String name) {
    return 'Link sent to $name. You will be told as soon as they place their point.';
  }

  @override
  String get askRequested => 'Requested addresses';

  @override
  String get askNone => 'No address requested yet.';

  @override
  String askPending(String date) {
    return 'Waiting · link valid until $date';
  }

  @override
  String askReceived(String landmark) {
    return 'Point received · $landmark';
  }

  @override
  String get askExpired => 'Expired without reply';

  @override
  String get askCreateOrder => 'Create the delivery';

  @override
  String get askResend => 'Send again';

  @override
  String askArrived(String name) {
    return '$name placed their point: you can create the delivery.';
  }

  @override
  String get myAddresses => 'My addresses';

  @override
  String get myAddressesEmpty => 'Save your shop or your home: they will be offered for pickups.';

  @override
  String get addAddress => 'Add an address';

  @override
  String get newAddressTitle => 'New address';

  @override
  String removeAddress(String label) {
    return 'Remove $label';
  }

  @override
  String removeAddressConfirm(String label) {
    return 'Remove “$label” from your addresses? Past deliveries are not affected.';
  }

  @override
  String get removeYes => 'Yes, remove';

  @override
  String get mediaSection => 'To help the rider (optional)';

  @override
  String get facadePhoto => 'Photo of the entrance';

  @override
  String get facadePhotoHint => 'The rider recognises the entrance at a glance.';

  @override
  String get takePhoto => 'Take the photo';

  @override
  String get retake => 'Retake';

  @override
  String get removeMedia => 'Remove';

  @override
  String get voiceNote => 'Voice note';

  @override
  String get voiceNoteHint => '30 seconds to explain the way, in the language of your choice.';

  @override
  String get voiceNoteRecord => 'Record a voice note';

  @override
  String voiceNoteLength(String length) {
    return 'Voice note · $length';
  }

  @override
  String get removePhoto => 'Remove photo';

  @override
  String get removeNote => 'Remove note';

  @override
  String get recordNote => 'Record';

  @override
  String recordingNote(String elapsed) {
    return 'Recording… $elapsed / 0:30';
  }

  @override
  String get stopRecording => 'Stop';

  @override
  String listenNote(String length) {
    return 'Listen ($length)';
  }

  @override
  String get stopListening => 'Stop listening';

  @override
  String get redoNote => 'Redo';

  @override
  String get micDenied => 'Microphone refused: allow it for Tara in the phone settings.';

  @override
  String get facadePhotoLabel => 'Photo of the entrance taken';

  @override
  String get supportTitle => 'Help and customer service';

  @override
  String get supportIntro =>
      'A question or a problem with a delivery? Write to us: the Tara team answers here and you are notified of its reply.';

  @override
  String get supportNewRequest => 'Report a problem';

  @override
  String get supportEmpty =>
      'No requests yet. For a problem with a delivery, you can also report it from its tracking screen.';

  @override
  String get supportCallUs => 'Urgent? Call customer service';

  @override
  String get supportCategoryLostParcel => 'Parcel lost or not received';

  @override
  String get supportCategoryDamagedParcel => 'Damaged parcel';

  @override
  String get supportCategoryLateDelivery => 'Late delivery';

  @override
  String get supportCategoryPayment => 'Payment';

  @override
  String get supportCategoryRiderBehavior => 'Rider behaviour';

  @override
  String get supportCategoryAppBug => 'Problem in the app';

  @override
  String get supportCategoryOther => 'Other';

  @override
  String get supportStatusOpen => 'Sent';

  @override
  String get supportStatusInProgress => 'In progress';

  @override
  String get supportStatusResolved => 'Resolved';

  @override
  String get supportStatusClosed => 'Closed';

  @override
  String get supportNewTitle => 'New request';

  @override
  String get supportReasonLabel => 'Reason';

  @override
  String get supportSubjectLabel => 'In a few words';

  @override
  String get supportSubjectHint => 'E.g. parcel not received by my customer';

  @override
  String get supportMessageLabel => 'Tell us more';

  @override
  String get supportMessageHint => 'What happened and what you expect from Tara.';

  @override
  String supportOrderLine(String reference) {
    return 'Order $reference';
  }

  @override
  String get supportSend => 'Send the request';

  @override
  String get supportReplyHint => 'Your reply…';

  @override
  String get supportReplySend => 'Send';

  @override
  String get supportClosedNote => 'This request is closed. Open a new request if needed.';

  @override
  String get supportFromTara => 'Tara customer service';

  @override
  String get supportNewAnswer => 'Reply';

  @override
  String get supportWaitingNote => 'The Tara team answers here; you will be notified.';

  @override
  String get supportMenuRow => 'Write to customer service';

  @override
  String get supportMenuRowSubtitle => 'Your requests and Tara’s replies';

  @override
  String get reportProblem => 'Report a problem';

  @override
  String get accountDataSection => 'My account and data';

  @override
  String get exportDataRow => 'Download my data';

  @override
  String get exportDataRowSubtitle => 'A copy of everything Tara keeps about you';

  @override
  String get exportDataShare => 'My Tara data';

  @override
  String get deleteAccountRow => 'Delete my account';

  @override
  String get deleteAccountRowSubtitle => 'Permanent, confirmed with your secret PIN';

  @override
  String get deleteAccountTitle => 'Delete my account';

  @override
  String get deleteAccountBody =>
      'Your name, number, addresses, photos and voice notes are erased, and the app signs out. Your past deliveries remain, without your name, for the accounts.';

  @override
  String get deleteAccountFinal =>
      'This is permanent: with the same number, you will start again from an empty account.';

  @override
  String deleteAccountBalance(String amount) {
    return 'You still have $amount with Tara: withdraw it to your Mobile Money first.';
  }

  @override
  String deleteAccountDebt(String amount) {
    return 'Your shop owes Tara $amount: it must be settled before deleting the account.';
  }

  @override
  String get deleteAccountPayout => 'A withdrawal to your Mobile Money is in progress: wait for it to arrive.';

  @override
  String get openWallet => 'Open my wallet';

  @override
  String get deleteAccountConfirm => 'Delete permanently';

  @override
  String get topUpOther => 'Other amount (F)';

  @override
  String get topUpOtherHint => 'E.g. 15000';

  @override
  String topUpRange(String min, String max) {
    return 'Amount between $min and $max.';
  }

  @override
  String get failureReasonDamaged =>
      'The recipient refused the parcel: it was damaged. A claim is open; the Tara team will contact you.';

  @override
  String get pinCreateTitle => 'Choose your secret PIN';

  @override
  String get pinCreateBody =>
      '4 digits, like for Orange Money or MoMo. It protects your balance and withdrawals. Never share it, not even with Tara.';

  @override
  String get pinConfirmTitle => 'Confirm your secret PIN';

  @override
  String get pinMismatch => 'The two PINs are different. Start again.';

  @override
  String get pinEnterTitle => 'Secret PIN';

  @override
  String get pinCurrentTitle => 'Your current secret PIN';

  @override
  String get pinNewTitle => 'New secret PIN';

  @override
  String get pinForgot => 'Forgot your PIN?';

  @override
  String get pinUseBiometrics => 'Also use my fingerprint';

  @override
  String get pinBiometricButton => 'Use my fingerprint';

  @override
  String get pinBiometricTitle => 'Confirm with your fingerprint';

  @override
  String get pinDelete => 'Delete';

  @override
  String pinDigitsEntered(int count) {
    return '$count digit(s) out of 4';
  }

  @override
  String get pinLockedTitle => 'Secret PIN blocked';

  @override
  String get pinLockedBody =>
      'After 5 errors, your secret PIN is blocked. Get a code on your number to choose a new one.';

  @override
  String get pinResetBody => 'Get a code on your number to choose a new secret PIN.';

  @override
  String get pinSendCode => 'Get a code';

  @override
  String get pinCodeSentSms => 'Enter the code sent by SMS.';

  @override
  String get pinCodeSentWhatsApp => 'Enter the code sent on WhatsApp.';

  @override
  String get codeBySms => 'Get it by SMS';

  @override
  String codeSentWhatsAppTo(String phone) {
    return 'Code sent on WhatsApp to $phone';
  }

  @override
  String get pinSaved => 'Secret PIN saved.';

  @override
  String get balanceShow => 'Show balance';

  @override
  String get balanceHide => 'Hide balance';

  @override
  String get pinReasonBalance => 'To see your balance';

  @override
  String pinReasonWithdraw(String amount) {
    return 'To withdraw $amount';
  }

  @override
  String get pinRowTitle => 'Secret PIN';

  @override
  String get pinRowSet => 'Change my secret PIN';

  @override
  String get pinRowNotSet => 'Choose my secret PIN';

  @override
  String get biometricRowTitle => 'Fingerprint';

  @override
  String get biometricRowBody => 'Confirm with your fingerprint instead of the PIN';

  @override
  String get pinReasonDelete => 'To delete your account';

  @override
  String get deleteAccountConfirmPin => 'Delete with my secret PIN';

  @override
  String get securitySection => 'Security';

  @override
  String trackPayNow(String amount) {
    return 'Pay $amount by Mobile Money';
  }

  @override
  String get trackPayPending => 'Approve the payment request on your phone…';

  @override
  String get trackPayFailed => 'Payment did not go through. Try again, or cancel the delivery.';

  @override
  String trackPayVia(String operator) {
    return 'The payment request goes to this $operator number.';
  }

  @override
  String cardFailureFees(String retry, String ret) {
    return 'If delivery fails: new attempt $retry, return $ret';
  }

  @override
  String get batchFailureFeesNote =>
      'If a delivery fails, the fees shown on each parcel are charged to you. A returned parcel is handed back against payment of what your Tara balance does not cover.';

  @override
  String get batchRefusalFeeNote =>
      'A parcel that differs from what you declare (too big, too heavy, prohibited) may be refused by the rider, and their trip (the price of a new attempt) is charged to you.';

  @override
  String get pickupCodeHelpBatch =>
      'The same code for every rider collecting a parcel: they scan this QR or type the 4 digits. Write it down: it won’t be shown again.';

  @override
  String get writeNumbersTitle => 'Write its number on each parcel';

  @override
  String get writeNumbersBody =>
      'With a marker, clearly visible. Each rider comes for a specific number: you\'ll know which one to hand over.';

  @override
  String parcelNumberSemantics(int n) {
    return 'Parcel number $n';
  }

  @override
  String get riderFoundShort => 'Rider found';

  @override
  String get riderSearchingShort => 'Searching';

  @override
  String ridersFound(int found, int total) {
    return 'Riders found: $found of $total';
  }

  @override
  String get allRidersFound => 'All riders found: they\'re coming for the parcels.';

  @override
  String parcelNumberShort(int n) {
    return 'no. $n';
  }

  @override
  String trackAssignedParcel(String rider, int n) {
    return '$rider is coming for parcel no. $n';
  }

  @override
  String trackAssignedParcelBody(int n) {
    return 'Hand over parcel no. $n and the pickup code when they arrive.';
  }

  @override
  String trackAssignedTour(String rider, String numbers) {
    return '$rider is coming for parcels no. $numbers';
  }

  @override
  String trackAssignedTourBody(int count) {
    return 'All leave in a single round. Hand over these $count parcels and the pickup code when they arrive.';
  }

  @override
  String listAnd(String head, String last) {
    return '$head and $last';
  }

  @override
  String get bulkEntry => 'Send many parcels';

  @override
  String get bulkEntryBody => 'Up to 100 customers at once: paste your list or tick your contacts.';

  @override
  String bulkResume(num count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count customers', one: '1 customer');
    return 'Resume my list · $_temp0';
  }

  @override
  String get bulkTitle => 'Shipping list';

  @override
  String bulkCount(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count customers',
      one: '1 customer',
      zero: 'No customers',
    );
    return '$_temp0';
  }

  @override
  String get bulkPickupMissing => 'Choose where the parcels leave from';

  @override
  String get bulkWhenNow => 'As soon as possible';

  @override
  String get bulkDefaultSize => 'Parcel size';

  @override
  String get bulkAddPaste => 'Paste';

  @override
  String get bulkAddContacts => 'Contacts';

  @override
  String get bulkAddManual => 'Type';

  @override
  String get bulkEmptyTitle => 'Add today’s customers';

  @override
  String get bulkEmptyBody =>
      'Paste your WhatsApp list, tick your customers or contacts, or type them one by one. The list stays on your phone until you send it.';

  @override
  String get bulkLineWaiting => 'Tara will text them a link to drop their pin';

  @override
  String get bulkLineIncomplete => 'To complete';

  @override
  String bulkPhoneIncomplete(Object digits) {
    return 'incomplete number ($digits)';
  }

  @override
  String get bulkPhoneMissing => 'missing number';

  @override
  String get bulkNameMissing => 'missing name';

  @override
  String get bulkFull => '100 customers at most per shipment: send this list, then start another one.';

  @override
  String bulkReview(num count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count parcels', one: '1 parcel');
    return 'Review and send · $_temp0';
  }

  @override
  String bulkAdded(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count customers added',
      one: '1 customer added',
      zero: 'No customer added',
    );
    return '$_temp0';
  }

  @override
  String bulkClearConfirm(int count) {
    return 'Remove the $count customers from the list?';
  }

  @override
  String get bulkClearAction => 'Clear';

  @override
  String bulkAddCount(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count customers',
      one: '1 customer',
      zero: '',
    );
    return 'Add $_temp0';
  }

  @override
  String get pasteTitle => 'Paste a list';

  @override
  String get pasteBody =>
      'One line per customer, with their number. The neighbourhood and the amount to collect are optional.';

  @override
  String get pasteLabel => 'Your list';

  @override
  String get pasteHint => 'Marie 690 11 22 33 Bonapriso 12500';

  @override
  String get pasteFromClipboard => 'Paste what I copied';

  @override
  String get pasteUnderstood => 'What Tara understood';

  @override
  String pasteScore(int ok, int total) {
    return '$ok of $total';
  }

  @override
  String get pastePrivacy => 'Read on your phone: nothing leaves before “Add”.';

  @override
  String get pasteKnownAddress => 'known address';

  @override
  String get contactsTitle => 'Choose customers';

  @override
  String get contactsSearch => 'Name or number';

  @override
  String get contactsKnown => 'Your customers · address already known';

  @override
  String contactsOrders(num count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count orders', one: '1 order');
    return '$_temp0';
  }

  @override
  String get contactsPhone => 'Phone contacts';

  @override
  String get contactsAllow => 'Show my contacts';

  @override
  String get contactsAllowBody =>
      'Tara reads your contacts on this phone so you can tick your customers. Nothing is sent until you add them.';

  @override
  String get contactsDenied => 'Access to contacts was refused. You can allow it in the phone settings.';

  @override
  String get contactsOpenSettings => 'Open settings';

  @override
  String get contactsEmpty => 'No contact with a Cameroonian mobile number.';

  @override
  String get contactsNote =>
      'Only the customers you tick leave your phone. For those without an address, Tara texts them the link to drop their pin.';

  @override
  String get lineNew => 'New customer';

  @override
  String lineTitle(int number) {
    return 'Customer no. $number';
  }

  @override
  String lineHintNoted(Object hint) {
    return 'Noted in your list: $hint';
  }

  @override
  String get lineAskLink => 'The customer drops their pin';

  @override
  String get lineAskLinkBody =>
      'Tara texts them a link when you send; their parcel leaves as soon as they drop their pin.';

  @override
  String get lineLastAddress => 'Their last address';

  @override
  String get linePlaceOnMap => 'Place on the map';

  @override
  String get lineSize => 'Parcel size';

  @override
  String lineSizeDefault(Object size) {
    return 'Same as the list ($size)';
  }

  @override
  String get lineDescription => 'What’s inside (optional)';

  @override
  String get lineDescriptionHint => '2 pairs of shoes';

  @override
  String get lineSave => 'Save';

  @override
  String get lineRemove => 'Remove from the list';

  @override
  String get bulkSendTitle => 'Review and send';

  @override
  String bulkReadyLine(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count parcels ready: they leave right away.',
      one: '1 parcel ready: it leaves right away.',
    );
    return '$_temp0';
  }

  @override
  String bulkWaitingLine(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count customers have not dropped their pin yet: their parcels will leave as soon as they do.',
      one: '1 customer has not dropped their pin yet: their parcel will leave as soon as they do.',
    );
    return '$_temp0';
  }

  @override
  String bulkIncompleteLine(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count customers to complete: they stay in the list and do not leave.',
      one: '1 customer to complete: they stay in the list and do not leave.',
    );
    return '$_temp0';
  }

  @override
  String get bulkFix => 'Fix';

  @override
  String bulkCourses(num count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count parcels', one: '1 parcel');
    return 'Deliveries · $_temp0';
  }

  @override
  String get bulkCollect => 'To collect for you';

  @override
  String get bulkPayNow => 'To pay now';

  @override
  String get bulkWaitingPaidLater =>
      'A parcel waiting for its pin is paid when it leaves: from your Tara balance and your sales; if they are not enough, we ask you to pay.';

  @override
  String bulkQuoteError(int number, String name, String error) {
    return 'Customer no. $number ($name): $error';
  }

  @override
  String bulkSend(num count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count parcels', one: '1 parcel');
    return 'Slide to send $_temp0';
  }

  @override
  String get bulkSendSemantics => 'Slide to send the list';

  @override
  String get bulkNothingToSend => 'Add at least one complete customer.';

  @override
  String get bulkSentTitle => 'Shipment sent!';

  @override
  String bulkSentSubtitle(num count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count parcels', one: '1 parcel');
    return '$_temp0';
  }

  @override
  String get bulkSentWaiting => 'Waiting for pin';

  @override
  String bulkSentWaitingNote(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other:
          'The $count customers without an address got a text. Each parcel will leave as soon as its customer drops their pin: we will let you know.',
      one: 'The customer without an address got a text. Their parcel will leave as soon as they drop their pin: we will let you know.',
    );
    return '$_temp0';
  }

  @override
  String bulkSentIncomplete(num count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count customers to complete stay in your list.',
      one: '1 customer to complete stays in your list.',
    );
    return '$_temp0';
  }

  @override
  String get pendingTitle => 'Waiting for an address';

  @override
  String get pendingWaiting => 'Link sent · the parcel leaves once they drop their pin';

  @override
  String get pendingExpired => 'Link expired without an answer';

  @override
  String get pendingBlocked => 'Pin received, parcel not sent yet';

  @override
  String get pendingBlockedBalance => 'Pin received, but your sales are not enough to pay for the delivery.';

  @override
  String get pendingResend => 'Send the link again';

  @override
  String pendingShareText(String name, String url) {
    return 'Hello $name, to receive your parcel, show us where to deliver it: $url';
  }

  @override
  String get pendingRemove => 'Remove from the shipment';

  @override
  String pendingRemoveConfirm(int number, String name) {
    return 'Remove parcel no. $number ($name)? You will not be charged.';
  }

  @override
  String get pendingPayMomo => 'Pay with Mobile Money';

  @override
  String get pendingRetry => 'Try again with my sales';

  @override
  String pendingResent(Object name) {
    return 'New link sent to $name.';
  }

  @override
  String pendingParcel(int number, String name) {
    return 'Parcel no. $number · $name';
  }

  @override
  String get taraBalanceShopBody =>
      'Pays your deliveries and fees before your sales. Never paid out on its own: withdraw it whenever you like.';

  @override
  String get shopPaysDeliveries => 'Your deliveries are paid first from your Tara balance, then from your sales.';

  @override
  String get payWalletTaraAndSales => 'Tara balance and sales';

  @override
  String payWalletTaraBody(Object amount) {
    return 'Taken from your Tara balance: $amount will be left.';
  }

  @override
  String payWalletBothBody(Object amount) {
    return 'Taken from your Tara balance, then your sales: $amount will be left to receive.';
  }

  @override
  String reserveLine(Object amount) {
    return 'Reserve kept each evening: $amount';
  }

  @override
  String get reserveNone => 'No reserve: all your sales are paid out to you.';

  @override
  String get reserveChange => 'Change';

  @override
  String get reserveTitle => 'Reserve for your deliveries';

  @override
  String reserveBody(Object hour) {
    return 'At the $hour:00 payout, Tara keeps this amount of your sales on your Tara balance: tomorrow\'s deliveries are already paid. The rest is paid out to you as usual.';
  }

  @override
  String get reserveZero => 'None';

  @override
  String get reserveSave => 'Save';

  @override
  String get reserveSaved => 'Reserve saved.';

  @override
  String chatWithRider(String name) {
    return 'Message $name';
  }

  @override
  String get chatHint => 'Your message…';

  @override
  String get chatSend => 'Send';

  @override
  String get chatEmpty => 'No message yet. Write to the rider, they get a notification.';

  @override
  String get chatClosed => 'The job is over: the conversation is closed.';

  @override
  String get chatRead => 'Read';

  @override
  String chatSubtitle(String reference) {
    return 'Rider · $reference';
  }

  @override
  String get chatQuick1 => 'The parcel is ready';

  @override
  String get chatQuick2 => 'I\'m coming down';

  @override
  String get chatQuick3 => 'Call me when you arrive';

  @override
  String get chatQuick4 => 'Where are you?';

  @override
  String get chatNewMessage => 'New message from the rider';

  @override
  String landmarkNear(String name) {
    return 'Near $name';
  }

  @override
  String landmarkUseNear(String name) {
    return 'Near $name?';
  }

  @override
  String get introBack => 'Previous screen';

  @override
  String get introSkip => 'Skip';

  @override
  String get introNext => 'Next';

  @override
  String get introStart => 'Get started';

  @override
  String get introSendKicker => 'On-demand delivery · Douala';

  @override
  String get introSendTitle => 'Send a parcel in one minute';

  @override
  String get introSendBody => 'A rider picks it up at your place and delivers it anywhere in Douala.';

  @override
  String get introSendChip => '1 minute to order';

  @override
  String get introSendFrom => 'Boutique Awa';

  @override
  String get introSendFromAddress => 'Bd de la Liberté, Akwa';

  @override
  String get introSendTo => 'Marie · Collège des Nations';

  @override
  String get introSendDelivered => 'delivered in 38 min';

  @override
  String get introTrackKicker => 'Live tracking';

  @override
  String get introTrackTitle => 'Follow your parcel to the door';

  @override
  String get introTrackBody => 'You see the rider move. Your customer gets a link to follow it too.';

  @override
  String get introTrackRider => 'Jean M. is coming';

  @override
  String get introTrackPlate => 'Motorbike · LT 482 KA';

  @override
  String get introTrackEta => '4 min';

  @override
  String get introCollectKicker => 'Payment on delivery';

  @override
  String get introCollectTitle => 'The rider collects for you';

  @override
  String get introCollectBody =>
      'In cash or by Mobile Money. Your sales add up in your account and are paid out to your Mobile Money.';

  @override
  String get introCollectDoor => 'At the door · TR-48211';

  @override
  String get introCollectRecipient => 'Marie Ngo · Collège des Nations';

  @override
  String get introCollectAmount => '15,000 F';

  @override
  String get introCollectCash => 'Cash';

  @override
  String get introCollectMomo => 'Mobile Money';

  @override
  String get introCollectFooter => '+15,000 F · just now';

  @override
  String get introSalesLabel => 'Sales to receive';

  @override
  String get introAccountsKicker => 'Your money';

  @override
  String get introAccountsTitle => 'Two accounts, at a glance';

  @override
  String get introAccountsBody =>
      'Your sales to receive and your Tara balance, which pays for your deliveries. Everything stays hidden until you show it.';

  @override
  String get introAccountsShopTag => 'Shop';

  @override
  String get introAccountsSalesFooter => 'Paid out tonight at 6 pm';

  @override
  String get introAccountsTaraLabel => 'Tara balance';

  @override
  String get introAccountsTaraFooter => 'Pays your deliveries first';

  @override
  String get introAccountsSwipe => 'Swipe to switch account';

  @override
  String trackHeaderDelivered(String reference) {
    return '$reference · delivered';
  }

  @override
  String trackHeaderDeciding(String reference) {
    return '$reference · to decide';
  }

  @override
  String trackHeaderReturning(String reference) {
    return '$reference · return';
  }

  @override
  String deliveredCollectedForYou(String amount) {
    return '$amount collected for you';
  }

  @override
  String deliveredProofCode(String time) {
    return 'Handover photo · recipient’s code checked at $time.';
  }

  @override
  String deliveredProofPhoto(String time) {
    return 'Handover photo taken at $time.';
  }

  @override
  String deliveredCodeOnly(String time) {
    return 'Recipient’s code checked at $time.';
  }

  @override
  String deliveredBySupport(String time) {
    return 'Handover approved by customer service at $time.';
  }

  @override
  String get receipt => 'Receipt';

  @override
  String get proofPhotoLabel => 'Photo taken by the rider';

  @override
  String failureCountdown(int minutes) {
    return 'Choose what happens next. Without an answer or payment within $minutes min, the parcel goes to the Tara office.';
  }

  @override
  String failureMinutesLeft(int minutes) {
    return '$minutes minutes to choose';
  }

  @override
  String failurePlacePhoto(String time) {
    return 'Photo of the place at $time';
  }

  @override
  String failureReportedAt(String time) {
    return 'Reported at $time';
  }

  @override
  String failureCalls(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count unanswered calls',
      one: '1 unanswered call',
    );
    return '$_temp0';
  }

  @override
  String get failureOnceNote =>
      'Only one new attempt is possible: after that, it is the return. The fees were set when you ordered.';

  @override
  String get failureGoRetry => 'Restart the delivery';

  @override
  String get failureGoReturn => 'Bring the parcel back';

  @override
  String get returnCodeTitle => 'Return code';

  @override
  String get returnCodeGive => 'When the rider hands the parcel back, give them this code: it proves you got it back.';

  @override
  String get profileStatDelivered => 'deliveries';

  @override
  String get profileStatSuccess => 'successful';

  @override
  String get profileStatSince => 'on Tara since';

  @override
  String profileStatsLabel(int count, String rate, String since) {
    return '$count deliveries, $rate successful, on Tara since $since';
  }

  @override
  String get profileReplayIntro => 'See the introduction again';

  @override
  String get statusToOffice => 'To the Tara office';

  @override
  String get statusAtOffice => 'At the Tara office';

  @override
  String get statusUnclaimed => 'Not collected';

  @override
  String returnQuoteLine(String fee, String fromBalance, String toPay) {
    return 'Return fees $fee. Your balance pays $fromBalance. Left to pay now: $toPay.';
  }

  @override
  String returnQuoteCovered(String fee) {
    return 'Return fees $fee, paid from your Tara balance. Nothing to pay the rider.';
  }

  @override
  String returnPayTitle(String amount) {
    return 'Pay $amount for the return';
  }

  @override
  String get returnPayBody =>
      'Your balance does not cover the whole return. Pay by Mobile Money: the rider brings the parcel back as soon as the payment is confirmed. Without payment before the countdown ends, the parcel goes to the Tara office.';

  @override
  String get trackToOffice => 'Parcel on its way to the Tara office';

  @override
  String trackToOfficeBody(String rider, String amount) {
    return 'Return not paid in time: $rider drops the parcel at the Tara office. You will pay $amount to collect it.';
  }

  @override
  String get trackAtOffice => 'Parcel kept at the Tara office';

  @override
  String trackAtOfficeBody(String amount) {
    return 'Pay $amount (in the app or at the office) to collect it.';
  }

  @override
  String officeDaysLeft(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: 'You have $days days left.',
      one: 'You have 1 day left.',
      zero: 'The holding period is over.',
    );
    return '$_temp0';
  }

  @override
  String get trackAtOfficePaid => 'Fees paid. At the office, give your pickup code to collect the parcel.';

  @override
  String get trackUnclaimed => 'Parcel not collected';

  @override
  String get trackUnclaimedBody =>
      'The holding period is over: Tara disposes of the parcel under the terms. Nothing is owed anymore.';

  @override
  String get officeTitle => 'Tara office';

  @override
  String officeKeptUntil(String date) {
    return 'Kept free of charge until $date.';
  }

  @override
  String officePayTitle(String amount) {
    return 'Pay $amount to collect the parcel';
  }

  @override
  String get officePayBody =>
      'Your balance does not cover the fees. Pay by Mobile Money: your pickup code arrives by SMS as soon as the payment is confirmed.';

  @override
  String officePayNow(String amount) {
    return 'Pay $amount';
  }

  @override
  String get officeCodeTitle => 'Pickup code';

  @override
  String get officeCodeGive => 'At the Tara office, give this code to collect your parcel.';

  @override
  String get officeCodeSent => 'Your pickup code was sent to you by SMS.';

  @override
  String get newOfficeCode => 'Show a new pickup code';

  @override
  String get stepAtOffice => 'At the Tara office';

  @override
  String get stepUnclaimed => 'Not collected';

  @override
  String trackHeaderOffice(String reference) {
    return '$reference · Tara office';
  }

  @override
  String get pasteSubtitle => 'From WhatsApp or your notes';

  @override
  String get contactsSubtitle => 'Tick the ones to deliver today';

  @override
  String get contactsSearchLabel => 'Search';

  @override
  String get bulkUpTo => 'up to 100';

  @override
  String get bulkPickupShort => 'From';

  @override
  String get bulkWhenShort => 'When';

  @override
  String get bulkSizeShort => 'Size';

  @override
  String bulkSendSubtitle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count customers in the list',
      one: '1 customer in the list',
    );
    return '$_temp0';
  }

  @override
  String get payWith => 'Pay with';

  @override
  String get payWithChoose => 'How to pay?';

  @override
  String pendingEntry(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count parcels are waiting for the customer’s address',
      one: '1 parcel is waiting for the customer’s address',
    );
    return '$_temp0';
  }

  @override
  String get pendingScreenTitle => 'Waiting for address';

  @override
  String pendingScreenSubtitle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count parcels are waiting for the customer’s pin',
      one: '1 parcel is waiting for the customer’s pin',
    );
    return '$_temp0';
  }

  @override
  String get pendingIntro =>
      'Each customer got a text with a link. Their parcel leaves on its own as soon as they drop their pin; you are told.';

  @override
  String pendingGaugeNote(int days) {
    String _temp0 = intl.Intl.pluralLogic(days, locale: localeName, other: '$days days', one: '1 day');
    return 'The liquid shows the time left before the link expires ($_temp0).';
  }

  @override
  String pendingLeftDays(int count) {
    return '$count d';
  }

  @override
  String pendingLeftHours(int count) {
    return '$count h';
  }

  @override
  String pendingValidDays(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count more days', one: '1 more day');
    return 'Link valid for $_temp0';
  }

  @override
  String pendingValidHours(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count more hours', one: '1 more hour');
    return 'Link valid for $_temp0';
  }

  @override
  String get pendingRelaunch => 'Remind on WhatsApp';

  @override
  String get pendingCancel => 'Cancel this parcel';

  @override
  String get pendingPay => 'Pay';

  @override
  String pendingNameNumber(String name, int number) {
    return '$name · no. $number';
  }

  @override
  String get pasteLinkSent => 'no address: link to customer';

  @override
  String get supportSubtitle => 'The Tara team answers you here';

  @override
  String get askSubtitle => 'To the recipient, by a link';

  @override
  String get askClientName => 'Customer name';

  @override
  String get accountDataTitle => 'My account and my data';

  @override
  String get accountDataSubtitle => 'Download or delete';

  @override
  String get callSupport => 'Call customer service';

  @override
  String get walletThisWeek => 'This week';

  @override
  String walletWeekCollected(String amount) {
    return '$amount collected';
  }

  @override
  String get paymentInsufficientFunds =>
      'Insufficient Mobile Money balance. Top up your Orange Money or MTN MoMo account, then try again (or top up at the Tara office).';

  @override
  String get paymentOperatorRefused =>
      'Payment refused by the operator: insufficient balance, wrong PIN or request declined. Check your Orange Money or MTN MoMo balance and PIN, then try again (or top up at the Tara office).';

  @override
  String get vehicleVan => 'Van';

  @override
  String get vehicleChoiceTitle => 'Vehicle';

  @override
  String get vehicleChoiceMotorbike => 'Fastest and cheapest.';

  @override
  String get vehicleChoiceCar => 'For a fragile parcel or several parcels: sheltered and well secured.';

  @override
  String get vehicleChoiceTricycle => 'The cheapest for a bulky item.';

  @override
  String get vehicleChoiceVan => 'Panel van or light van: furniture, appliances, large loads.';

  @override
  String get priceBaseCar => 'Delivery by car';

  @override
  String get priceBaseVan => 'Delivery by van';

  @override
  String callSheetTitle(String name) {
    return 'Call $name';
  }

  @override
  String get callFree => 'Free call (internet)';

  @override
  String get callFreeHint => 'Recommended · no airtime';

  @override
  String get callNormal => 'Normal call';

  @override
  String get callNormalHint => 'Uses your airtime · if internet fails';

  @override
  String get callPrivacy => 'Their number stays hidden. Voice is never recorded.';

  @override
  String get callBadge => 'Free Tara call';

  @override
  String get callCalling => 'Calling…';

  @override
  String get callIncoming => 'is calling you…';

  @override
  String get callConnecting => 'Connecting…';

  @override
  String get callNoAnswer => 'No answer';

  @override
  String get callNoAnswerHint => 'Their connection may be down.\nTry a normal call (uses your airtime).';

  @override
  String callNormally(String name) {
    return 'Normal call · $name';
  }

  @override
  String get callRetry => 'Try again for free';

  @override
  String get callClose => 'Close';

  @override
  String get callMute => 'Mute';

  @override
  String get callSpeaker => 'Speaker';

  @override
  String get callHangUp => 'Hang up';

  @override
  String get callDecline => 'Decline';

  @override
  String get callAnswer => 'Answer';

  @override
  String get callSoundCuts => 'Sound cutting out?';

  @override
  String get callSwitchToNormal => 'Make a normal call';

  @override
  String callRiderRole(String reference) {
    return 'Your rider · $reference';
  }
}
