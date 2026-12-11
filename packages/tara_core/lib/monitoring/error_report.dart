import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

/// Remontée des plantages des apps vers Sentry (L7), sans la bibliothèque de Sentry : un seul
/// envoi HTTP au format « envelope », comme l'API (`apps/api/src/common/monitoring/error-report.ts`,
/// mêmes règles de nettoyage, vérifiées par les mêmes exemples dans les tests).
///
/// Aucune donnée personnelle ne part : seuls le type de l'erreur, son message nettoyé et la
/// pile d'appels (fichier, fonction, ligne). Ni utilisateur, ni téléphone, ni position.
class ErrorReporter {
  ErrorReporter({
    required String dsn,
    required this.app,
    this.release,
    Future<void> Function(String url, Map<String, String> headers, String body)? send,
  }) : _target = parseDsn(dsn),
       _send = send ?? _dioSend;

  /// tara-livreur ou tara-expediteur.
  final String app;
  final String? release;
  final ({String url, String key})? _target;
  final Future<void> Function(String url, Map<String, String> headers, String body) _send;
  final Map<String, DateTime> _recent = {};

  bool get enabled => _target != null;

  static Future<void> _dioSend(String url, Map<String, String> headers, String body) async {
    await Dio(BaseOptions(connectTimeout: const Duration(seconds: 10), sendTimeout: const Duration(seconds: 10)))
        .post<void>(
          url,
          data: body,
          options: Options(headers: headers),
        );
  }

  /// Branche l'envoi sur les erreurs de Flutter et de Dart. Sans adresse : rien n'est fait.
  void install() {
    if (!enabled) return;
    final previous = FlutterError.onError;
    FlutterError.onError = (details) {
      previous?.call(details);
      unawaited(capture(details.exception, details.stack));
    };
    PlatformDispatcher.instance.onError = (error, stack) {
      unawaited(capture(error, stack, fatal: true));
      return false;
    };
  }

  /// Évènement envoyé (exposé pour les tests : rien de personnel dedans).
  Map<String, Object?> build(Object error, StackTrace? stack, {bool fatal = false}) {
    final frames = parseDartStack(stack?.toString());
    return {
      'event_id': _eventId(),
      'timestamp': DateTime.now().millisecondsSinceEpoch / 1000,
      'platform': 'dart',
      'level': fatal ? 'fatal' : 'error',
      'environment': kReleaseMode ? 'production' : 'development',
      if (release != null) 'release': release,
      'tags': {'service': app},
      'exception': {
        'values': [
          {
            'type': scrubText(error.runtimeType.toString()),
            'value': scrubText(error.toString().split('\n').first),
            if (frames.isNotEmpty) 'stacktrace': {'frames': frames},
          },
        ],
      },
    };
  }

  /// Envoie l'erreur ; ne lève jamais d'exception. Une même erreur part au plus une fois par minute.
  Future<bool> capture(Object error, StackTrace? stack, {bool fatal = false}) async {
    final target = _target;
    if (target == null) return false;
    try {
      final event = build(error, stack, fatal: fatal);
      final first = ((event['exception']! as Map)['values'] as List).first as Map;
      final frames = (first['stacktrace'] as Map?)?['frames'] as List?;
      final top = frames != null && frames.isNotEmpty ? frames.last as Map : null;
      final fingerprint = '${first['type']}|${first['value']}|${top?['filename']}:${top?['lineno']}';
      final now = DateTime.now();
      final last = _recent[fingerprint];
      if (last != null && now.difference(last) < const Duration(minutes: 1)) return false;
      _recent[fingerprint] = now;
      if (_recent.length > 200) _recent.clear();
      final body = [
        jsonEncode({'event_id': event['event_id'], 'sent_at': now.toUtc().toIso8601String()}),
        jsonEncode({'type': 'event'}),
        jsonEncode(event),
      ].join('\n');
      await _send(target.url, {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': 'Sentry sentry_version=7, sentry_key=${target.key}, sentry_client=tara-app/1.0',
      }, body);
      return true;
    } catch (_) {
      return false;
    }
  }

  static String _eventId() {
    final random = Random.secure();
    return List.generate(16, (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
  }
}

final List<(RegExp, String Function(Match))> _rules = [
  (RegExp(r'eyJ[\w-]+\.[\w-]+\.[\w-]+'), (_) => '[jeton]'),
  (RegExp(r'(Bearer\s+)[\w.~+/=-]+', caseSensitive: false), (m) => '${m[1]}[jeton]'),
  (RegExp(r'(/public/(?:tracking|location-links)/)[A-Za-z0-9_-]+'), (m) => '${m[1]}[jeton]'),
  (RegExp(r'(/(?:t|l)/)[A-Za-z0-9_-]{16,}'), (m) => '${m[1]}[jeton]'),
  (RegExp(r'''\?[\w.-]+=[^\s"'<>]*'''), (_) => '?[…]'),
  (RegExp(r'[\w.+-]+@[\w-]+\.[\w.-]+'), (_) => '[courriel]'),
  (RegExp(r'(?:\+|00)?(?:237[\s.-]?)?6(?:[\s.-]?\d){8}'), (_) => '[numéro]'),
  (RegExp(r'\+\d[\d\s.-]{7,}\d'), (_) => '[numéro]'),
  (RegExp(r'-?\d{1,3}\.\d{4,}'), (_) => '[position]'),
  (RegExp(r'(?<![A-Za-z])\d{4,}'), (_) => '[nombre]'),
];

/// Remplace numéros, adresses électroniques, positions, jetons, liens secrets et nombres de
/// 4 chiffres ou plus (codes, montants).
String scrubText(String text) {
  var out = text;
  for (final (pattern, replace) in _rules) {
    out = out.replaceAllMapped(pattern, replace);
  }
  return out.length > 500 ? out.substring(0, 500) : out;
}

/// Lit « https://clé@hôte/123 » ; null si l'adresse n'est pas reconnue.
({String url, String key})? parseDsn(String dsn) {
  final match = RegExp(r'^(https?)://([^@/]+)@([^/]+)/(?:(.*)/)?(\d+)\s*$').firstMatch(dsn.trim());
  if (match == null) return null;
  final path = match[4];
  return (url: '${match[1]}://${match[3]}/${path != null ? '$path/' : ''}api/${match[5]}/envelope/', key: match[2]!);
}

/// Pile d'appels Dart : « #0  fonction (package:tara_rider/x.dart:10:5) », la plus ancienne en premier.
List<Map<String, Object>> parseDartStack(String? stack) {
  if (stack == null) return const [];
  final frames = <Map<String, Object>>[];
  final pattern = RegExp(r'^#\d+\s+(.+?) \((.+?):(\d+)(?::(\d+))?\)$');
  for (final line in stack.split('\n').take(40)) {
    final match = pattern.firstMatch(line.trim());
    if (match == null) continue;
    frames.add({
      'filename': scrubText(match[2]!.replaceFirstMapped(RegExp(r'^file://.*/(apps|packages)/'), (m) => '${m[1]}/')),
      'function': match[1]!.length > 120 ? match[1]!.substring(0, 120) : match[1]!,
      'lineno': int.parse(match[3]!),
      if (match[4] != null) 'colno': int.parse(match[4]!),
    });
  }
  return frames.reversed.toList();
}
