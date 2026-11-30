// src/__tests__/lifeReviewMath.test.ts
//
// Real behavioral tests for the landing scene's phase math — the one part
// of this whole rebuild most likely to have a subtle off-by-one or
// boundary bug that neither `tsc` nor a hand-review would catch (an
// animation curve can be perfectly well-typed and still be visually
// wrong). These check the exact phase boundaries against the values
// worked out by hand from life_review_scene.dart's original numbers, not
// just "does it run."

import { easeInOutCubic, easeInCubic, easeOutCubic, opacityFactor, pullBack, radiusFactor } from '../utils/lifeReviewMath';

const CLOSE = (a: number, b: number, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe('easing curves', () => {
  it('easeOutCubic maps 0->0 and 1->1', () => {
    CLOSE(easeOutCubic(0), 0);
    CLOSE(easeOutCubic(1), 1);
  });

  it('easeInCubic maps 0->0 and 1->1', () => {
    CLOSE(easeInCubic(0), 0);
    CLOSE(easeInCubic(1), 1);
  });

  it('easeInOutCubic is symmetric around 0.5', () => {
    CLOSE(easeInOutCubic(0), 0);
    CLOSE(easeInOutCubic(0.5), 0.5);
    CLOSE(easeInOutCubic(1), 1);
  });
});

describe('radiusFactor — no offset, no age bias', () => {
  const rf = (t: number) => radiusFactor(0, 0, t);

  it('is 0 before the bloom starts (lt < 0.06)', () => {
    CLOSE(rf(0), 0);
    CLOSE(rf(0.05), 0);
  });

  it('ramps from 0 to 1 across the bloom window (0.06–0.40)', () => {
    CLOSE(rf(0.06), 0);
    const mid = rf(0.23); // exact midpoint of the bloom span
    expect(mid).toBeGreaterThan(0.4);
    expect(mid).toBeLessThan(1);
    CLOSE(mid, easeOutCubic(0.5));
  });

  it('holds at 1 for the full hold window (0.40–0.60), continuous at both edges', () => {
    CLOSE(rf(0.4), 1); // continuous with the end of bloom
    CLOSE(rf(0.5), 1);
    CLOSE(rf(0.6), 1); // continuous with the start of collapse
  });

  it('decays from 1 to 0 across the collapse window (0.60–0.94)', () => {
    const mid = rf(0.77); // exact midpoint of the collapse span
    expect(mid).toBeGreaterThan(0.4);
    expect(mid).toBeLessThan(1);
    CLOSE(mid, 1 - easeInCubic(0.5));
  });

  it('is 0 after the collapse finishes (lt >= 0.94), continuous with the start', () => {
    CLOSE(rf(0.94), 0);
    CLOSE(rf(0.99), 0);
  });

  it('wraps cleanly at t=1 back to the start of a new cycle', () => {
    CLOSE(rf(1.0), rf(0.0));
  });
});

describe('radiusFactor — phaseOffset staggers timing', () => {
  it('a mote with phaseOffset=0.5 blooms half a cycle later', () => {
    // Equivalent local progress to the un-offset mote's t=0.23 (mid-bloom)
    // is t=0.23-0.5 (mod 1) = 0.73 for a mote offset by +0.5.
    const offsetMid = radiusFactor(0.5, 0, 0.73);
    const baseMid = radiusFactor(0, 0, 0.23);
    CLOSE(offsetMid, baseMid);
  });
});

describe('radiusFactor — ageBias shifts collapse timing', () => {
  it('positive ageBias delays collapse start slightly (still holding at 1 past the base 0.60)', () => {
    const delayed = radiusFactor(0, 1, 0.61); // ageBias=+1 -> collapseShift=+0.035
    CLOSE(delayed, 1);
  });

  it('negative ageBias starts collapse slightly earlier than the base 0.60', () => {
    const early = radiusFactor(0, -1, 0.6); // ageBias=-1 -> collapseShift=-0.035, collapse already underway by lt=0.60
    expect(early).toBeLessThan(1);
  });
});

describe('opacityFactor', () => {
  it('is 0 when radiusFactor is 0, 1 when radiusFactor is 1', () => {
    CLOSE(opacityFactor(0), 0);
    CLOSE(opacityFactor(1), 1);
  });

  it('tracks a further-eased version of radiusFactor, not a linear passthrough', () => {
    // easeInOutCubic(0.875) != 0.875 — confirms this isn't accidentally a no-op.
    expect(opacityFactor(0.875)).not.toBeCloseTo(0.875, 2);
  });
});

describe('pullBack — the "camera pulls backward" breathing', () => {
  it('is at its minimum (most intimate) at the very start and end of the cycle', () => {
    CLOSE(pullBack(0), 0.86, 1e-4);
    CLOSE(pullBack(1), 0.86, 1e-4);
  });

  it('is at its maximum (most cosmic/spread-out) at the cycle midpoint', () => {
    CLOSE(pullBack(0.5), 1.16, 1e-4);
  });

  it('never leaves the intended 0.86–1.16 envelope across a full cycle', () => {
    for (let t = 0; t <= 1; t += 0.01) {
      const v = pullBack(t);
      expect(v).toBeGreaterThanOrEqual(0.86 - 1e-9);
      expect(v).toBeLessThanOrEqual(1.16 + 1e-9);
    }
  });
});
