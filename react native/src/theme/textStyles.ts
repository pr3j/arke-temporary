// src/theme/textStyles.ts
//
// Mirrors arke_flutter/lib/theme/app_text_styles.dart. Web uses the system
// monospace stack everywhere (no custom font loaded — see .font-mono in
// src/index.css): ui-monospace, "SF Mono", "Cascadia Mono", "Roboto Mono",
// "Source Code Pro", Menlo, Consolas, monospace. React Native's
// `fontFamily` takes a single name, not a fallback list (unlike CSS or
// Flutter's `fontFamilyFallback`), so this picks the best single system
// monospace face per platform instead: 'Menlo' on iOS (matches Safari's
// resolution of that same CSS stack), 'monospace' on Android (a real
// generic alias there, unlike iOS).
//
// Deliberately not bundling a custom font here either, for the same reason
// Flutter's version gives: the original loads no custom font at all, so
// adding one would be a fidelity regression, not an improvement.

import { Platform, TextStyle } from 'react-native';
import { AppColors } from './colors';

export const monoFontFamily = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

interface MonoOptions {
  fontSize?: number;
  color?: string;
  weight?: TextStyle['fontWeight'];
  letterSpacing?: number;
  lineHeight?: number; // absolute px, matches how RN's lineHeight works (unlike CSS's unitless multiplier)
}

export function mono({ fontSize = 13, color = AppColors.white70, weight = 'normal', letterSpacing, lineHeight }: MonoOptions = {}): TextStyle {
  return {
    fontFamily: monoFontFamily,
    fontSize,
    color,
    fontWeight: weight,
    letterSpacing,
    lineHeight,
  };
}

// A few recurring shapes pulled straight from repeated className patterns
// in the web app (e.g. "font-mono text-xs tracking-widest text-white/50"
// shows up verbatim across MenuDrawer, the About modal header, etc.) —
// same set Flutter's AppTextStyles defines.

export const AppTextStyles = {
  mono,
  label: (): TextStyle => mono({ fontSize: 10, color: AppColors.white30, letterSpacing: 1.2 }),
  body: (): TextStyle => mono({ fontSize: 13, color: AppColors.white65, lineHeight: 13 * 1.5 }),
  storyText: (): TextStyle => mono({ fontSize: 15, color: AppColors.white75, lineHeight: 15 * 1.6 }),
  title: (): TextStyle => mono({ fontSize: 12, color: AppColors.white50, letterSpacing: 2 }),
  button: (): TextStyle => mono({ fontSize: 12, color: AppColors.white80, weight: '500' }),
};
