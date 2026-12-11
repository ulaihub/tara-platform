import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/monitoring/error_report.dart';

const dsn = 'https://abc123@o42.ingest.de.sentry.io/4507';

void main() {
  test('lit l’adresse Sentry', () {
    expect(parseDsn(dsn), (url: 'https://o42.ingest.de.sentry.io/api/4507/envelope/', key: 'abc123'));
    expect(parseDsn(''), isNull);
  });

  // Mêmes exemples que l'API (error-report.spec.ts) : même nettoyage partout.
  const cases = {
    'Échec pour +237 690 12 34 56': 'Échec pour [numéro]',
    'Échec pour 690123456': 'Échec pour [numéro]',
    'Échec pour 00237690123456': 'Échec pour [numéro]',
    'contact jean.dupont@exemple.cm': 'contact [courriel]',
    'position 4.051056, 9.767869': 'position [position], [position]',
    'code 4821 refusé, 15000 FCFA': 'code [nombre] refusé, [nombre] FCFA',
    'GET /v1/orders?phone=690123456&name=Awa': 'GET /v1/orders?[…]',
    'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl': 'Bearer [jeton]',
    'https://suivi.tara.cm/t/AbCdEfGhIjKlMnOpQrStUv': 'https://suivi.tara.cm/t/[jeton]',
    'Pourquoi ? Commande TR-7K3P9Q': 'Pourquoi ? Commande TR-7K3P9Q',
  };
  for (final entry in cases.entries) {
    test('nettoie « ${entry.key} »', () => expect(scrubText(entry.key), entry.value));
  }

  test('lit la pile d’appels Dart, la plus ancienne en premier', () {
    final frames = parseDartStack(
      '#0      Course.accept (package:tara_rider/features/jobs/course.dart:12:5)\n'
      '#1      main (file:///home/x/tara/apps/rider/lib/main.dart:3)',
    );
    expect(frames, [
      {'filename': 'apps/rider/lib/main.dart', 'function': 'main', 'lineno': 3},
      {
        'filename': 'package:tara_rider/features/jobs/course.dart',
        'function': 'Course.accept',
        'lineno': 12,
        'colno': 5,
      },
    ]);
  });

  test('n’envoie aucune donnée personnelle, une seule fois par minute', () async {
    final sent = <String>[];
    final reporter = ErrorReporter(
      dsn: dsn,
      app: 'tara-livreur',
      release: '42',
      send: (url, headers, body) async {
        expect(url, 'https://o42.ingest.de.sentry.io/api/4507/envelope/');
        expect(headers['X-Sentry-Auth'], contains('sentry_key=abc123'));
        sent.add(body);
      },
    );
    final error = StateError('Client Awa (+237690123456) à 4.0510,9.7678, code 4821');
    final stack = StackTrace.current;
    expect(await reporter.capture(error, stack), isTrue);
    expect(await reporter.capture(error, stack), isFalse);
    expect(sent, hasLength(1));
    final event = jsonDecode(sent.single.split('\n')[2]) as Map<String, dynamic>;
    final exception = event['exception'] as Map<String, dynamic>;
    final first = (exception['values'] as List).single as Map<String, dynamic>;
    final value = first['value'] as String;
    expect(value, 'Bad state: Client Awa ([numéro]) à [position],[position], code [nombre]');
    expect(event['tags'], {'service': 'tara-livreur'});
    expect(event.keys.toSet(), {
      'event_id',
      'timestamp',
      'platform',
      'level',
      'environment',
      'release',
      'tags',
      'exception',
    });
    expect(sent.single, isNot(contains('690123456')));
  });

  test('sans adresse, rien ne part ; un envoi raté ne plante pas', () async {
    expect(ErrorReporter(dsn: '', app: 'x').enabled, isFalse);
    expect(await ErrorReporter(dsn: '', app: 'x').capture(Exception('x'), null), isFalse);
    final failing = ErrorReporter(dsn: dsn, app: 'x', send: (_, _, _) async => throw Exception('réseau'));
    expect(await failing.capture(Exception('y'), null), isFalse);
  });
}
