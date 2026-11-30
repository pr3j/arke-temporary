// src/__tests__/linkUtils.test.ts
//
// Real tests for detectLink() against actual sample URLs — the kind of
// regex-classification code where a working "happy path" review can miss
// a real-world variant (a youtu.be short link, a query string after an
// image extension, a Vimeo URL with extra path segments).

import { detectLink } from '../utils/linkUtils';

describe('detectLink — YouTube', () => {
  it('recognizes a standard watch URL and extracts the video id', () => {
    const link = detectLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(link.type).toBe('youtube');
    expect(link.embedId).toBe('dQw4w9WgXcQ');
  });

  it('recognizes a youtu.be short link', () => {
    const link = detectLink('https://youtu.be/dQw4w9WgXcQ');
    expect(link.type).toBe('youtube');
    expect(link.embedId).toBe('dQw4w9WgXcQ');
  });

  it('recognizes a watch URL with extra query params after v=', () => {
    const link = detectLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
    expect(link.type).toBe('youtube');
    expect(link.embedId).toBe('dQw4w9WgXcQ');
  });
});

describe('detectLink — Vimeo', () => {
  it('recognizes a standard Vimeo URL and extracts the numeric id', () => {
    const link = detectLink('https://vimeo.com/76979871');
    expect(link.type).toBe('vimeo');
    expect(link.embedId).toBe('76979871');
  });
});

describe('detectLink — direct media links', () => {
  it.each(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'])('recognizes a %s URL as an image', (ext) => {
    expect(detectLink(`https://example.com/photo${ext}`).type).toBe('image');
  });

  it('recognizes an image URL even with a query string after the extension', () => {
    expect(detectLink('https://example.com/photo.jpg?w=800&h=600').type).toBe('image');
  });

  it.each(['.mp4', '.webm', '.ogg', '.mov'])('recognizes a %s URL as a video', (ext) => {
    expect(detectLink(`https://example.com/clip${ext}`).type).toBe('video');
  });
});

describe('detectLink — generic links', () => {
  it('falls back to "link" for an ordinary article URL', () => {
    const link = detectLink('https://example.com/blog/some-article');
    expect(link.type).toBe('link');
    expect(link.embedId).toBeUndefined();
  });

  it('does not misclassify a generic URL that merely contains "youtube" as text', () => {
    // Regression guard: a naive substring check (rather than the actual
    // regex anchored to youtube.com/youtu.be) could wrongly match this.
    const link = detectLink('https://example.com/articles/why-i-quit-youtube');
    expect(link.type).toBe('link');
  });
});
