// lib/screens/about_modal.dart
// Ported from App.tsx's AboutModal — same bottom-sheet-on-mobile styling,
// same credits, same three groups (developer / logo design / sponsored by).

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';

class _CreditGroup {
  final String labelKey;
  final List<(String name, String url)> links;
  const _CreditGroup(this.labelKey, this.links);
}

const _kCreditGroups = [
  _CreditGroup('app.about.developer', [
    ('github.com/mh3nj', 'https://github.com/mh3nj'),
    ('mh3n.com', 'https://mh3n.com'),
  ]),
  _CreditGroup('app.about.logoDesign', [('parsegan.com', 'https://parsegan.com')]),
  _CreditGroup('app.about.sponsoredBy', [('dahgan.com', 'https://dahgan.com')]),
];

class AboutModal extends StatelessWidget {
  final VoidCallback onClose;
  const AboutModal({super.key, required this.onClose});

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        GestureDetector(
          onTap: onClose,
          child: Container(color: AppColors.background.withOpacity(0.85)),
        ),
        Align(
          alignment: Alignment.bottomCenter,
          child: SafeArea(
            child: Container(
              margin: const EdgeInsets.symmetric(horizontal: 0),
              constraints: const BoxConstraints(maxWidth: 420),
              decoration: BoxDecoration(
                color: AppColors.surface,
                border: Border.all(color: AppColors.white10),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('app.about.title'.tr(), style: AppTextStyles.title),
                        Material(
                          color: AppColors.white05,
                          shape: const CircleBorder(),
                          child: InkWell(
                            onTap: onClose,
                            customBorder: const CircleBorder(),
                            child: SizedBox(
                              width: 28,
                              height: 28,
                              child: Center(child: Text('✕', style: AppTextStyles.mono(fontSize: 13, color: AppColors.white50))),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(height: 1, color: AppColors.white05),
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 32),
                    child: Column(
                      children: [
                        Container(
                          width: 56,
                          height: 56,
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: AppColors.white05,
                            border: Border.all(color: AppColors.white10),
                            borderRadius: BorderRadius.circular(18),
                          ),
                          child: Image.asset('assets/images/logo_mark.png', fit: BoxFit.contain),
                        ),
                        Text('ARK-E', style: AppTextStyles.mono(fontSize: 14, color: AppColors.white80, letterSpacing: 2)),
                        const SizedBox(height: 2),
                        Text('app.tagline'.tr(), style: AppTextStyles.mono(fontSize: 10, color: AppColors.white25)),
                      ],
                    ),
                  ),
                  Container(height: 1, color: AppColors.white05),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
                    child: Column(
                      children: [
                        for (final group in _kCreditGroups) ...[
                          _CreditRow(group: group),
                          if (group != _kCreditGroups.last) const SizedBox(height: 16),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _CreditRow extends StatelessWidget {
  final _CreditGroup group;
  const _CreditRow({required this.group});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          group.labelKey.tr().toUpperCase(),
          style: AppTextStyles.mono(fontSize: 10, color: AppColors.white30, letterSpacing: 1.2),
        ),
        Wrap(
          spacing: 8,
          children: [
            for (var i = 0; i < group.links.length; i++) ...[
              if (i > 0) Text('·', style: AppTextStyles.mono(fontSize: 12, color: AppColors.white15)),
              _LinkText(name: group.links[i].$1, url: group.links[i].$2),
            ],
          ],
        ),
      ],
    );
  }
}

class _LinkText extends StatelessWidget {
  final String name;
  final String url;
  const _LinkText({required this.name, required this.url});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
      child: Text(name, style: AppTextStyles.mono(fontSize: 12, color: AppColors.white70)),
    );
  }
}
