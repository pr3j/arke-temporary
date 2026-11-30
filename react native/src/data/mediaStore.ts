// src/data/mediaStore.ts
//
// Owns everything that touches the filesystem for photos: compressing on
// the way in (mirroring web's useCompression.ts's "mobile" branch exactly
// — see the resize/quality numbers below), reading/writing/deleting files,
// and the base64 <-> file bridging src/data/arkeRepository.ts needs for
// .zip export/import. Direct RN counterpart of
// arke_flutter/lib/data/media_store.dart — same numbers, same fallback
// chain, same mime-subtype-is-the-single-source-of-truth reasoning (see
// that file's header, and ARCHITECTURE.md's "Photos: local files, not
// base64" section, for the full explanation).
//
// All paths handled by this module outside of the *Uri methods are
// relative to the media directory
// (FileSystem.documentDirectory + 'media/'), and that's what gets stored
// in Memory.photoPath / Reply.imagePaths etc. — never an absolute path or
// a raw `file://` URI, since the app's document directory's actual
// on-device location can change between OS versions/reinstalls.

import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { Image } from 'react-native';

// Same numbers as web's useCompression.ts "mobile" branch — this app only
// ever runs as a mobile client, so there's no desktop/mobile branch to
// pick between here (matches Flutter's media_store.dart exactly).
const MASTER_MAX_PX = 800;
const MASTER_QUALITY = 0.7; // expo-image-manipulator wants 0-1, not 0-100
const THUMB_MAX_PX = 300;
const THUMB_QUALITY = 0.7;

export interface CompressedPaths {
  photoPath: string; // relative
  thumbnailPath: string; // relative
}

const MEDIA_DIR = `${FileSystem.documentDirectory}media/`;

async function ensureMediaDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(MEDIA_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(MEDIA_DIR, { intermediates: true });
  }
}

function absoluteUri(relativePath: string): string {
  return `${MEDIA_DIR}${relativePath}`;
}

function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

/** Longest-edge resize target, aspect ratio preserved, never upscaled —
 * byte-for-byte the same rule as web's drawAndExport(). */
function targetSize(width: number, height: number, maxPx: number): { width: number; height: number } {
  if (width <= maxPx && height <= maxPx) return { width, height };
  if (width > height) return { width: maxPx, height: Math.round((height * maxPx) / width) };
  return { width: Math.round((width * maxPx) / height), height: maxPx };
}

interface CompressResult {
  uri: string;
  extension: string; // no leading dot, e.g. 'webp', 'jpg'
}

/** WebP first (matches web's "try WebP, fall back to JPEG"), falling back
 * to JPEG if the platform's encoder can't produce WebP (expo-image-
 * manipulator's WebP save support is inconsistent on iOS as of writing —
 * needs verifying once this can actually run, same open question Flutter's
 * media_store.dart flags for flutter_image_compress). Falls back to just
 * copying the original file if manipulation fails outright, so a bad/
 * unsupported image never blocks the memory from saving at all.
 *
 * Returns which format was actually used alongside the file — the caller
 * needs this to name the file with a matching extension. Getting this
 * wrong (e.g. always assuming .webp) would silently mislabel JPEG-fallback
 * files, which then reports the wrong mime type on export and breaks
 * re-import — this is the exact bug that was caught and fixed in Flutter's
 * version; ported here already fixed rather than reintroduced. */
async function compress(sourceUri: string, maxPx: number, quality: number): Promise<CompressResult> {
  const { width, height } = await getImageSize(sourceUri);
  const size = targetSize(width, height, maxPx);
  const actions: ImageManipulator.Action[] = [{ resize: size }];

  try {
    const webp = await ImageManipulator.manipulateAsync(sourceUri, actions, {
      compress: quality,
      format: ImageManipulator.SaveFormat.WEBP,
    });
    return { uri: webp.uri, extension: 'webp' };
  } catch {
    // fall through to JPEG
  }
  try {
    const jpeg = await ImageManipulator.manipulateAsync(sourceUri, actions, {
      compress: quality,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    return { uri: jpeg.uri, extension: 'jpg' };
  } catch {
    // fall through to raw copy
  }
  const sourceExt = (sourceUri.split('.').pop() || 'jpg').toLowerCase();
  return { uri: sourceUri, extension: sourceExt };
}

export const MediaStore = {
  /** Compresses [sourceUri] (from expo-image-picker) into a full-size
   * "master" and a thumbnail, writes both under the media directory, and
   * returns their relative paths. [idPrefix] should be unique per
   * memory/reply-image so files never collide — e.g. `${memory.id}_photo`
   * or `${memory.id}_reply_${reply.id}_${index}`, matching the naming
   * scheme used inside an exported .zip's images/ folder. */
  async compressAndSave(sourceUri: string, idPrefix: string): Promise<CompressedPaths> {
    await ensureMediaDir();

    const master = await compress(sourceUri, MASTER_MAX_PX, MASTER_QUALITY);
    const photoPath = `${idPrefix}_photo.${master.extension}`;
    await FileSystem.copyAsync({ from: master.uri, to: absoluteUri(photoPath) });

    const thumb = await compress(sourceUri, THUMB_MAX_PX, THUMB_QUALITY);
    const thumbnailPath = `${idPrefix}_thumb.${thumb.extension}`;
    await FileSystem.copyAsync({ from: thumb.uri, to: absoluteUri(thumbnailPath) });

    return { photoPath, thumbnailPath };
  },

  /** Absolute `file://` URI for a relative path — what `<Image source={{uri}}>`
   * / `expo-image`'s `<Image>` actually need. Unlike Flutter's `fileFor`
   * (which returns a `File` handle), RN's `Image` components just want the
   * URI string directly, so there's no separate handle type here. */
  uriFor(relativePath: string): string {
    return absoluteUri(relativePath);
  },

  async deleteFile(relativePath: string): Promise<void> {
    await FileSystem.deleteAsync(absoluteUri(relativePath), { idempotent: true });
  },

  // ── Archive export/import bridging ────────────────────────────────────
  // See ARCHITECTURE.md — web's memories.json embeds images as base64 data
  // URLs; this app stores real files. These are the only place that
  // translation happens (mirrors media_store.dart's toBase64DataUrl /
  // mimeSubtypeFor / importFromDataUrl / importFileFromBytes exactly).

  /** Reads a local file and returns it as a `data:image/...;base64,...`
   * URL, for building a web-compatible memories.json on export. */
  async toBase64DataUrl(relativePath: string): Promise<string> {
    const base64 = await FileSystem.readAsStringAsync(absoluteUri(relativePath), {
      encoding: FileSystem.EncodingType.Base64,
    });
    return `data:image/${this.mimeSubtypeFor(relativePath)};base64,${base64}`;
  },

  /** The mime subtype for a given file path — 'jpg' normalizes to 'jpeg'
   * (the only valid image/* mime subtype for that format; there's no
   * "image/jpg"), everything else passes through unchanged. Single source
   * of truth both toBase64DataUrl's mime string and arkeRepository.ts's
   * exported images/ filename extension are built from, so a file's
   * extension inside a .zip always matches the mime type embedded for it
   * in that same zip's memories.json. */
  mimeSubtypeFor(relativePath: string): string {
    const ext = (relativePath.split('.').pop() || '').toLowerCase();
    return ext === 'jpg' ? 'jpeg' : ext;
  },

  /** Decodes a `data:image/...;base64,...` URL from an imported
   * memories.json and writes it to [relativePath] under the media dir.
   * Only used as a fallback when the zip's images/ folder is missing the
   * matching file — copying the file directly (via react-native-zip-
   * archive's extraction) is preferred when available, since it skips a
   * base64 decode. */
  async importFromDataUrl(dataUrl: string, relativePath: string): Promise<void> {
    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex === -1) throw new Error('Not a data URL');
    await ensureMediaDir();
    await FileSystem.writeAsStringAsync(absoluteUri(relativePath), dataUrl.substring(commaIndex + 1), {
      encoding: FileSystem.EncodingType.Base64,
    });
  },

  /** Copies a file already extracted from a zip (by path on disk) straight
   * to [relativePath] under the media dir. */
  async importFileFromPath(extractedAbsolutePath: string, relativePath: string): Promise<void> {
    await ensureMediaDir();
    await FileSystem.copyAsync({ from: extractedAbsolutePath, to: absoluteUri(relativePath) });
  },

  mediaDir: MEDIA_DIR,
};
