// lib/theme/app_colors.dart
//
// The web app doesn't really have a "palette" beyond black + white at
// varying opacity (Tailwind's bg-black/85, text-white/50, border-white/10,
// etc. throughout) plus the five mood colors. Reproducing that directly
// rather than inventing a broader Material-style palette that isn't there
// in the original.

import 'package:flutter/material.dart';

class AppColors {
  AppColors._();

  static const Color background = Colors.black;

  /// Matches the modal/menu backdrop: `bg-black/85 backdrop-blur-md`.
  static const Color scrim = Color(0xD9000000); // black @ 85%

  static const Color surface = Color(0xFF0A0A0A); // matches bg-[#0a0a0a]

  // White at the opacity steps actually used across the web app's className
  // strings (white/5, /8, /10, /15, /20, /25, /30, /40, /50, /60, /65, /70,
  // /75, /80, /90). Named by rounded percentage for readability at call
  // sites.
  static const Color white05 = Color(0x0DFFFFFF);
  static const Color white08 = Color(0x14FFFFFF);
  static const Color white10 = Color(0x1AFFFFFF);
  static const Color white15 = Color(0x26FFFFFF);
  static const Color white20 = Color(0x33FFFFFF);
  static const Color white25 = Color(0x40FFFFFF);
  static const Color white30 = Color(0x4DFFFFFF);
  static const Color white35 = Color(0x59FFFFFF);
  static const Color white40 = Color(0x66FFFFFF);
  static const Color white50 = Color(0x80FFFFFF);
  static const Color white60 = Color(0x99FFFFFF);
  static const Color white65 = Color(0xA6FFFFFF);
  static const Color white70 = Color(0xB3FFFFFF);
  static const Color white75 = Color(0xBFFFFFFF);
  static const Color white80 = Color(0xCCFFFFFF);
  static const Color white90 = Color(0xE5FFFFFF);

  // Toast / status colors (matching `ok`/`err` toast types in App.tsx).
  static const Color ok = Color(0xFF6BC577); // reuses the "quiet joy" mood green
  static const Color err = Color(0xFFE05D5D);

  /// Custom-mood color inputs are free-form hex from a `<input type="color">`
  /// equivalent; this parses a `#rrggbb` string the same way the web app's
  /// mood objects store color.
  static Color fromHex(String hex) {
    final cleaned = hex.replaceFirst('#', '');
    final value = int.parse(cleaned, radix: 16);
    return Color(0xFF000000 | value);
  }
}
