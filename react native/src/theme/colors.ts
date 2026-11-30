// src/theme/colors.ts
//
// Mirrors arke_flutter/lib/theme/app_colors.dart, which itself mirrors the
// web app's actual palette: black + white at varying opacity (Tailwind's
// bg-black/85, text-white/50, border-white/10, etc.) plus the five mood
// colors — no invented Material-style palette that isn't in the original.
// Same opacity steps as Flutter's AppColors, kept in sync deliberately so
// a value used on one mobile platform means the same thing on the other.

export const AppColors = {
  background: '#000000',

  /** Matches the modal/menu backdrop: `bg-black/85 backdrop-blur-md`. */
  scrim: 'rgba(0,0,0,0.85)',

  /** matches `bg-[#0a0a0a]` */
  surface: '#0a0a0a',

  white05: 'rgba(255,255,255,0.05)',
  white08: 'rgba(255,255,255,0.08)',
  white10: 'rgba(255,255,255,0.10)',
  white15: 'rgba(255,255,255,0.15)',
  white20: 'rgba(255,255,255,0.20)',
  white25: 'rgba(255,255,255,0.25)',
  white30: 'rgba(255,255,255,0.30)',
  white35: 'rgba(255,255,255,0.35)',
  white40: 'rgba(255,255,255,0.40)',
  white50: 'rgba(255,255,255,0.50)',
  white60: 'rgba(255,255,255,0.60)',
  white65: 'rgba(255,255,255,0.65)',
  white70: 'rgba(255,255,255,0.70)',
  white75: 'rgba(255,255,255,0.75)',
  white80: 'rgba(255,255,255,0.80)',
  white90: 'rgba(255,255,255,0.90)',

  // Toast / status colors (matching `ok`/`err` toast types in App.tsx).
  ok: '#6bc577', // reuses the "quiet joy" mood green
  err: '#e05d5d',
} as const;

/** Custom-mood color inputs are free-form `#rrggbb` hex, same as the web
 * app's `<input type="color">` and Flutter's `AppColors.fromHex`. Returns
 * an `rgba()` string so it composes with opacity the same way the
 * constants above do. */
export function colorWithOpacity(hex: string, opacity: number): string {
  const cleaned = hex.replace('#', '');
  const r = parseInt(cleaned.substring(0, 2), 16);
  const g = parseInt(cleaned.substring(2, 4), 16);
  const b = parseInt(cleaned.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${opacity})`;
}
