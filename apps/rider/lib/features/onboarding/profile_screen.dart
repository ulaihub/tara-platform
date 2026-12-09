import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/phone/phone_format.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';
import 'package:tara_ui/vehicle_labels.dart';

import '../../app/providers.dart';
import '../../l10n/app_localizations.dart';
import '../account/vehicle_fields.dart';
import '../common/error_text.dart';
import 'agency_code_field.dart';
import 'onboarding_header.dart';

/// 03 · Inscription — profil. Pas de vélo au lancement ; garant facultatif (solde prépayé,
/// décision 36) ; contact d'urgence facultatif (prévenu par SMS en cas d'alerte). Chacun se
/// remplit en entier ou pas du tout.
class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key, required this.onDone, this.onBack});

  final VoidCallback onDone;
  final VoidCallback? onBack;

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  final _first = TextEditingController();
  final _last = TextEditingController();
  final _plate = TextEditingController();
  final _guarantorName = TextEditingController();
  final _guarantorPhone = TextEditingController();
  final _contactName = TextEditingController();
  final _contactPhone = TextEditingController();
  final _brandOther = TextEditingController();
  String _vehicle = 'MOTORBIKE';
  String? _color;
  String? _brand;

  /// Code d'agence tapé (H11-1), et agence confirmée par le livreur.
  bool _agencyTyped = false;
  ConfirmedAgency? _agency;
  bool _saving = false;
  bool _tried = false;
  String? _error;

  static const _blobs = [
    BlobSpec(alignment: Alignment(1.3, -1.05), size: 260, colors: BlobSpec.brand, blur: 70),
    BlobSpec(alignment: Alignment(-1.35, 0.7), size: 220, colors: BlobSpec.soft, blur: 64, delay: Duration(seconds: 5)),
  ];

  List<TextEditingController> get _all => [
    _first,
    _last,
    _plate,
    _guarantorName,
    _guarantorPhone,
    _contactName,
    _contactPhone,
    _brandOther,
  ];

  @override
  void initState() {
    super.initState();
    for (final controller in _all) {
      controller.addListener(() => setState(() => _error = null));
    }
  }

  @override
  void dispose() {
    for (final controller in _all) {
      controller.dispose();
    }
    super.dispose();
  }

  bool _name(TextEditingController c) => c.text.trim().length >= 2;
  bool _phone(TextEditingController c) => isCameroonMobile(digitsOf(c.text));
  bool get _contactStarted => _contactName.text.trim().isNotEmpty || _contactPhone.text.trim().isNotEmpty;
  bool get _contactValid => !_contactStarted || (_name(_contactName) && _phone(_contactPhone));
  bool get _guarantorStarted => _guarantorName.text.trim().isNotEmpty || _guarantorPhone.text.trim().isNotEmpty;
  bool get _guarantorValid => !_guarantorStarted || (_name(_guarantorName) && _phone(_guarantorPhone));
  VehicleLook get _look => VehicleLook(color: _color, brand: _brand, other: _brandOther.text);
  bool get _agencyValid => !_agencyTyped || _agency != null;
  bool get _valid =>
      _name(_first) && _name(_last) && _look.complete && _guarantorValid && _contactValid && _agencyValid;

  Future<void> _submit() async {
    setState(() => _tried = true);
    if (!_valid) return;
    setState(() => _saving = true);
    final api = ref.read(riderApiProvider);
    try {
      await api.updateName('${_first.text.trim()} ${_last.text.trim()}');
      await api.apply(
        vehicleType: _vehicle,
        plateNumber: _plate.text.trim().isEmpty ? null : _plate.text.trim(),
        vehicleBrand: _look.brand,
        vehicleBrandOther: _look.brandOther,
        vehicleColor: _look.color,
        guarantor: _guarantorStarted
            ? (name: _guarantorName.text.trim(), phone: '+237${digitsOf(_guarantorPhone.text)}')
            : null,
        emergencyContact: _contactStarted
            ? (name: _contactName.text.trim(), phone: '+237${digitsOf(_contactPhone.text)}')
            : null,
        agencyCode: _agency?.code,
      );
      if (mounted) widget.onDone();
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _phoneField(String label, TextEditingController controller, {String? error}) {
    final l = AppLocalizations.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        PhoneField(
          label: label,
          countryLabel: l.countryLabel,
          countrySemanticLabel: l.countryCodeLabel('+237'),
          hint: l.phoneHint,
          controller: controller,
          inputFormatters: [PhoneInputFormatter()],
        ),
        if (error != null) ...[const SizedBox(height: 6), ErrorLine(error)],
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    String? required(bool ok) => _tried && !ok ? l.requiredField : null;

    /// [started] : l'autre champ du même bloc facultatif est rempli.
    String? phoneError(TextEditingController controller, {required bool started}) {
      if (!_tried) return null;
      if (controller.text.trim().isEmpty) return started ? l.requiredField : null;
      return _phone(controller) ? null : l.phoneInvalid;
    }

    return TaraScreen(
      safeBottom: false,
      blobs: _blobs,
      child: ScrollWithFooter(
        horizontal: 20,
        top: 8,
        content: [
          OnboardingHeader(
            step: 1,
            total: 2,
            name: l.stepProfile,
            progress: .5,
            title: l.becomeRider,
            subtitle: l.onboardingProfileSubtitle,
            onBack: widget.onBack,
          ),
          const SizedBox(height: 14),
          Text(l.becomeRiderBody, style: TaraText.text.copyWith(fontSize: 13, color: c.textSecondary)),
          const SizedBox(height: 16),
          GlassCard(
            radius: 26,
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: _Field(
                        label: l.firstName,
                        controller: _first,
                        error: required(_name(_first)),
                        autofill: AutofillHints.givenName,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _Field(
                        label: l.lastName,
                        controller: _last,
                        error: required(_name(_last)),
                        autofill: AutofillHints.familyName,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                Text(l.vehicle, style: TaraText.label.copyWith(color: c.textSecondary)),
                const SizedBox(height: 8),
                // Moto, tricycle, voiture, utilitaire (R12) : deux colonnes, aucun mot coupé.
                VehicleTypeChips(
                  selected: _vehicle,
                  onSelected: (value) => setState(() {
                    _vehicle = value;
                    if (_brand != null && !vehicleBrandsFor(value).contains(_brand)) _brand = null;
                  }),
                ),
                VehicleDocsNote(vehicleType: _vehicle),
                const SizedBox(height: 18),
                // Marque et couleur obligatoires (R11) : l'expéditeur reconnaît le livreur.
                VehicleLookFields(
                  vehicleType: _vehicle,
                  color: _color,
                  brand: _brand,
                  otherController: _brandOther,
                  showErrors: _tried,
                  onColor: (value) => setState(() => _color = value),
                  onBrand: (value) => setState(() => _brand = value),
                ),
                const SizedBox(height: 18),
                _Field(label: l.plateNumber, hint: l.plateHint, controller: _plate, caps: true),
              ],
            ),
          ),
          const SizedBox(height: 14),
          AgencyCodeCard(
            showErrors: _tried,
            onChanged: ({required typed, confirmed}) => setState(() {
              _agencyTyped = typed;
              _agency = confirmed;
              _error = null;
            }),
          ),
          const SizedBox(height: 14),
          GlassCard(
            radius: 26,
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(l.guarantor, style: TaraText.cardTitle.copyWith(color: c.textPrimary)),
                const SizedBox(height: 4),
                Text(l.guarantorHelp, style: TaraText.small.copyWith(color: c.textTertiary)),
                const SizedBox(height: 14),
                _Field(
                  label: l.guarantorName,
                  controller: _guarantorName,
                  error: _tried && _guarantorStarted && !_name(_guarantorName) ? l.requiredField : null,
                ),
                const SizedBox(height: 14),
                _phoneField(
                  l.guarantorPhone,
                  _guarantorPhone,
                  error: phoneError(_guarantorPhone, started: _guarantorStarted),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          GlassCard(
            radius: 26,
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(l.emergencyContact, style: TaraText.cardTitle.copyWith(color: c.textPrimary)),
                const SizedBox(height: 10),
                InfoNote(text: l.emergencyHelp, icon: TaraIcons.shield),
                const SizedBox(height: 14),
                _Field(
                  label: l.emergencyName,
                  controller: _contactName,
                  error: _tried && _contactStarted && !_name(_contactName) ? l.requiredField : null,
                ),
                const SizedBox(height: 14),
                _phoneField(
                  l.emergencyPhone,
                  _contactPhone,
                  error: phoneError(_contactPhone, started: _contactStarted),
                ),
              ],
            ),
          ),
        ],
        footer: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_error != null) ...[ErrorLine(_error!), const SizedBox(height: 10)],
            PrimaryButton(label: l.continueLabel, icon: TaraIcons.arrowRight, loading: _saving, onPressed: _submit),
          ],
        ),
      ),
    );
  }
}

class _Field extends StatelessWidget {
  const _Field({
    required this.label,
    required this.controller,
    this.hint,
    this.error,
    this.autofill,
    this.caps = false,
  });

  final String label;
  final TextEditingController controller;
  final String? hint;
  final String? error;
  final String? autofill;
  final bool caps;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TaraTextField(
          label: label,
          hint: hint,
          controller: controller,
          textInputAction: TextInputAction.next,
          autofillHints: autofill == null ? null : [autofill!],
          textCapitalization: caps ? TextCapitalization.characters : TextCapitalization.words,
        ),
        if (error != null) ...[const SizedBox(height: 6), ErrorLine(error!)],
      ],
    );
  }
}
