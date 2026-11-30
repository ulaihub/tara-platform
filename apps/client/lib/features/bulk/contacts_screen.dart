import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/phone/phone_format.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/title_bar.dart';
import 'package:tara_ui/motion/effects.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../core/api/client_models.dart';
import '../../l10n/app_localizations.dart';
import '../order/recipient_step.dart';
import 'bulk_draft.dart';
import 'phone_contacts.dart';

enum _Access { unknown, loading, granted, denied }

/// Envoi en masse · choisir des clients : vos clients (adresse déjà connue) et les contacts
/// du téléphone, à cocher. Seuls les clients cochés quittent le téléphone.
class ContactsScreen extends ConsumerStatefulWidget {
  const ContactsScreen({super.key, required this.room, required this.already});

  /// Places encore libres dans la liste.
  final int room;

  /// Numéros déjà dans la liste : ils ne sont pas reproposés.
  final Set<String> already;

  @override
  ConsumerState<ContactsScreen> createState() => _ContactsScreenState();
}

class _ContactsScreenState extends ConsumerState<ContactsScreen> {
  static const _blobs = [BlobSpec(alignment: Alignment(1.25, -1.05), size: 240, colors: BlobSpec.brand, blur: 70)];

  /// Au plus ce nombre de contacts affichés : la recherche affine.
  static const _shown = 200;

  final _search = TextEditingController();
  final _selected = <String, BulkLine>{};
  _Access _access = _Access.unknown;
  List<PhoneContact> _contacts = const [];

  @override
  void initState() {
    super.initState();
    _search.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _loadContacts() async {
    final contacts = ref.read(phoneContactsProvider);
    setState(() => _access = _Access.loading);
    try {
      if (!await contacts.request()) {
        if (mounted) setState(() => _access = _Access.denied);
        return;
      }
      final list = await contacts.mobiles();
      if (mounted) {
        setState(() {
          _contacts = list;
          _access = _Access.granted;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _access = _Access.denied);
    }
  }

  String _national(String phone) => digitsOf(phone).replaceFirst(RegExp('^237'), '');

  bool _matches(String name, String phone) {
    final query = _search.text.trim().toLowerCase();
    if (query.isEmpty) return true;
    final digits = digitsOf(query);
    return name.toLowerCase().contains(query) || (digits.isNotEmpty && phone.contains(digits));
  }

  void _toggle(String phone, BulkLine Function() line, bool on) {
    setState(() {
      if (on) {
        if (_selected.length < widget.room) _selected[phone] = line();
      } else {
        _selected.remove(phone);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final recipients = ref.watch(recipientsProvider).value ?? const <Recipient>[];
    final knownPhones = {for (final r in recipients) _national(r.phone)};
    final known = [
      for (final r in recipients)
        if (!widget.already.contains(_national(r.phone)) && _matches(r.name, _national(r.phone))) r,
    ];
    final contacts = [
      for (final contact in _contacts)
        if (!widget.already.contains(contact.phone) &&
            !knownPhones.contains(contact.phone) &&
            _matches(contact.name, contact.phone))
          contact,
    ];
    final full = _selected.length >= widget.room;

    Widget check(String phone, String name, String detail, BulkLine Function() line) {
      final on = _selected.containsKey(phone);
      return Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: _CheckCard(
          value: on,
          name: name,
          detail: detail,
          onChanged: on || !full ? (value) => _toggle(phone, line, value) : null,
        ),
      );
    }

    Widget section(String title) => Padding(
      padding: const EdgeInsets.only(top: 12, bottom: 8),
      child: Text(
        title.toUpperCase(),
        style: TaraText.smallStrong.copyWith(color: c.accentText, fontWeight: FontWeight.w800, letterSpacing: .7),
      ),
    );

    return TaraScreen(
      blobs: _blobs,
      safeBottom: false,
      child: Column(
        children: [
          TitleBar(
            title: l.contactsTitle,
            subtitle: l.contactsSubtitle,
            backLabel: l.back,
            onBack: () => Navigator.of(context).pop(),
          ),
          Expanded(
            child: ScrollWithFooter(
              horizontal: 20,
              top: 14,
              content: [
                BoxedField(
                  label: l.contactsSearchLabel,
                  hint: l.contactsSearch,
                  controller: _search,
                  textInputAction: TextInputAction.search,
                  trailing: TaraIcon(TaraIcons.search, size: 18, color: c.textSecondary),
                ),
                if (known.isNotEmpty) ...[
                  section(l.contactsKnown),
                  for (final r in known)
                    check(
                      _national(r.phone),
                      r.name,
                      [
                        r.lastAddress.neighborhood?.name ?? r.lastAddress.landmark,
                        l.contactsOrders(r.ordersCount),
                      ].join(' · '),
                      () => BulkLine(name: r.name, phone: _national(r.phone), dropoff: r.lastAddress),
                    ),
                ],
                section(l.contactsPhone),
                switch (_access) {
                  _Access.unknown => GlassCard(
                    radius: 20,
                    shadow: false,
                    padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(l.contactsAllowBody, style: TaraText.small.copyWith(color: c.textSecondary, height: 1.45)),
                        const SizedBox(height: 10),
                        GlassButton(
                          label: l.contactsAllow,
                          icon: TaraIcons.users,
                          color: c.accentText,
                          onPressed: () => unawaited(_loadContacts()),
                        ),
                      ],
                    ),
                  ),
                  _Access.loading => const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Center(child: GooLoader(compact: true)),
                  ),
                  _Access.denied => GlassCard(
                    radius: 20,
                    shadow: false,
                    padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(l.contactsDenied, style: TaraText.small.copyWith(color: c.textSecondary)),
                        const SizedBox(height: 8),
                        TaraLink(
                          label: l.contactsOpenSettings,
                          onPressed: () => unawaited(ref.read(phoneContactsProvider).openSettings()),
                        ),
                      ],
                    ),
                  ),
                  _Access.granted when contacts.isEmpty => Text(
                    l.contactsEmpty,
                    style: TaraText.small.copyWith(color: c.textTertiary),
                  ),
                  _Access.granted => Column(
                    children: [
                      for (final contact in contacts.take(_shown))
                        check(
                          contact.phone,
                          contact.name,
                          displayPhone(contact.phone),
                          () => BulkLine(name: contact.name, phone: contact.phone),
                        ),
                    ],
                  ),
                },
                const SizedBox(height: 4),
                Text(l.contactsNote, style: TaraText.small.copyWith(color: c.textTertiary, fontSize: 11, height: 1.5)),
              ],
              footer: PrimaryButton(
                label: l.bulkAddCount(_selected.length),
                height: 58,
                strong: true,
                onPressed: _selected.isEmpty ? null : () => Navigator.of(context).pop(_selected.values.toList()),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Un client à cocher, dans sa propre carte : case carrée (orange une fois cochée), nom,
/// détail ; le bord passe à l'orange quand il est coché.
class _CheckCard extends StatelessWidget {
  const _CheckCard({required this.value, required this.name, required this.detail, required this.onChanged});

  final bool value;
  final String name;
  final String detail;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Semantics(
      checked: value,
      enabled: onChanged != null,
      child: Opacity(
        opacity: onChanged == null ? .5 : 1,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onChanged == null
              ? null
              : () {
                  HapticFeedback.selectionClick();
                  onChanged!(!value);
                },
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            constraints: const BoxConstraints(minHeight: 54),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: c.glassStrong,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: value ? TaraBrand.focusBorder : c.glassBorder),
            ),
            child: Row(
              children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  width: 24,
                  height: 24,
                  decoration: BoxDecoration(
                    gradient: value ? TaraBrand.gradient : null,
                    borderRadius: BorderRadius.circular(8),
                    border: value ? null : Border.all(color: c.textPrimary.withValues(alpha: .3), width: 2),
                  ),
                  child: value
                      ? const Center(
                          child: TaraIcon(TaraIcons.check, size: 15, strokeWidth: 3, color: TaraBrand.onBrand),
                        )
                      : null,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        name,
                        style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                      ),
                      Text(detail, style: TaraText.small.copyWith(color: c.textSecondary)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
