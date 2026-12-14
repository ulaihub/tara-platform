import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_call/tara_call.dart';
import 'package:tara_ui/feedback/tara_feedback.dart';

import '../../app/providers.dart';
import '../../l10n/app_localizations.dart';

/// Libellés des écrans d'appel dans la langue de l'app.
CallStrings callStrings(AppLocalizations l) => CallStrings(
  sheetTitle: l.callSheetTitle,
  freeCall: l.callFree,
  freeCallHint: l.callFreeHint,
  normalCall: l.callNormal,
  normalCallHint: l.callNormalHint,
  privacy: l.callPrivacy,
  badge: l.callBadge,
  calling: l.callCalling,
  incoming: l.callIncoming,
  connecting: l.callConnecting,
  noAnswer: l.callNoAnswer,
  noAnswerHint: l.callNoAnswerHint,
  callNormally: l.callNormally,
  retry: l.callRetry,
  close: l.callClose,
  mute: l.callMute,
  speaker: l.callSpeaker,
  hangUp: l.callHangUp,
  decline: l.callDecline,
  answer: l.callAnswer,
  soundCuts: l.callSoundCuts,
  switchToNormal: l.callSwitchToNormal,
);

/// Bouton téléphone vers l'expéditeur : appel gratuit (mis en avant) ou appel normal. Les deux
/// sont notés dans le journal (preuve d'attente si l'expéditeur ne vient pas).
Future<void> callSender(
  BuildContext context,
  WidgetRef ref, {
  required String orderId,
  required String reference,
  required String name,
  required String? phone,
}) => _call(
  context,
  ref,
  to: 'SENDER',
  orderId: orderId,
  subtitle: AppLocalizations.of(context).callSenderRole(reference),
  name: name,
  phone: phone,
);

/// Bouton téléphone vers le destinataire (A2) : appel gratuit par la page de suivi (SMS avec
/// le lien si elle n'est pas ouverte) ou appel normal. Les deux comptent comme appels avant
/// un échec de livraison.
Future<void> callRecipient(
  BuildContext context,
  WidgetRef ref, {
  required String orderId,
  required String reference,
  required String name,
  required String? phone,
}) => _call(
  context,
  ref,
  to: 'RECIPIENT',
  orderId: orderId,
  subtitle: AppLocalizations.of(context).callRecipientRole(reference),
  name: name,
  phone: phone,
);

Future<void> _call(
  BuildContext context,
  WidgetRef ref, {
  required String to,
  required String orderId,
  required String subtitle,
  required String name,
  required String? phone,
}) async {
  final strings = callStrings(AppLocalizations.of(context));
  final journal = ref.read(callJournalProvider);
  Future<void> normal() async {
    if (phone != null) await journal.call(orderId, to: to, phone: phone);
  }

  final choice = await showCallChoice(
    context,
    strings: strings,
    name: name,
    subtitle: subtitle,
    normalAvailable: phone != null,
  );
  if (choice == null || !context.mounted) return;
  if (choice == CallChoice.normal) return normal();
  final controller = ref.read(callControllerProvider);
  unawaited(journal.note(orderId, to: to));
  unawaited(
    controller.start(
      orderId: orderId,
      subtitle: subtitle,
      peerName: name,
      fallbackPhone: phone,
      to: to == 'RECIPIENT' ? 'RECIPIENT' : null,
    ),
  );
  await openCallScreen(context, controller, strings, onNormalCall: phone == null ? null : normal);
}

/// Écran d'appel par-dessus l'app ; sonnerie tant qu'un appel entrant attend.
Future<void> openCallScreen(
  BuildContext context,
  CallController controller,
  CallStrings strings, {
  VoidCallback? onNormalCall,
}) async {
  void ringing() {
    if (controller.phase != CallPhase.incoming) TaraFeedback.stop(TaraSound.offer);
  }

  if (controller.phase == CallPhase.incoming) {
    TaraFeedback.play(context, TaraSound.offer, loop: true);
    controller.addListener(ringing);
  }
  await Navigator.of(context, rootNavigator: true).push(
    MaterialPageRoute<void>(
      fullscreenDialog: true,
      builder: (_) => CallScreen(controller: controller, strings: strings, onNormalCall: onNormalCall),
    ),
  );
  controller.removeListener(ringing);
  TaraFeedback.stop(TaraSound.offer);
}
