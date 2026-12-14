import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:share_plus/share_plus.dart';
import 'package:tara_call/tara_call.dart';
import 'package:tara_core/api/api_client.dart';
import 'package:tara_core/api/auth_api.dart';
import 'package:tara_core/api/legal_api.dart';
import 'package:tara_core/api/order_chat_api.dart';
import 'package:tara_core/api/pin_api.dart';
import 'package:tara_core/api/support_api.dart';
import 'package:tara_core/push/push_service.dart';
import 'package:tara_core/realtime/realtime_client.dart';
import 'package:tara_core/security/biometrics.dart';
import 'package:tara_core/security/device_integrity.dart';
import 'package:tara_core/session/session_store.dart';
import 'package:tara_map/landmarks.dart';
import 'package:tara_sms/tara_sms.dart';
import 'package:tara_ui/app_settings.dart';
import 'package:tara_ui/components/pin_flow.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api/client_api.dart';
import '../core/api/client_models.dart';
import '../core/env.dart';

/// Stockage chiffré du téléphone (remplacé par un stockage en mémoire dans les tests).
final keyValueStoreProvider = Provider<KeyValueStore>((ref) => const SecureKeyValueStore());

/// Adresse de l'API (remplaçable dans les tests).
final apiUrlProvider = Provider<String>((ref) => Env.apiUrl);

/// Réglages d'affichage (thème, langue, effets), chargés au démarrage (main).
final appSettingsProvider = Provider<AppSettings>((ref) => AppSettings());

/// Langue des messages du serveur : celle choisie dans l'app, sinon celle du téléphone
/// (anglais ou, à défaut, français). Recalculée quand l'expéditeur la change.
final languageCodeProvider = Provider<String>((ref) {
  final settings = ref.watch(appSettingsProvider);
  void changed() => ref.invalidateSelf();
  settings.addListener(changed);
  ref.onDispose(() => settings.removeListener(changed));
  return settings.languageCode(PlatformDispatcher.instance.locale);
});

/// Ouverture d'un lien, d'un appel, de WhatsApp ou des SMS dans l'app du téléphone
/// (remplacée dans les tests).
final launcherProvider = Provider<Future<bool> Function(Uri uri)>(
  (ref) =>
      (uri) => launchUrl(uri, mode: LaunchMode.externalApplication),
);

/// Partage d'un texte et d'une image (récapitulatif de livraison) par la feuille de partage
/// du téléphone : WhatsApp, SMS… (remplacé dans les tests).
final shareProvider = Provider<Future<void> Function(String text, Uint8List? png)>(
  (ref) => (text, png) async {
    await SharePlus.instance.share(
      ShareParams(
        text: text,
        files: png == null ? null : [XFile.fromData(png, name: 'tara-livraison.png', mimeType: 'image/png')],
      ),
    );
  },
);

/// Partage d'un fichier (relevé PDF) par la feuille de partage du téléphone : WhatsApp,
/// e-mail, enregistrement… (remplacé dans les tests).
final shareFileProvider = Provider<Future<void> Function(Uint8List bytes, String name, String mimeType, String text)>(
  (ref) => (bytes, name, mimeType, text) async {
    await SharePlus.instance.share(
      ShareParams(
        text: text,
        files: [XFile.fromData(bytes, name: name, mimeType: mimeType)],
        fileNameOverrides: [name],
      ),
    );
  },
);

/// Version de l'app (remplacée dans les tests).
final appVersionProvider = FutureProvider<String>((ref) async {
  final info = await PackageInfo.fromPlatform();
  return '${info.version} (${info.buildNumber})';
});

final sessionStoreProvider = Provider<SessionStore>((ref) => SessionStore(ref.watch(keyValueStoreProvider)));

final apiClientProvider = Provider<ApiClient>(
  (ref) => ApiClient(
    baseUrl: ref.watch(apiUrlProvider),
    store: ref.watch(sessionStoreProvider),
    locale: () => ref.read(languageCodeProvider),
    onSessionExpired: () => ref.read(authControllerProvider.notifier).sessionExpired(),
  ),
);

final authApiProvider = Provider<AuthApi>(
  (ref) => AuthApi(
    ref.watch(apiClientProvider),
    ref.watch(sessionStoreProvider),
    platform: defaultTargetPlatform == TargetPlatform.iOS ? 'IOS' : 'ANDROID',
  ),
);

final clientApiProvider = Provider<ClientApi>((ref) => ClientApi(ref.watch(apiClientProvider)));

/// Service client : demandes de l'utilisateur et réponses de l'équipe Tara (H6).
/// Repères de Douala (carrefours, lieux connus) : chargés une fois par ouverture de l'app ;
/// sans réseau, la carte s'en passe.
final landmarksProvider = FutureProvider<List<Landmark>>((ref) async {
  try {
    return await ref.watch(clientApiProvider).landmarks();
  } catch (_) {
    return const [];
  }
});

/// Messages avec le livreur d'une commande.
final orderChatApiProvider = Provider<OrderChatApi>((ref) => OrderChatApi(ref.watch(apiClientProvider)));

final supportBackendProvider = Provider<SupportBackend>((ref) => SupportApi(ref.watch(apiClientProvider)));

/// Code secret (comme Orange Money et MTN MoMo) et empreinte digitale.
final pinApiProvider = Provider<PinApi>((ref) => PinApi(ref.watch(apiClientProvider), ref.watch(sessionStoreProvider)));
final biometricsProvider = Provider<Biometrics>((ref) => DeviceBiometrics());

/// Lecture du code reçu par SMS (Android).
final smsCodeReaderProvider = Provider<SmsCodeReader>((ref) => const SmsCodeReader());

/// Solde masqué par défaut, affiché après le code secret ; masqué à la déconnexion.
final balanceVisibilityProvider = Provider<BalanceVisibility>((ref) {
  ref.watch(authControllerProvider.select((auth) => auth.value));
  final visibility = BalanceVisibility();
  ref.onDispose(visibility.dispose);
  return visibility;
});

final legalApiProvider = Provider<LegalApi>(
  (ref) => LegalApi(ref.watch(apiClientProvider), ref.watch(sessionStoreProvider), app: 'client'),
);

/// Conditions à signer (nouvelle version) et versions acceptées ; relu après chaque signature
/// et à chaque changement de session.
final termsStatusProvider = FutureProvider<TermsStatus>((ref) {
  ref.watch(authControllerProvider.select((auth) => auth.value));
  return ref.read(legalApiProvider).status();
});

/// Temps réel (Socket.IO) : statut des commandes, reversements, adresse placée par un
/// destinataire. Accélère l'app ; l'API REST reste la référence.
final realtimeProvider = Provider<RealtimeClient>((ref) {
  final api = ref.watch(apiClientProvider);
  final client = RealtimeClient(
    baseUrl: ref.watch(apiUrlProvider),
    store: ref.watch(sessionStoreProvider),
    onTokenRejected: () async {
      try {
        await api.get('/me');
      } catch (_) {
        // Session refusée : AuthController repasse à la connexion.
      }
    },
  );
  ref.onDispose(() => unawaited(client.dispose()));
  return client;
});

/// Notifications du téléphone (Firebase), démarrées sur l'accueil une fois connecté. La
/// déconnexion efface le jeton côté serveur.
/// Protections du téléphone (L10), remplaçable dans les tests.
final deviceIntegrityProvider = Provider<DeviceIntegrity>((ref) => DeviceIntegrity(ref.watch(apiClientProvider)));

/// Appels gratuits par internet avec le livreur (A1). Connexion audio remplacée en test.
final callMediaFactoryProvider = Provider<CallMedia Function()>((ref) => WebRtcCallMedia.new);

final callControllerProvider = Provider<CallController>((ref) {
  final controller = CallController(
    api: CallApi(ref.watch(apiClientProvider)),
    realtime: ref.watch(realtimeProvider),
    createMedia: ref.watch(callMediaFactoryProvider),
  );
  ref.onDispose(controller.dispose);
  return controller;
});

final pushServiceProvider = Provider<PushService>((ref) {
  final api = ref.watch(clientApiProvider);
  final store = ref.watch(sessionStoreProvider);
  final push = PushService(register: (token) async => api.registerPushToken(await store.installationId(), token));
  ref.onDispose(() => unawaited(push.dispose()));
  return push;
});

enum AuthStatus { signedOut, signedIn }

/// Session de l'expéditeur : connexion par code SMS, déconnexion, session refusée.
class AuthController extends AsyncNotifier<AuthStatus> {
  @override
  Future<AuthStatus> build() async =>
      await ref.read(sessionStoreProvider).read() == null ? AuthStatus.signedOut : AuthStatus.signedIn;

  /// Code par WhatsApp ou SMS ; l'empreinte de l'app est jointe pour la lecture automatique
  /// du SMS. [channel] SMS : « Recevoir par SMS ».
  Future<OtpChallenge> requestCode(String phone, {OtpChannel? channel}) async => ref
      .read(authApiProvider)
      .requestOtp(
        phone,
        locale: ref.read(languageCodeProvider),
        appHash: await ref.read(smsCodeReaderProvider).appHash(),
        channel: channel,
      );

  Future<AuthSession> verifyCode({
    required String challengeId,
    required String code,
    Map<String, String>? terms,
    String? referralCode,
  }) async {
    final session = await ref
        .read(authApiProvider)
        .verifyOtp(
          challengeId: challengeId,
          code: code,
          locale: ref.read(languageCodeProvider),
          terms: terms,
          referralCode: referralCode,
        );
    state = const AsyncData(AuthStatus.signedIn);
    return session;
  }

  Future<void> logout() async {
    try {
      await ref.read(authApiProvider).logout();
    } finally {
      state = const AsyncData(AuthStatus.signedOut);
    }
  }

  void sessionExpired() => state = const AsyncData(AuthStatus.signedOut);
}

final authControllerProvider = AsyncNotifierProvider<AuthController, AuthStatus>(AuthController.new);

/// Réglages publics de l'app : gardés sur le téléphone, rafraîchis à chaque ouverture.
/// Sans réseau au tout premier lancement, les valeurs par défaut s'appliquent.
class AppConfigController extends AsyncNotifier<AppConfig> {
  static const _key = 'tara.app-config';

  static const fallback = {
    'country': {'code': 'CM', 'dialCode': '+237', 'currency': 'XAF'},
    'supportPhone': null,
    'mobileMoneyOperators': [
      {'code': 'MTN', 'name': 'MTN MoMo'},
      {'code': 'ORANGE', 'name': 'Orange Money'},
    ],
  };

  @override
  Future<AppConfig> build() async {
    final cached = await ref.read(keyValueStoreProvider).read(_key);
    unawaited(refresh());
    return AppConfig.fromJson(cached == null ? fallback : jsonDecode(cached) as Json);
  }

  Future<void> refresh() async {
    try {
      final json = await ref.read(apiClientProvider).get('/public/config', auth: false) as Json;
      final config = AppConfig.fromJson(json);
      await ref.read(keyValueStoreProvider).write(_key, jsonEncode(json));
      state = AsyncData(config);
    } catch (_) {
      // Sans réseau : les réglages gardés restent valables.
    }
  }
}

final appConfigProvider = AsyncNotifierProvider<AppConfigController, AppConfig>(AppConfigController.new);

/// Compte connecté (nom, boutique) ; relu après chaque modification du profil.
final meProvider = FutureProvider<Me>((ref) {
  // Autre compte après une déconnexion : relu, jamais celui de la session précédente.
  ref.watch(authControllerProvider.select((auth) => auth.value));
  return ref.read(clientApiProvider).me();
});
