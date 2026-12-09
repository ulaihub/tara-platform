import 'package:flutter/material.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';
import 'package:tara_ui/vehicle_labels.dart';

import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';

/// Marque, couleur et nom tapé (« Autre ») : obligatoires, à l'inscription et dans Mon véhicule
/// (R11, R12). Le serveur refuse aussi un véhicule incomplet.
class VehicleLook {
  const VehicleLook({this.color, this.brand, this.other = ''});

  final String? color;
  final String? brand;

  /// Marque tapée quand [brand] vaut « OTHER ».
  final String other;

  String? get brandOther => brand == 'OTHER' ? other.replaceAll(RegExp(r'\s+'), ' ').trim() : null;

  String? colorError(AppLocalizations l) => color == null ? l.vehicleColorMissing : null;

  String? brandError(AppLocalizations l) {
    if (brand == null) return l.vehicleBrandMissing;
    if (brand == 'OTHER' && brandOther!.length < 2) return l.vehicleBrandOtherMissing;
    return null;
  }

  bool get complete => color != null && brand != null && (brand != 'OTHER' || brandOther!.length >= 2);
}

/// Pastilles de couleur et de marque ; « Autre » ouvre le champ « Nom de la marque ».
/// Les erreurs s'affichent seulement après un essai d'envoi ([showErrors]).
class VehicleLookFields extends StatelessWidget {
  const VehicleLookFields({
    super.key,
    this.vehicleType = 'MOTORBIKE',
    required this.color,
    required this.brand,
    required this.otherController,
    required this.onColor,
    required this.onBrand,
    this.showErrors = false,
  });

  /// Type de véhicule (R12) : les marques proposées en dépendent.
  final String vehicleType;
  final String? color;
  final String? brand;
  final TextEditingController otherController;
  final ValueChanged<String> onColor;
  final ValueChanged<String> onBrand;
  final bool showErrors;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final locale = Localizations.localeOf(context);
    final look = VehicleLook(color: color, brand: brand, other: otherController.text);
    final label = TaraText.label.copyWith(color: c.textSecondary, fontWeight: FontWeight.w700);
    final colorError = showErrors ? look.colorError(l) : null;
    final brandError = showErrors ? look.brandError(l) : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(l.vehicleColor, style: label),
        const SizedBox(height: 8),
        ChoiceChips<String>(
          columns: 3,
          height: 44,
          selected: color,
          onSelected: onColor,
          options: [
            for (final MapEntry(key: code, value: tint) in vehicleColors.entries)
              ChoiceOption(
                code,
                vehicleColorName(code, locale),
                leading: Container(
                  width: 14,
                  height: 14,
                  decoration: BoxDecoration(
                    color: tint,
                    shape: BoxShape.circle,
                    border: Border.all(color: c.textPrimary.withValues(alpha: .3)),
                  ),
                ),
              ),
          ],
        ),
        if (colorError != null) ...[const SizedBox(height: 8), ErrorLine(colorError)],
        const SizedBox(height: 18),
        Text(l.vehicleBrand, style: label),
        const SizedBox(height: 8),
        ChoiceChips<String>(
          columns: 3,
          height: 44,
          selected: brand,
          onSelected: onBrand,
          options: [
            for (final code in vehicleBrandsFor(vehicleType)) ChoiceOption(code, vehicleBrandName(code, locale)),
          ],
        ),
        if (brand == 'OTHER') ...[
          const SizedBox(height: 12),
          TaraTextField(
            key: const ValueKey('vehicle-brand-other'),
            label: l.vehicleBrandOther,
            controller: otherController,
            textCapitalization: TextCapitalization.words,
            maxLength: 30,
          ),
        ],
        if (brandError != null) ...[const SizedBox(height: 8), ErrorLine(brandError)],
      ],
    );
  }
}

/// Choix du type de véhicule (R12), en deux colonnes : aucun mot coupé (« Utilitaire »).
class VehicleTypeChips extends StatelessWidget {
  const VehicleTypeChips({super.key, required this.selected, required this.onSelected});

  final String selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return ChoiceChips<String>(
      columns: 2,
      height: 44,
      selected: selected,
      onSelected: onSelected,
      options: [
        for (final type in vehicleTypes)
          ChoiceOption(type, switch (type) {
            'CAR' => l.vehicleCar,
            'VAN' => l.vehicleVan,
            'TRICYCLE' => l.vehicleTricycle,
            _ => l.vehicleMotorbike,
          }, icon: TaraIcons.vehicle(type)),
      ],
    );
  }
}

/// Voiture et utilitaire : permis B et visite technique ; assurance des marchandises
/// conseillée pour l'utilitaire (R12).
class VehicleDocsNote extends StatelessWidget {
  const VehicleDocsNote({super.key, required this.vehicleType});

  final String vehicleType;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    if (vehicleType != 'CAR' && vehicleType != 'VAN') return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: InfoNote(
        text: vehicleType == 'VAN' ? '${l.vehicleCarDocs} ${l.vehicleVanInsurance}' : l.vehicleCarDocs,
        icon: TaraIcons.license,
      ),
    );
  }
}
