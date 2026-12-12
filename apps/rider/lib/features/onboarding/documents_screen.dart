import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:tara_core/media/photo_size.dart';

import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/motion/effects.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/motion/liquid_wave.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import '../course/course_page.dart';
import 'documents_controller.dart';
import 'onboarding_header.dart';

/// Prise de la photo d'une pièce (remplacée dans les tests). Photo réduite à 1600 px et
/// compressée sous 150 Ko : lisible pour la vérification, légère sur un réseau lent.
typedef PickPhoto = Future<String?> Function({required bool selfie});

Future<String?> pickWithCamera({required bool selfie}) async {
  final file = await ImagePicker().pickImage(
    source: ImageSource.camera,
    maxWidth: 1600,
    maxHeight: 1600,
    imageQuality: 78,
    preferredCameraDevice: selfie ? CameraDevice.front : CameraDevice.rear,
  );
  if (file == null) return null;
  // Moins de 150 Ko, en restant lisible (L8).
  return fitPhotoFile(file.path, PhotoBudget.document);
}

/// 04 · Pièces justificatives : liste fournie par l'API, envoi avec progression, pièce
/// refusée avec son motif et « Renvoyer ». Ouvert aussi depuis le profil ([fromProfile]) :
/// mêmes pièces, sans les étapes de l'inscription.
class DocumentsScreen extends ConsumerWidget {
  const DocumentsScreen({
    super.key,
    required this.onDone,
    this.onBack,
    this.pickPhoto = pickWithCamera,
    this.fromProfile = false,
  });

  final VoidCallback onDone;
  final VoidCallback? onBack;
  final PickPhoto pickPhoto;
  final bool fromProfile;

  static const _blobs = [
    BlobSpec(alignment: Alignment(1.3, -1.05), size: 260, colors: BlobSpec.brand, blur: 70),
    BlobSpec(alignment: Alignment(-1.3, 1.0), size: 240, colors: BlobSpec.warm, blur: 64, delay: Duration(seconds: 6)),
  ];

  Future<void> _take(BuildContext context, WidgetRef ref, String type, bool asksExpiry) async {
    final path = await pickPhoto(selfie: type == 'SELFIE');
    if (path == null || !context.mounted) return;
    DateTime? expiresOn;
    if (asksExpiry) {
      final now = DateTime.now();
      expiresOn = await showDatePicker(
        context: context,
        initialDate: DateTime(now.year + 1, now.month, now.day),
        firstDate: now,
        lastDate: DateTime(now.year + 15),
      );
      if (!context.mounted) return;
    }
    await ref
        .read(documentsControllerProvider.notifier)
        .upload(type, path, expiresOn: expiresOn, describe: (error) => errorMessage(context, error));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final state = ref.watch(documentsControllerProvider);
    final data = state.value;
    final total = data?.requiredCount ?? 0;
    final done = data?.doneCount ?? 0;
    return TaraScreen(
      safeBottom: false,
      blobs: _blobs,
      child: ScrollWithFooter(
        horizontal: 20,
        top: 8,
        content: [
          if (fromProfile)
            CourseHeader(
              kicker: l.myDocuments,
              title: l.documentsTitle,
              subtitle: l.documentsSubtitle,
              onBack: onBack ?? onDone,
            )
          else ...[
            OnboardingHeader(
              step: 2,
              total: 2,
              name: l.stepDocuments,
              progress: total == 0 ? 0 : done / total,
              title: l.documentsTitle,
              subtitle: l.documentsSubtitle,
              onBack: onBack,
            ),
          ],
          if (fromProfile) ...[
            const SizedBox(height: 8),
            Text(l.myDocumentsBody, style: TaraText.label.copyWith(color: c.textSecondary)),
          ],
          const SizedBox(height: 14),
          if (data == null && state.hasError) ...[
            ErrorLine(errorMessage(context, state.error!)),
            const SizedBox(height: 12),
            GlassButton(label: l.retry, onPressed: () => ref.invalidate(documentsControllerProvider)),
          ] else if (data == null)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: GooLoader()),
            )
          else
            for (final item in fromProfile ? _actionFirst(data.items) : data.items) ...[
              _DocumentRow(item: item, onTake: (type, asksExpiry) => _take(context, ref, type, asksExpiry)),
              const SizedBox(height: 10),
            ],
          const SizedBox(height: 8),
          Text(l.documentsNote, style: TaraText.small.copyWith(color: c.textSecondary, height: 1.5)),
        ],
        footer: fromProfile
            ? PrimaryButton(label: l.close, icon: TaraIcons.check, onPressed: onDone)
            : PrimaryButton(
                label: l.sendFile,
                icon: TaraIcons.check,
                onPressed: data != null && data.complete ? onDone : null,
              ),
      ),
    );
  }
}

/// Depuis le profil : les pièces à renvoyer (refusées, expirées, manquantes) d'abord.
List<DocumentItem> _actionFirst(List<DocumentItem> items) {
  bool needsAction(DocumentItem item) =>
      item.status == DocumentStatus.rejected ||
      item.status == DocumentStatus.expired ||
      item.status == DocumentStatus.toDo;
  return [...items.where(needsAction), ...items.where((item) => !needsAction(item))];
}

class _DocumentRow extends StatelessWidget {
  const _DocumentRow({required this.item, required this.onTake});

  final DocumentItem item;
  final void Function(String type, bool asksExpiry) onTake;

  static TaraIconData _icon(String type) => switch (type) {
    'SELFIE' => TaraIcons.selfie,
    'DRIVING_LICENSE' ||
    'DRIVING_LICENSE_B' ||
    'TECHNICAL_INSPECTION' ||
    'VEHICLE_REGISTRATION' ||
    'VEHICLE_RENTAL_CONTRACT' => TaraIcons.license,
    'INSURANCE' || 'GOODS_INSURANCE' || 'CRIMINAL_RECORD' => TaraIcons.shieldCheck,
    _ => TaraIcons.idCard,
  };

  /// Orange de la maquette pour une pièce refusée ou expirée (lisible sur fond sombre).
  static const _refused = Color(0xFFFF8A3D);

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final language = Localizations.localeOf(context).languageCode;
    final options = item.requirement.options;
    final main = item.main;
    final status = item.status;
    final reason = item.rejectionReason;
    final refusedInk = c.isDark ? _refused : c.dangerText;
    final (statusText, statusColor) = switch (status) {
      // Pièce conseillée (assurance des marchandises, R12) : jamais « à fournir ».
      DocumentStatus.toDo => (item.requirement.optional ? l.documentAdvised : l.docToDo, c.textSecondary),
      DocumentStatus.uploading => (l.docUploading((item.progress * 100).round()), c.accentText),
      DocumentStatus.sent => (l.docSentChecking, c.accentText),
      DocumentStatus.approved => (l.docApproved, c.success),
      DocumentStatus.rejected => (reason == null ? l.docRejected : l.docRejectedBecause(reason), refusedInk),
      DocumentStatus.expired => (l.docExpired, refusedInk),
    };
    final (background, border) = switch (status) {
      DocumentStatus.approved => (c.success.withValues(alpha: .08), c.success.withValues(alpha: .30)),
      DocumentStatus.rejected ||
      DocumentStatus.expired => (_refused.withValues(alpha: .08), _refused.withValues(alpha: .45)),
      DocumentStatus.uploading => (const Color.fromRGBO(255, 177, 92, .08), const Color.fromRGBO(255, 177, 92, .35)),
      _ => (c.textPrimary.withValues(alpha: .05), c.textPrimary.withValues(alpha: .12)),
    };
    final iconInk = switch (status) {
      DocumentStatus.approved => c.success,
      DocumentStatus.rejected || DocumentStatus.expired => refusedInk,
      _ => c.accentText,
    };
    final needsAction =
        status == DocumentStatus.toDo || status == DocumentStatus.rejected || status == DocumentStatus.expired;
    return Semantics(
      container: true,
      child: Container(
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    color: c.textPrimary.withValues(alpha: .07),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      // Pièce en cours d'envoi : le liquide monte dans la case.
                      if (status == DocumentStatus.uploading)
                        Positioned.fill(
                          child: LiquidFill(
                            level: item.progress,
                            amplitude: 3,
                            levelDuration: const Duration(milliseconds: 400),
                            front: TaraLiquid.front,
                            back: TaraLiquid.back(dark: c.isDark),
                          ),
                        ),
                      TaraIcon(
                        _icon(main.type),
                        size: 22,
                        color: status == DocumentStatus.uploading ? TaraBrand.onBrand : iconInk,
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        main.label(language),
                        style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 2),
                      Text.rich(
                        TextSpan(
                          text: statusText,
                          children: [
                            // Coche en icône : le glyphe « ✓ » manque aux polices de l'app.
                            if (status == DocumentStatus.approved)
                              WidgetSpan(
                                alignment: PlaceholderAlignment.middle,
                                child: Padding(
                                  padding: const EdgeInsets.only(left: 4),
                                  child: TaraIcon(TaraIcons.check, size: 13, strokeWidth: 2.4, color: statusColor),
                                ),
                              ),
                          ],
                        ),
                        style: TaraText.small.copyWith(color: statusColor, fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
                if (needsAction) ...[
                  const SizedBox(width: 8),
                  _SmallAction(
                    label: status == DocumentStatus.toDo ? l.takePhoto : l.sendAgainShort,
                    onPressed: () => onTake(main.type, main.asksExpiry),
                  ),
                ],
              ],
            ),
            if (needsAction && options.length > 1) ...[
              const SizedBox(height: 4),
              Align(
                alignment: Alignment.centerLeft,
                child: TaraLink(
                  label: l.docAlternative(options[1].label(language)),
                  onPressed: () => onTake(options[1].type, options[1].asksExpiry),
                ),
              ),
            ],
            if (item.error != null) ...[const SizedBox(height: 8), ErrorLine(item.error!)],
          ],
        ),
      ),
    );
  }
}

/// Petit bouton orange de la maquette (« Prendre », « Reprendre ») : 40 de haut, coins 12.
class _SmallAction extends StatelessWidget {
  const _SmallAction({required this.label, required this.onPressed});

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      excludeSemantics: true,
      label: label,
      child: Squish(
        child: GestureDetector(
          onTap: onPressed,
          child: Container(
            constraints: const BoxConstraints(minHeight: 40, minWidth: 48),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            alignment: Alignment.center,
            decoration: BoxDecoration(gradient: TaraBrand.gradient, borderRadius: BorderRadius.circular(12)),
            child: Text(
              label,
              style: TaraText.smallStrong.copyWith(color: TaraBrand.onBrand, fontWeight: FontWeight.w800),
            ),
          ),
        ),
      ),
    );
  }
}
