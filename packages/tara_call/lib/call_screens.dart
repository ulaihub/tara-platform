import 'dart:async';
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/motion/effects.dart';
import 'package:tara_ui/motion/motion_clock.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import 'call_controller.dart';

/// Libellés des écrans d'appel, traduits par chaque app.
class CallStrings {
  const CallStrings({
    required this.sheetTitle,
    required this.freeCall,
    required this.freeCallHint,
    required this.normalCall,
    required this.normalCallHint,
    required this.privacy,
    required this.badge,
    required this.calling,
    required this.incoming,
    required this.connecting,
    required this.noAnswer,
    required this.noAnswerHint,
    required this.callNormally,
    required this.retry,
    required this.close,
    required this.mute,
    required this.speaker,
    required this.hangUp,
    required this.decline,
    required this.answer,
    required this.soundCuts,
    required this.switchToNormal,
  });

  /// « Appeler {name} ».
  final String Function(String name) sheetTitle;
  final String freeCall;
  final String freeCallHint;
  final String normalCall;
  final String normalCallHint;
  final String privacy;
  final String badge;
  final String calling;
  final String incoming;
  final String connecting;
  final String noAnswer;
  final String noAnswerHint;

  /// « Appel normal · {name} ».
  final String Function(String name) callNormally;
  final String retry;
  final String close;
  final String mute;
  final String speaker;
  final String hangUp;
  final String decline;
  final String answer;
  final String soundCuts;
  final String switchToNormal;
}

/// Clés pour les tests des apps.
const callFreeKey = ValueKey('call-free');
const callNormalKey = ValueKey('call-normal');
const callAnswerKey = ValueKey('call-answer');
const callDeclineKey = ValueKey('call-decline');
const callHangUpKey = ValueKey('call-hang-up');

enum CallChoice { free, normal }

/// Choix ouvert par le bouton téléphone d'une course : appel gratuit (mis en avant) ou normal.
Future<CallChoice?> showCallChoice(
  BuildContext context, {
  required CallStrings strings,
  required String name,
  required String subtitle,
  bool normalAvailable = true,
}) => showModalBottomSheet<CallChoice>(
  context: context,
  backgroundColor: Colors.transparent,
  barrierColor: Colors.black.withValues(alpha: .40),
  isScrollControlled: true,
  builder: (context) =>
      CallChoiceSheet(strings: strings, name: name, subtitle: subtitle, normalAvailable: normalAvailable),
);

class CallChoiceSheet extends StatelessWidget {
  const CallChoiceSheet({
    super.key,
    required this.strings,
    required this.name,
    required this.subtitle,
    this.normalAvailable = true,
  });

  final CallStrings strings;
  final String name;
  final String subtitle;
  final bool normalAvailable;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Material(
      type: MaterialType.transparency,
      child: Container(
        padding: EdgeInsets.fromLTRB(20, 14, 20, 20 + MediaQuery.paddingOf(context).bottom),
        decoration: BoxDecoration(
          color: c.bg,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
          border: Border(top: BorderSide(color: c.glassBorder)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(color: c.textTertiary, borderRadius: BorderRadius.circular(2)),
              ),
            ),
            const SizedBox(height: 18),
            Text(strings.sheetTitle(name), style: TaraText.titleCourse.copyWith(color: c.textPrimary)),
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: TaraText.text.copyWith(color: c.textSecondary, fontWeight: FontWeight.w500),
            ),
            const SizedBox(height: 20),
            Squish(
              child: GestureDetector(
                key: callFreeKey,
                onTap: () => Navigator.of(context).pop(CallChoice.free),
                child: Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    gradient: TaraBrand.gradient,
                    borderRadius: BorderRadius.circular(22),
                    boxShadow: const [BoxShadow(color: Color(0x66FF5A00), blurRadius: 40, offset: Offset(0, 16))],
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: const BoxDecoration(color: Color(0x59FFFFFF), shape: BoxShape.circle),
                        child: const Center(child: TaraIcon(TaraIcons.phone, size: 22, color: TaraBrand.onBrand)),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(strings.freeCall, style: TaraText.cardTitle.copyWith(color: TaraBrand.onBrand)),
                            Text(strings.freeCallHint, style: TaraText.label.copyWith(color: TaraBrand.onBrand)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            if (normalAvailable) ...[
              const SizedBox(height: 12),
              Squish(
                child: GestureDetector(
                  key: callNormalKey,
                  onTap: () => Navigator.of(context).pop(CallChoice.normal),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    decoration: BoxDecoration(
                      color: c.glass,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: c.glassBorder),
                    ),
                    child: Row(
                      children: [
                        TaraIcon(TaraIcons.phone, size: 18, color: c.textPrimary),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(strings.normalCall, style: TaraText.bodyStrong.copyWith(color: c.textPrimary)),
                              Text(strings.normalCallHint, style: TaraText.small.copyWith(color: c.textSecondary)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
            const SizedBox(height: 14),
            Text(
              strings.privacy,
              textAlign: TextAlign.center,
              style: TaraText.small.copyWith(color: c.textTertiary),
            ),
          ],
        ),
      ),
    );
  }
}

/// Écran plein d'un appel : sonnerie, conversation, ou « ne répond pas ». Se ferme de
/// lui-même quand l'appel revient au repos.
class CallScreen extends StatefulWidget {
  const CallScreen({super.key, required this.controller, required this.strings, required this.onNormalCall});

  final CallController controller;
  final CallStrings strings;

  /// « Appel normal » : l'app ouvre le Téléphone avec le numéro (jamais affiché ici).
  final VoidCallback? onNormalCall;

  @override
  State<CallScreen> createState() => _CallScreenState();
}

class _CallScreenState extends State<CallScreen> {
  Timer? _tick;

  CallController get _call => widget.controller;

  @override
  void initState() {
    super.initState();
    _call.addListener(_changed);
    _tick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_call.phase == CallPhase.ongoing) setState(() {});
    });
  }

  void _changed() {
    if (!mounted) return;
    if (_call.phase == CallPhase.idle) {
      Navigator.of(context).maybePop();
      return;
    }
    setState(() {});
  }

  @override
  void dispose() {
    _tick?.cancel();
    _call.removeListener(_changed);
    super.dispose();
  }

  String get _status {
    final s = widget.strings;
    return switch (_call.phase) {
      CallPhase.calling => s.calling,
      CallPhase.incoming => s.incoming,
      CallPhase.connecting => s.connecting,
      CallPhase.noAnswer => s.noAnswer,
      CallPhase.ongoing || CallPhase.idle => _clock(_call.elapsed),
    };
  }

  static String _clock(Duration d) =>
      '${d.inMinutes.toString().padLeft(2, '0')}:${(d.inSeconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    final s = widget.strings;
    final phase = _call.phase;
    final ongoing = phase == CallPhase.ongoing;
    return Scaffold(
      backgroundColor: c.bg,
      body: MotionClock(
        child: Stack(
          children: [
            Positioned(
              left: 0,
              right: 0,
              top: 40,
              child: Center(
                child: IgnorePointer(
                  child: Container(
                    width: 520,
                    height: 520,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [
                          TaraBrand.orange.withValues(alpha: c.isDark ? .42 : .30),
                          TaraBrand.red.withValues(alpha: c.isDark ? .14 : .10),
                          TaraBrand.red.withValues(alpha: 0),
                        ],
                        stops: const [0, .38, .70],
                      ),
                    ),
                  ),
                ),
              ),
            ),
            SafeArea(
              child: LayoutBuilder(
                builder: (context, box) {
                  final compact = box.maxHeight < 720;
                  return SingleChildScrollView(
                    child: ConstrainedBox(
                      constraints: BoxConstraints(minHeight: box.maxHeight),
                      child: IntrinsicHeight(
                        child: Column(
                          children: [
                            SizedBox(height: compact ? 44 : 90),
                            _Avatar(
                              name: _call.peerName,
                              pulsing: phase == CallPhase.calling || phase == CallPhase.incoming,
                            ),
                            SizedBox(height: compact ? 52 : 64),
                            Text(
                              _call.peerName,
                              style: TaraText.titleAccess.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                            ),
                            const SizedBox(height: 6),
                            Text(_call.subtitle, style: TaraText.body.copyWith(color: c.textSecondary)),
                            SizedBox(height: compact ? 12 : 18),
                            _Badge(label: s.badge),
                            SizedBox(height: compact ? 12 : 22),
                            Text(
                              _status,
                              style: ongoing
                                  ? TaraText.amountL.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700)
                                  : TaraText.cardTitle.copyWith(color: c.textSecondary, fontWeight: FontWeight.w600),
                            ),
                            const Spacer(),
                            const SizedBox(height: 24),
                            Padding(
                              padding: EdgeInsets.fromLTRB(24, 0, 24, compact ? 16 : 36),
                              child: switch (phase) {
                                CallPhase.incoming => Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                                  children: [
                                    _RoundAction(
                                      key: callDeclineKey,
                                      label: s.decline,
                                      size: 72,
                                      gradient: _red,
                                      icon: const _HangUpIcon(size: 30),
                                      onTap: _call.decline,
                                    ),
                                    _RoundAction(
                                      key: callAnswerKey,
                                      label: s.answer,
                                      size: 72,
                                      gradient: _green,
                                      icon: const TaraIcon(TaraIcons.phone, size: 30, color: Colors.white),
                                      onTap: _call.answer,
                                    ),
                                  ],
                                ),
                                CallPhase.noAnswer => Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: [
                                    Text(
                                      s.noAnswerHint,
                                      textAlign: TextAlign.center,
                                      style: TaraText.text.copyWith(
                                        color: c.textSecondary,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                    const SizedBox(height: 16),
                                    if (widget.onNormalCall != null) ...[
                                      PrimaryButton(
                                        label: s.callNormally(_call.peerName.split(' ').first),
                                        icon: TaraIcons.phone,
                                        onPressed: () {
                                          _call.dismiss();
                                          widget.onNormalCall!();
                                        },
                                      ),
                                      const SizedBox(height: 12),
                                    ],
                                    GlassButton(
                                      label: s.retry,
                                      icon: TaraIcons.wifi,
                                      height: 40,
                                      onPressed: () {
                                        final orderId = _call.orderId;
                                        if (orderId == null) return;
                                        unawaited(
                                          _call.start(
                                            orderId: orderId,
                                            subtitle: _call.subtitle,
                                            peerName: _call.peerName,
                                            fallbackPhone: _call.fallbackPhone,
                                          ),
                                        );
                                      },
                                    ),
                                    const SizedBox(height: 8),
                                    Center(
                                      child: TaraLink(label: s.close, onPressed: _call.dismiss),
                                    ),
                                  ],
                                ),
                                _ => Column(
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                                      children: [
                                        _RoundAction(
                                          label: s.mute,
                                          glass: true,
                                          selected: _call.muted,
                                          icon: TaraIcon(
                                            _call.muted ? TaraIcons.micOff : TaraIcons.mic,
                                            size: 24,
                                            color: _call.muted ? c.bg : c.textPrimary,
                                          ),
                                          onTap: _call.toggleMute,
                                        ),
                                        _RoundAction(
                                          label: s.speaker,
                                          glass: true,
                                          selected: _call.speaker,
                                          icon: TaraIcon(
                                            TaraIcons.speaker,
                                            size: 24,
                                            color: _call.speaker ? c.bg : c.textPrimary,
                                          ),
                                          onTap: _call.toggleSpeaker,
                                        ),
                                        _RoundAction(
                                          key: callHangUpKey,
                                          label: s.hangUp,
                                          gradient: _red,
                                          icon: const _HangUpIcon(size: 28),
                                          onTap: _call.hangUp,
                                        ),
                                      ],
                                    ),
                                    if (widget.onNormalCall != null) ...[
                                      const SizedBox(height: 28),
                                      Wrap(
                                        alignment: WrapAlignment.center,
                                        crossAxisAlignment: WrapCrossAlignment.center,
                                        children: [
                                          Text(
                                            '${s.soundCuts} ',
                                            style: TaraText.label.copyWith(color: c.textSecondary),
                                          ),
                                          TaraLink(
                                            label: s.switchToNormal,
                                            onPressed: () async {
                                              await _call.hangUp();
                                              widget.onNormalCall!();
                                            },
                                          ),
                                        ],
                                      ),
                                    ],
                                  ],
                                ),
                              },
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

const _red = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [Color(0xFFFF6B75), Color(0xFFE5252F)],
);
const _green = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [Color(0xFF4ADE80), Color(0xFF16A34A)],
);

class _HangUpIcon extends StatelessWidget {
  const _HangUpIcon({required this.size});
  final double size;

  @override
  Widget build(BuildContext context) => Transform.rotate(
    angle: 2.36,
    child: TaraIcon(TaraIcons.phone, size: size, color: Colors.white),
  );
}

/// Initiales sur le dégradé de la marque, entourées d'anneaux lumineux qui battent pendant
/// la sonnerie (horloge partagée de l'écran : arrêtée si le téléphone réduit les animations).
class _Avatar extends StatelessWidget {
  const _Avatar({required this.name, required this.pulsing});
  final String name;
  final bool pulsing;

  String get _initials {
    final words = name.replaceAll('.', '').split(' ').where((w) => w.isNotEmpty).toList();
    return words.take(2).map((w) => w[0].toUpperCase()).join();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 112,
      height: 112,
      child: ValueListenableBuilder<Duration>(
        valueListenable: MotionClock.of(context),
        builder: (context, time, child) {
          final beat = pulsing ? (time.inMilliseconds % 1600) / 1600 : 0.0;
          return Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.center,
            children: [
              for (final (inset, alpha) in const [(54.0, .10), (34.0, .22), (16.0, .45)])
                Positioned(
                  left: -inset - 6 * beat,
                  right: -inset - 6 * beat,
                  top: -inset - 6 * beat,
                  bottom: -inset - 6 * beat,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: const Color(0xFFFF8A00).withValues(alpha: alpha * (1 - .5 * beat)),
                        width: 1.5,
                      ),
                    ),
                  ),
                ),
              child!,
            ],
          );
        },
        child: Container(
          decoration: const BoxDecoration(
            shape: BoxShape.circle,
            gradient: TaraBrand.gradient,
            boxShadow: [BoxShadow(color: Color(0x8CFF5A00), blurRadius: 60, offset: Offset(0, 20))],
          ),
          child: Center(
            child: Text(
              _initials,
              style: TaraText.amountL.copyWith(color: TaraBrand.onBrand, fontWeight: FontWeight.w800),
            ),
          ),
        ),
      ),
    );
  }
}

class _Badge extends StatelessWidget {
  const _Badge({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return ClipRRect(
      borderRadius: BorderRadius.circular(999),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
          decoration: BoxDecoration(
            color: c.glass,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: c.glassBorder),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              TaraIcon(TaraIcons.wifi, size: 14, color: c.success),
              const SizedBox(width: 6),
              Text(
                label,
                style: TaraText.label.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RoundAction extends StatelessWidget {
  const _RoundAction({
    super.key,
    required this.label,
    required this.icon,
    required this.onTap,
    this.size = 64,
    this.gradient,
    this.glass = false,
    this.selected = false,
  });

  final String label;
  final Widget icon;
  final VoidCallback onTap;
  final double size;
  final Gradient? gradient;
  final bool glass;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Semantics(
      button: true,
      label: label,
      selected: selected,
      child: Squish(
        child: GestureDetector(
          onTap: onTap,
          child: SizedBox(
            width: 96,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: size,
                  height: size,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: gradient,
                    color: gradient == null ? (selected ? c.textPrimary : c.glassStrong) : null,
                    border: Border.all(color: c.glassBorder),
                    boxShadow: const [BoxShadow(color: Color(0x2E000000), blurRadius: 30, offset: Offset(0, 10))],
                  ),
                  child: Center(child: icon),
                ),
                const SizedBox(height: 8),
                ExcludeSemantics(
                  child: Text(label, style: TaraText.label.copyWith(color: c.textSecondary)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
