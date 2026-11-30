// src/utils/lifeReviewMath.ts
//
// Pure phase-math functions for the landing scene's ambient particle
// field, ported number-for-number from
// arke_flutter/lib/widgets/life_review_scene.dart's `_radiusFactor`/
// `_opacityFactor`/pull-back calculation — see that file's header for the
// full "why this exists" reasoning (a "life review" cinematic brief the
// user wrote, re-staged as an endless bloom → constellation → collapse
// loop). Kept in its own file, not inlined into the component, so both the
// math and the Skia-specific rendering can be reasoned about separately —
// and so a future device-testing pass can tweak timing/easing here without
// touching rendering code.
//
// Every function here is marked 'worklet' so it can run on the UI thread
// inside a Reanimated `useDerivedValue` — that's what lets ~100-260
// animated particles update every frame without touching the JS thread at
// all, the same way Flutter's version runs entirely inside paint().

export function easeOutCubic(t: number): number {
  'worklet';
  return 1 - Math.pow(1 - t, 3);
}

export function easeInCubic(t: number): number {
  'worklet';
  return t * t * t;
}

// Flutter's Curves.easeInOut is a Cubic(0.42, 0, 0.58, 1) bezier; this is
// the standard cubic-easeInOut polynomial approximation of the same
// shape — visually indistinguishable at this animation's scale (a slow
// multi-second particle fade), not worth a full bezier solver for.
export function easeInOutCubic(t: number): number {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function clamp01(v: number): number {
  'worklet';
  return Math.min(1, Math.max(0, v));
}

/** Per-mote local progress through bloom(0.06–0.40) → hold(0.40–0.60) →
 * collapse(0.60–0.94) → dark(0.94–1.06, wraps), each mote nudged by its
 * own phaseOffset/ageBias so fragments emerge and fade a little unevenly
 * — "some are only a few seconds, some last longer" — while still reading
 * as one unfolding wave, not scattered noise. */
export function radiusFactor(phaseOffset: number, ageBias: number, globalT: number): number {
  'worklet';
  const collapseShift = ageBias * 0.035;
  const lt = (globalT + phaseOffset) % 1.0;
  if (lt < 0.06) return 0.0;
  if (lt < 0.4) {
    const p = (lt - 0.06) / 0.34;
    return easeOutCubic(clamp01(p));
  }
  if (lt < 0.6 + collapseShift) return 1.0;
  if (lt < 0.94 + collapseShift) {
    const span = 0.34;
    const p = (lt - (0.6 + collapseShift)) / span;
    return 1.0 - easeInCubic(clamp01(p));
  }
  return 0.0;
}

/** Fades in/out slightly ahead of the radius animation so nothing pops
 * sharply into existence — matches "the point expands... the memory
 * suddenly dissolves" softness from the brief. */
export function opacityFactor(rFactor: number): number {
  'worklet';
  return easeInOutCubic(clamp01(rFactor));
}

/** Global "camera pulls backward" — the whole field breathes slightly
 * outward/inward across the cycle, intimate at bloom's start, most
 * spread-out (cosmic) at full hold, drawing back in as it collapses. */
export function pullBack(globalT: number): number {
  'worklet';
  return 0.86 + 0.3 * easeInOutCubic((Math.sin(globalT * 2 * Math.PI - Math.PI / 2) + 1) / 2);
}

/** Worklet-safe hex → rgba() string, so it can run inside a
 * `useDerivedValue` on the UI thread. Deliberately separate from
 * `theme/colors.ts`'s `colorWithOpacity` — that one isn't marked
 * 'worklet', and Reanimated's babel plugin only reliably worklet-izes
 * functions declared with the directive in their own module, not
 * arbitrary imported helpers referenced from inside a worklet. */
export function colorWithOpacityWorklet(hex: string, opacity: number): string {
  'worklet';
  const cleaned = hex.replace('#', '');
  const r = parseInt(cleaned.substring(0, 2), 16);
  const g = parseInt(cleaned.substring(2, 4), 16);
  const b = parseInt(cleaned.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${opacity})`;
}
