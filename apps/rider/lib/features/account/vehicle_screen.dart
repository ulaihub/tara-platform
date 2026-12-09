import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';
import 'package:tara_ui/vehicle_labels.dart';

import '../../app/providers.dart';
import '../../core/api/models.dart';
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import '../course/course_page.dart';
import '../onboarding/documents_controller.dart';
import 'vehicle_fields.dart';

/// « Mon véhicule » (profil) : type (R12), marque, couleur et plaque, montrés à l'expéditeur
/// avec la photo du livreur pour qu'il le reconnaisse à l'arrivée. Passer en voiture ou en
/// utilitaire demande le permis B et la visite technique avant de reprendre les courses.
class VehicleScreen extends ConsumerStatefulWidget {
  const VehicleScreen({super.key, required this.profile, required this.onBack, required this.onSaved});

  final RiderProfile profile;
  final VoidCallback onBack;
  final ValueChanged<RiderProfile> onSaved;

  @override
  ConsumerState<VehicleScreen> createState() => _VehicleScreenState();
}

class _VehicleScreenState extends ConsumerState<VehicleScreen> {
  static const _blobs = [BlobSpec(alignment: Alignment(1.2, -1.05), size: 280, colors: BlobSpec.brand, blur: 70)];

  late String _type = widget.profile.vehicleType;
  late String? _brand = widget.profile.vehicleBrand;
  late String? _color = widget.profile.vehicleColor;
  late final _plate = TextEditingController(text: widget.profile.plateNumber ?? '');
  late final _other = TextEditingController(text: widget.profile.vehicleBrandOther ?? '')
    ..addListener(() => setState(() {}));
  bool _busy = false;
  bool _tried = false;
  String? _error;

  @override
  void dispose() {
    _plate.dispose();
    _other.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final look = VehicleLook(color: _color, brand: _brand, other: _other.text);
    setState(() {
      _tried = true;
      _error = null;
    });
    // Marque et couleur obligatoires (R11) : l'erreur s'affiche sous la pastille concernée.
    if (!look.complete) return;
    setState(() => _busy = true);
    try {
      final plate = _plate.text.trim();
      final profile = await ref
          .read(riderApiProvider)
          .setVehicle(
            type: _type,
            brand: look.brand!,
            brandOther: look.brandOther,
            color: look.color!,
            plateNumber: plate.length >= 3 ? plate : null,
          );
      // Autre véhicule : d'autres pièces à fournir (permis B, visite technique).
      if (_type != widget.profile.vehicleType) ref.invalidate(documentsControllerProvider);
      if (mounted) widget.onSaved(profile);
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    return TaraScreen(
      safeBottom: false,
      blobs: _blobs,
      child: ScrollWithFooter(
        horizontal: 20,
        top: 8,
        content: [
          CourseHeader(
            kicker: l.tabProfile,
            title: l.vehicleTitle,
            subtitle: l.vehicleSubtitle,
            onBack: _busy ? () {} : widget.onBack,
          ),
          const SizedBox(height: 18),
          InfoNote(text: l.vehicleHelp, icon: TaraIcons.vehicle(_type)),
          const SizedBox(height: 18),
          Text(
            l.vehicleTypeLabel,
            style: TaraText.label.copyWith(color: c.textSecondary, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          VehicleTypeChips(
            selected: _type,
            // Une marque de moto ne va pas avec une voiture : à choisir de nouveau.
            onSelected: (value) => setState(() {
              _type = value;
              if (_brand != null && !vehicleBrandsFor(value).contains(_brand)) _brand = null;
            }),
          ),
          if (_type != widget.profile.vehicleType) VehicleDocsNote(vehicleType: _type),
          const SizedBox(height: 18),
          VehicleLookFields(
            vehicleType: _type,
            color: _color,
            brand: _brand,
            otherController: _other,
            showErrors: _tried,
            onColor: (value) => setState(() => _color = value),
            onBrand: (value) => setState(() => _brand = value),
          ),
          const SizedBox(height: 18),
          TaraTextField(
            label: l.vehiclePlate,
            controller: _plate,
            textCapitalization: TextCapitalization.characters,
            maxLength: 20,
          ),
          if (_error != null) ...[const SizedBox(height: 12), ErrorLine(_error!)],
        ],
        footer: PrimaryButton(label: l.save, icon: TaraIcons.check, loading: _busy, onPressed: _save),
      ),
    );
  }
}
