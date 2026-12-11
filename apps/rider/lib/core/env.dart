/// Réglages fixés à la compilation (`--dart-define`).
abstract final class Env {
  /// Adresse de l'API. Par défaut, l'API locale vue depuis l'émulateur Android.
  static const apiUrl = String.fromEnvironment('TARA_API_URL', defaultValue: 'http://10.0.2.2:3000');
}

/// Remontée des plantages (L7) : adresse Sentry et version, posées par `tara apk` / `tara aab`.
/// Vides (développement, tests) : rien n'est envoyé.
abstract final class MonitoringEnv {
  static const sentryDsn = String.fromEnvironment('TARA_SENTRY_DSN');
  static const release = String.fromEnvironment('TARA_RELEASE');
}
