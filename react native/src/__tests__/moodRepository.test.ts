// src/__tests__/moodRepository.test.ts
import { slugify } from '../data/moodRepository';

describe('slugify', () => {
  it('lowercases and hyphenates a normal label', () => {
    expect(slugify('Quiet Joy')).toBe('quiet-joy');
  });

  it('collapses runs of non-alphanumeric characters into a single hyphen', () => {
    expect(slugify('Golden   Hour!!')).toBe('golden-hour');
  });

  it('trims leading/trailing hyphens produced by punctuation at the edges', () => {
    expect(slugify('  --Melancholy--  ')).toBe('melancholy');
  });

  it('falls back to a timestamp-based id when nothing alphanumeric survives', () => {
    const result = slugify('😀😀😀');
    expect(result).toMatch(/^mood-[a-z0-9]+$/);
  });

  it('preserves numbers', () => {
    expect(slugify('Level 2 Focus')).toBe('level-2-focus');
  });
});
