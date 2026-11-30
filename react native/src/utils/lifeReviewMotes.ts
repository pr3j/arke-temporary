// src/utils/lifeReviewMotes.ts
//
// Mote (particle) generation, ported from
// arke_flutter/lib/widgets/life_review_scene.dart's `_Mote`/
// `_generateMotes`/palette constants. Plain JS, not worklets — this runs
// once at mount (or when memoryCount/personalAccents change), building a
// static array of per-mote parameters that the animated math in
// lifeReviewMath.ts then reads every frame.

export interface Mote {
  angle: number; // radians, fixed orbital position
  orbitRadius: number; // fraction of the field's half-extent, 0..1
  size: number; // base glow radius in logical px
  color: string; // hex
  phaseOffset: number; // 0..1, staggers this mote's bloom/collapse timing
  driftSpeed: number; // slow independent rotation, gives parallax
  ageBias: number; // -1..1, nudges collapse-start earlier (older) or later
}

// Same weighting as web's addStarfield() (~70% white/warm-white, ~20% warm
// amber/gold, ~10% cool blue-violet) — see life_review_scene.dart's header
// for why this keeps the landing scene visually of a piece with the rest
// of the app's star/constellation imagery.
const WARM_PALETTE = ['#FDF6E3', '#F3D9A4', '#E8B968', '#D98E4A'];
const COOL_PALETTE = ['#8FA8D9', '#B98FD9'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateMotes(count: number, personalAccents: string[]): Mote[] {
  return Array.from({ length: count }, () => {
    const useCool = Math.random() < 0.08;
    const usePersonal = !useCool && personalAccents.length > 0 && Math.random() < 0.22;
    const color = useCool ? pick(COOL_PALETTE) : usePersonal ? pick(personalAccents) : pick(WARM_PALETTE);

    // Denser toward mid-radius, a handful reaching further out for
    // "cosmic scale" depth — mirrors the brief's near→far constellation.
    const radiusT = Math.pow(Math.random(), 0.6);

    return {
      angle: Math.random() * Math.PI * 2,
      orbitRadius: 0.22 + radiusT * 0.85,
      size: 1.4 + Math.pow(Math.random(), 2.2) * 3.4,
      color,
      phaseOffset: Math.random() * 0.05,
      driftSpeed: (Math.random() - 0.5) * 0.06,
      ageBias: (Math.random() - 0.5) * 2,
    };
  });
}

export interface Star {
  xFrac: number;
  yFrac: number;
  opacity: number;
}

export function generateStarfield(count: number): Star[] {
  return Array.from({ length: count }, () => ({
    xFrac: Math.random(),
    yFrac: Math.random(),
    opacity: 0.08 + Math.random() * 0.35,
  }));
}

/** More of the person's own memories on record → a slightly richer field,
 * capped well short of anywhere near a real per-frame cost problem —
 * same numbers as Flutter's `_countFor`. Purely cosmetic (nothing here
 * reads real memory content), but it means the archive visibly "grows"
 * the way the app's whole premise promises. */
export function moteCountFor(memoryCount: number): number {
  return Math.min(260, Math.max(90, 90 + memoryCount * 2));
}
