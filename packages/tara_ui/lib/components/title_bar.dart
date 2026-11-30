import 'package:flutter/widgets.dart';

import '../tara_colors.dart';
import '../tara_icons.dart';
import '../tara_typography.dart';
import 'buttons.dart';

/// En-tête des maquettes : bouton retour carré (44, coins 14), titre 18 et sous-titre 12
/// dessous, action facultative à droite (« Vider »).
class TitleBar extends StatelessWidget {
  const TitleBar({
    super.key,
    required this.title,
    required this.backLabel,
    required this.onBack,
    this.subtitle,
    this.backIcon = TaraIcons.chevronLeft,
    this.trailing,
  });

  final String title;
  final String? subtitle;
  final String backLabel;
  final VoidCallback? onBack;
  final TaraIconData backIcon;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
      child: Row(
        children: [
          GlassIconButton(icon: backIcon, label: backLabel, onPressed: onBack, size: 44, radius: 14),
          const SizedBox(width: 10),
          Expanded(
            child: MergeSemantics(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(
                    header: true,
                    child: Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TaraText.titlePanel.copyWith(color: c.textPrimary, fontSize: 18),
                    ),
                  ),
                  if (subtitle case final subtitle?)
                    Text(
                      subtitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TaraText.small.copyWith(color: c.textSecondary, height: 1.3),
                    ),
                ],
              ),
            ),
          ),
          if (trailing case final trailing?) ...[const SizedBox(width: 10), trailing],
        ],
      ),
    );
  }
}
