// src/models/types.ts
//
// Mirrors web/src/types/index.ts. One deliberate difference, same one
// Flutter's models make (see arke_flutter/lib/models/reply.dart's header
// for the full reasoning, copied here since it applies identically): web
// stores photos/reply-images as base64 data URLs, fine for a localStorage
// blob in a browser. Both mobile ports instead store `photoPath` /
// `thumbnailPath` / `imagePaths` as relative paths under the app's local
// media directory — real files on disk, cheap to list, only read when an
// image is actually displayed, instead of megabytes of base64 text parsed
// out of a JSON index on every launch.
//
// The translation between this local shape and the web-compatible
// base64-embedded .arke archive format lives in src/data/arkeRepository.ts
// (toArchiveJson/fromArchiveJson), not here — these types stay pure data
// with no filesystem dependency, same split Flutter's models/ vs
// data/arke_repository.dart keeps.

export type Mood = string;

export interface MoodDefinition {
  value: Mood;
  label: string;
  color: string; // hex, e.g. '#4a6fa5'
  emoji: string;
  isCustom: boolean;
}

/** Same five defaults, same order, same hex values as web's DEFAULT_MOODS
 * and Flutter's kDefaultMoods — a mood picked on any platform looks
 * identical on the others, and archives round-trip without translation. */
export const DEFAULT_MOODS: MoodDefinition[] = [
  { value: 'melancholy', label: 'Melancholy', color: '#4a6fa5', emoji: '🌧', isCustom: false },
  { value: 'quiet-joy', label: 'Quiet Joy', color: '#6bc577', emoji: '🌿', isCustom: false },
  { value: 'golden-hour', label: 'Golden Hour', color: '#d4a53c', emoji: '🌅', isCustom: false },
  { value: 'lonely-machine', label: 'Lonely Machine', color: '#9999bb', emoji: '🤖', isCustom: false },
  { value: 'forgotten-detail', label: 'Forgotten Detail', color: '#c57bb5', emoji: '🔮', isCustom: false },
];

export type LinkType = 'youtube' | 'vimeo' | 'image' | 'video' | 'link';

export interface LinkPreview {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
  type: LinkType;
  embedId?: string;
}

export interface MemoryLocation {
  name: string;
  lat: number;
  lng: number;
}

export interface Reply {
  id: string;
  content: string; // HTML-lite: newlines as <br/>, same as web
  timestamp: string; // ISO 8601 — stored/transmitted as string, parsed to Date only where displayed
  layer: number;
  parentReplyId?: string;
  imagePaths: string[]; // relative paths — see file header
  links: LinkPreview[];
}

export interface Memory {
  id: string;
  photoPath: string; // relative path — see file header
  thumbnailPath: string; // relative path — see file header
  story: string; // HTML-lite: newlines as <br/>, sanitized on display
  mood: Mood;
  location?: MemoryLocation;
  replies: Reply[];
  dateAdded: string; // ISO 8601
  timesViewed: number;
  lastViewed?: string; // ISO 8601
}

/** The wire format used inside an exported `.arke`/`.zip` archive's
 * `memories.json` — matches web's `Archive` type and what Flutter's
 * ArkERepository.exportArchiveAsZip produces byte-for-byte (same keys,
 * same nesting, images embedded as base64 data URLs under `photoUrl` /
 * `thumbnailUrl` / `images`, not the local-path fields above). Kept as a
 * distinct type from `Memory`/`Reply` so it's never accidentally used as
 * the in-app shape — see src/data/arkeRepository.ts for the translation
 * both directions. */
export interface ArchiveReply {
  id: string;
  content: string;
  timestamp: string;
  layer: number;
  parentReplyId?: string;
  images: string[]; // base64 data URLs
  links: LinkPreview[];
}

export interface ArchiveMemory {
  id: string;
  photoUrl: string; // base64 data URL
  thumbnailUrl: string; // base64 data URL
  story: string;
  mood: Mood;
  location?: MemoryLocation;
  replies: ArchiveReply[];
  dateAdded: string;
  timesViewed: number;
  lastViewed?: string;
}

export interface Archive {
  version: string;
  memories: ArchiveMemory[];
  createdAt: string;
  updatedAt: string;
}

export const ARCHIVE_VERSION = '1.0.0';
