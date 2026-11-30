// src/__tests__/lifeReviewMotes.test.ts
import { moteCountFor } from '../utils/lifeReviewMotes';

describe('moteCountFor', () => {
  it('starts at 90 for an empty archive', () => {
    expect(moteCountFor(0)).toBe(90);
  });

  it('scales up by 2 motes per memory', () => {
    expect(moteCountFor(10)).toBe(110);
    expect(moteCountFor(50)).toBe(190);
  });

  it('caps at 260 for a large archive, never grows unbounded', () => {
    expect(moteCountFor(1000)).toBe(260);
    expect(moteCountFor(100)).toBe(260); // (90 + 100*2 = 290) would exceed the cap
  });

  it('never returns fewer than 90 even for a negative input', () => {
    expect(moteCountFor(-5)).toBe(90);
  });
});
