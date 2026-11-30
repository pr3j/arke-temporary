// src/__tests__/fetchOG.test.ts
//
// fetchOG's title/image/description extraction is hand-rolled regex
// parsing over arbitrary HTML (no DOM parser dependency, by design — see
// linkUtils.ts's header) — exactly the kind of code where "it worked on
// the one page I tried" during review isn't the same as "it works." These
// mock `fetch` and feed it realistic HTML fragments (attribute order
// varies site to site, which is why there are two og:image/description
// regex variants each) rather than exercising the network exception this
// function represents.

import { fetchOG } from '../utils/linkUtils';

function mockFetchOnce(contents: string) {
  global.fetch = jest.fn().mockResolvedValue({
    json: async () => ({ contents }),
  }) as unknown as typeof fetch;
}

describe('fetchOG', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('extracts title, og:image, and description when property comes before content', () => {
    mockFetchOnce(`
      <html><head>
        <title>Example Article — Some Site</title>
        <meta property="og:image" content="https://example.com/cover.jpg" />
        <meta name="description" content="A short summary of the article." />
      </head></html>
    `);

    return fetchOG('https://example.com/article').then((result) => {
      expect(result.title).toBe('Example Article — Some Site');
      expect(result.image).toBe('https://example.com/cover.jpg');
      expect(result.description).toBe('A short summary of the article.');
      expect(result.siteName).toBe('example.com');
      expect(result.type).toBe('link');
    });
  });

  it('extracts og:image and og:description when content comes before the property (attribute order variant)', () => {
    mockFetchOnce(`
      <html><head>
        <title>Reordered Attrs</title>
        <meta content="https://example.com/other-cover.png" property="og:image" />
        <meta content="Reordered description text." property="og:description" />
      </head></html>
    `);

    return fetchOG('https://example.com/reordered').then((result) => {
      expect(result.image).toBe('https://example.com/other-cover.png');
      expect(result.description).toBe('Reordered description text.');
    });
  });

  it('falls back to just the title (as url) when no og:image/description tags are present', () => {
    mockFetchOnce(`<html><head><title>Bare Page</title></head></html>`);

    return fetchOG('https://example.com/bare').then((result) => {
      expect(result.title).toBe('Bare Page');
      expect(result.image).toBeUndefined();
      expect(result.description).toBeUndefined();
    });
  });

  it('strips "www." from the site name', () => {
    mockFetchOnce(`<html><head><title>T</title></head></html>`);
    return fetchOG('https://www.example.com/page').then((result) => {
      expect(result.siteName).toBe('example.com');
    });
  });

  it('falls back gracefully to just the hostname when the fetch itself fails', () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network down')) as unknown as typeof fetch;
    return fetchOG('https://example.com/unreachable').then((result) => {
      expect(result.title).toBe('example.com');
      expect(result.type).toBe('link');
      expect(result.image).toBeUndefined();
    });
  });

  it('falls back gracefully when the response body is not valid JSON', () => {
    global.fetch = jest.fn().mockResolvedValue({
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    }) as unknown as typeof fetch;
    return fetchOG('https://example.com/broken').then((result) => {
      expect(result.title).toBe('example.com');
    });
  });
});
