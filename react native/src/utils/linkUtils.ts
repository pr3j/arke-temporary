// src/utils/linkUtils.ts
//
// Ported from web/src/components/memory/MemoryView.tsx's detectLink()/
// fetchOG() — also mirrors arke_flutter/lib/utils/link_utils.dart, which
// ported the same source. fetchOG is the app's one documented network
// exception (see README's "data privacy" table and both ARCHITECTURE.md
// files) — it only runs for a generic (non-YouTube/Vimeo/image/video) link
// the user explicitly pastes, only for that one URL, through the same
// public CORS proxy the web app uses (api.allorigins.win). Nothing else in
// this app makes a network request.

import { LinkPreview, LinkType } from '../models/types';

const YOUTUBE_RE = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
const VIMEO_RE = /vimeo\.com\/(\d+)/;
const IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|svg)(\?.*)?$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov)(\?.*)?$/i;

/** Classifies a pasted URL the same way web's detectLink() does — checked
 * before any network request, so YouTube/Vimeo/image/video links never
 * trigger the OG fetch below. */
export function detectLink(url: string): LinkPreview {
  const yt = YOUTUBE_RE.exec(url);
  if (yt) return { url, type: 'youtube', embedId: yt[1] };
  const vm = VIMEO_RE.exec(url);
  if (vm) return { url, type: 'vimeo', embedId: vm[1] };
  if (IMAGE_EXT_RE.test(url)) return { url, type: 'image' };
  if (VIDEO_EXT_RE.test(url)) return { url, type: 'video' };
  return { url, type: 'link' };
}

function hostFor(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const TITLE_RE = /<title[^>]*>([^<]+)</i;
const OG_IMAGE_A_RE = /property="og:image"[^>]*content="([^"]+)"/i;
const OG_IMAGE_B_RE = /content="([^"]+)"[^>]*property="og:image"/i;
const DESC_A_RE = /name="description"[^>]*content="([^"]+)"/i;
const DESC_B_RE = /property="og:description"[^>]*content="([^"]+)"/i;
// Content-before-attribute variants, matching the pattern OG_IMAGE_B_RE
// already covers for images. Added after a unit test caught that the
// description extraction had no such fallback at all — DESC_A_RE/DESC_B_RE
// only handle name/property-before-content, so a page whose meta tag
// happens to write `content="..." name="description"` (a common enough
// attribute-order variant across different sites/CMSes) silently lost its
// description. Same underlying regex set is shared with web's fetchOG and
// Flutter's link_utils.dart — worth the same fix there too.
const DESC_C_RE = /content="([^"]+)"[^>]*name="description"/i;
const DESC_D_RE = /content="([^"]+)"[^>]*property="og:description"/i;

/** Fetches a generic link's title/description/preview image through
 * api.allorigins.win, same as web's fetchOG(). Falls back to just the
 * hostname on any failure (timeout, non-2xx, malformed URL) — a generic
 * link card is still useful with only that. */
export async function fetchOG(url: string): Promise<LinkPreview> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const proxied = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
    const res = await fetch(proxied, { signal: controller.signal });
    const decoded = (await res.json()) as { contents?: string };
    const html = decoded.contents ?? '';

    const title = TITLE_RE.exec(html)?.[1]?.trim();
    const image = OG_IMAGE_A_RE.exec(html)?.[1] ?? OG_IMAGE_B_RE.exec(html)?.[1];
    const description = DESC_A_RE.exec(html)?.[1] ?? DESC_B_RE.exec(html)?.[1] ?? DESC_C_RE.exec(html)?.[1] ?? DESC_D_RE.exec(html)?.[1];

    return { url, title: title ?? url, description, image, siteName: hostFor(url), type: 'link' as LinkType };
  } catch {
    return { url, title: hostFor(url), type: 'link' as LinkType };
  } finally {
    clearTimeout(timeout);
  }
}
