// lib/theme/app_text_styles.dart
//
// Web uses the system monospace stack everywhere (no custom font loaded —
// see .font-mono in src/index.css): ui-monospace, "SF Mono", "Cascadia
// Mono", "Roboto Mono", "Source Code Pro", Menlo, Consolas, monospace.
// Flutter doesn't have a single cross-platform "monospace" alias that maps
// to the same faces, so this uses fontFamilyFallback to walk the same list
// — SF Mono/Menlo will resolve on iOS, Roboto Mono-adjacent faces on
// Android, falling through to the platform's generic monospace.
//
// Deliberately not using google_fonts here: the original loads no custom
// font at all, so pulling one in would be a fidelity regression, not an
// improvement, and adds bundle weight for zero visual benefit.

import 'package:flutter/material.dart';
import 'app_colors.dart';

const List<String> _kMonoFallback = [
  'SF Mono',
  'Menlo',
  'Cascadia Mono',
  'Roboto Mono',
  'Source Code Pro',
  'Consolas',
  'monospace',
];

class AppTextStyles {
  AppTextStyles._();

  static TextStyle mono({
    double fontSize = 13,
    Color color = AppColors.white70,
    FontWeight weight = FontWeight.normal,
    double? letterSpacing,
    double? height,
  }) {
    return TextStyle(
      fontFamilyFallback: _kMonoFallback,
      fontSize: fontSize,
      color: color,
      fontWeight: weight,
      letterSpacing: letterSpacing,
      height: height,
    );
  }

  // A few recurring shapes pulled straight from repeated className patterns
  // in the web app (e.g. "font-mono text-xs tracking-widest text-white/50"
  // shows up verbatim across MenuDrawer, the About modal header, etc.)

  static TextStyle get label => mono(fontSize: 10, color: AppColors.white30, letterSpacing: 1.2);

  static TextStyle get body => mono(fontSize: 13, color: AppColors.white65, height: 1.5);

  static TextStyle get storyText => mono(fontSize: 15, color: AppColors.white75, height: 1.6);

  static TextStyle get title => mono(fontSize: 12, color: AppColors.white50, letterSpacing: 2);

  static TextStyle get button => mono(fontSize: 12, color: AppColors.white80, weight: FontWeight.w500);
}
