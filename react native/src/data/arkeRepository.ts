// src/data/arkeRepository.ts
//
// Pure data-access layer, ported from web's useArkE.ts (also mirrors
// arke_flutter/lib/data/arke_repository.dart, which ported the same
// source — read that file's header too, most of its reasoning applies
// here unchanged).
//
// One MMKV instance, one entry per memory, keyed by memory.id, value =
// JSON.stringify(Memory) (using local file paths — see
// src/models/types.ts's header). Two private functions
// (memoryToArchiveJson / memoryFromArchiveJson) handle translating to/from
// the web-compatible base64-embedded wire format only at export/import
// time — see ARCHITECTURE.md's "Photos: local files, not base64" section.
//
// One real difference from the Flutter port, not just a syntax one: Dart's
// `archive` package builds a zip from an in-memory byte model. RN's
// zip-archive libraries (react-native-zip-archive included) work on real
// directories/files on disk instead — so export here stages memories.json
// + an images/ folder in a temp directory first, then zips that directory,
// rather than assembling an Archive object in memory. Same end result
// (byte-identical memories.json structure, same images/ naming
// convention), different mechanics to get there.

import * as FileSystem from 'expo-file-system';
import { zip, unzip } from 'react-native-zip-archive';
import uuid from 'react-native-uuid';

import { Archive, ArchiveMemory, ArchiveReply, ARCHIVE_VERSION, LinkPreview, Memory, MemoryLocation, Reply } from '../models/types';
import { MediaStore } from './mediaStore';
import { MMKV } from 'react-native-mmkv';

const storage = new MMKV({ id: 'memories' });

function readMemory(id: string): Memory | null {
  const raw = storage.getString(id);
  return raw == null ? null : (JSON.parse(raw) as Memory);
}

function putMemory(m: Memory): void {
  storage.set(m.id, JSON.stringify(m));
}

// ── Load ───────────────────────────────────────────────────────────────

/** Newest first, same as the display order the web app gets "for free"
 * from always prepending new memories to the front of its array — MMKV
 * (like Hive) doesn't guarantee iteration order stays chronological across
 * edits, so this sorts explicitly by dateAdded instead of relying on it. */
function loadAll(): Memory[] {
  const memories = storage
    .getAllKeys()
    .map((key) => storage.getString(key))
    .filter((raw): raw is string => raw != null)
    .map((raw) => JSON.parse(raw) as Memory);
  memories.sort((a, b) => new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime());
  return memories;
}

/** Single-record read, for callers that only need to refresh one memory
 * and shouldn't pay for reading + sorting the whole store to do it. */
function getById(id: string): Memory | null {
  return readMemory(id);
}

// ── Memories ───────────────────────────────────────────────────────────

async function addMemory(args: {
  photoPath: string;
  thumbnailPath: string;
  story: string;
  mood: string;
  location?: MemoryLocation;
}): Promise<Memory> {
  const memory: Memory = {
    id: uuid.v4() as string,
    photoPath: args.photoPath,
    thumbnailPath: args.thumbnailPath,
    story: args.story,
    mood: args.mood,
    location: args.location,
    replies: [],
    dateAdded: new Date().toISOString(),
    timesViewed: 0,
  };
  putMemory(memory);
  return memory;
}

/** Partial update, same fields web's updateMemory accepts. If photoPath or
 * thumbnailPath change, the old file is deleted — web doesn't need this
 * (replacing a base64 string just lets the old one get garbage collected),
 * but a real file left behind here would leak forever. Guards the case
 * where photo and thumbnail happen to share a single file, same as
 * Flutter's version. */
async function updateMemory(
  id: string,
  updates: {
    story?: string;
    mood?: string;
    location?: MemoryLocation;
    clearLocation?: boolean;
    photoPath?: string;
    thumbnailPath?: string;
  },
): Promise<Memory | null> {
  const existing = readMemory(id);
  if (existing == null) return null;

  const newPhotoPath = updates.photoPath ?? existing.photoPath;
  const newThumbnailPath = updates.thumbnailPath ?? existing.thumbnailPath;

  if (existing.photoPath !== newPhotoPath && existing.photoPath !== newThumbnailPath) {
    await MediaStore.deleteFile(existing.photoPath);
  }
  if (
    existing.thumbnailPath !== existing.photoPath &&
    existing.thumbnailPath !== newPhotoPath &&
    existing.thumbnailPath !== newThumbnailPath
  ) {
    await MediaStore.deleteFile(existing.thumbnailPath);
  }

  const updated: Memory = {
    ...existing,
    story: updates.story ?? existing.story,
    mood: updates.mood ?? existing.mood,
    location: updates.clearLocation ? undefined : updates.location ?? existing.location,
    photoPath: newPhotoPath,
    thumbnailPath: newThumbnailPath,
  };
  putMemory(updated);
  return updated;
}

async function deleteMemory(id: string): Promise<void> {
  const memory = readMemory(id);
  if (memory == null) return;

  await MediaStore.deleteFile(memory.photoPath);
  if (memory.thumbnailPath !== memory.photoPath) {
    await MediaStore.deleteFile(memory.thumbnailPath);
  }
  for (const reply of memory.replies) {
    for (const path of reply.imagePaths) {
      await MediaStore.deleteFile(path);
    }
  }
  storage.delete(id);
}

// ── Replies ────────────────────────────────────────────────────────────

async function addReply(
  memoryId: string,
  args: { content: string; imagePaths?: string[]; links?: LinkPreview[]; parentReplyId?: string },
): Promise<void> {
  const memory = readMemory(memoryId);
  if (memory == null) return;

  const parent = args.parentReplyId ? memory.replies.find((r) => r.id === args.parentReplyId) : undefined;

  const reply: Reply = {
    id: uuid.v4() as string,
    content: args.content,
    timestamp: new Date().toISOString(),
    layer: parent ? parent.layer + 1 : 0,
    parentReplyId: args.parentReplyId,
    imagePaths: args.imagePaths ?? [],
    links: args.links ?? [],
  };

  putMemory({ ...memory, replies: [reply, ...memory.replies] });
}

async function editReply(
  memoryId: string,
  replyId: string,
  updates: { content?: string; imagePaths?: string[]; links?: LinkPreview[] },
): Promise<void> {
  const memory = readMemory(memoryId);
  if (memory == null) return;

  const updatedReplies: Reply[] = [];
  for (const r of memory.replies) {
    if (r.id !== replyId) {
      updatedReplies.push(r);
      continue;
    }
    // Clean up any images that were removed from this reply so they don't
    // linger as orphaned files.
    if (updates.imagePaths) {
      for (const oldPath of r.imagePaths) {
        if (!updates.imagePaths.includes(oldPath)) {
          await MediaStore.deleteFile(oldPath);
        }
      }
    }
    updatedReplies.push({
      ...r,
      content: updates.content ?? r.content,
      imagePaths: updates.imagePaths ?? r.imagePaths,
      links: updates.links ?? r.links,
    });
  }

  putMemory({ ...memory, replies: updatedReplies });
}

/** Cascading delete — removing a reply also removes every reply that
 * (transitively) replies to it, same as web's deleteReply. */
async function deleteReply(memoryId: string, replyId: string): Promise<void> {
  const memory = readMemory(memoryId);
  if (memory == null) return;

  const idsToRemove = new Set([replyId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of memory.replies) {
      if (r.parentReplyId && idsToRemove.has(r.parentReplyId) && !idsToRemove.has(r.id)) {
        idsToRemove.add(r.id);
        changed = true;
      }
    }
  }

  for (const r of memory.replies) {
    if (idsToRemove.has(r.id)) {
      for (const path of r.imagePaths) {
        await MediaStore.deleteFile(path);
      }
    }
  }

  const remaining = memory.replies.filter((r) => !idsToRemove.has(r.id));
  putMemory({ ...memory, replies: remaining });
}

async function incrementViews(id: string): Promise<void> {
  const memory = readMemory(id);
  if (memory == null) return;
  putMemory({ ...memory, timesViewed: memory.timesViewed + 1, lastViewed: new Date().toISOString() });
}

async function resetArchive(): Promise<void> {
  for (const id of storage.getAllKeys()) {
    await deleteMemory(id);
  }
}

// ── Archive export/import ─────────────────────────────────────────────
// memories.json here must stay byte-compatible with what useArkE.ts's
// exportArchiveAsZip produces: same keys, same structure, images embedded
// as base64 data URLs — just built by reading local files instead of
// already having base64 in memory. See file header for why the actual
// zipping mechanics differ from the Flutter port.

async function memoryToArchiveJson(m: Memory): Promise<ArchiveMemory> {
  const photoUrl = await MediaStore.toBase64DataUrl(m.photoPath);
  const thumbnailUrl = m.thumbnailPath === m.photoPath ? photoUrl : await MediaStore.toBase64DataUrl(m.thumbnailPath);

  const replies: ArchiveReply[] = await Promise.all(
    m.replies.map(async (r) => ({
      id: r.id,
      content: r.content,
      timestamp: r.timestamp,
      layer: r.layer,
      parentReplyId: r.parentReplyId,
      images: await Promise.all(r.imagePaths.map((p) => MediaStore.toBase64DataUrl(p))),
      links: r.links,
    })),
  );

  return {
    id: m.id,
    photoUrl,
    thumbnailUrl,
    story: m.story,
    mood: m.mood,
    location: m.location,
    replies,
    dateAdded: m.dateAdded,
    timesViewed: m.timesViewed,
    lastViewed: m.lastViewed,
  };
}

/** Extracts the mime subtype straight from a data URL's header — same
 * value MediaStore.mimeSubtypeFor derives from a file's extension (e.g.
 * both agree on 'jpeg', never 'jpg'), which is what makes it safe to use
 * this to reconstruct the expected images/ filename during import. */
function extFromDataUrl(dataUrl: string): string {
  const match = /image\/(\w+)/.exec(dataUrl);
  return match?.[1] ?? 'png';
}

/** Builds the .zip in the app's cache directory and returns its path (the
 * caller — a screen — shares it via expo-sharing, same as the web app's
 * file-saver download prompt and Flutter's share_plus flow). */
async function exportArchiveAsZip(): Promise<string> {
  const memories = loadAll();
  const archiveJson: Archive = {
    version: ARCHIVE_VERSION,
    memories: await Promise.all(memories.map(memoryToArchiveJson)),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const stagingDir = `${FileSystem.cacheDirectory}arke-export-${Date.now()}/`;
  const imagesDir = `${stagingDir}images/`;
  await FileSystem.makeDirectoryAsync(imagesDir, { intermediates: true });

  await FileSystem.writeAsStringAsync(`${stagingDir}memories.json`, JSON.stringify(archiveJson, null, 2));

  // images/ folder — same naming convention as web's exported zip, copied
  // straight from local files rather than re-encoded from the base64 just
  // built above.
  for (const memory of memories) {
    const photoExt = MediaStore.mimeSubtypeFor(memory.photoPath).replace('jpeg', 'jpg');
    await FileSystem.copyAsync({
      from: MediaStore.uriFor(memory.photoPath),
      to: `${imagesDir}${memory.id}_photo.${photoExt}`,
    });

    if (memory.thumbnailPath !== memory.photoPath) {
      const thumbExt = MediaStore.mimeSubtypeFor(memory.thumbnailPath).replace('jpeg', 'jpg');
      await FileSystem.copyAsync({
        from: MediaStore.uriFor(memory.thumbnailPath),
        to: `${imagesDir}${memory.id}_thumb.${thumbExt}`,
      });
    }

    for (let idx = 0; idx < memory.replies.length; idx++) {
      const reply = memory.replies[idx];
      for (let imgIdx = 0; imgIdx < reply.imagePaths.length; imgIdx++) {
        const path = reply.imagePaths[imgIdx];
        const ext = MediaStore.mimeSubtypeFor(path).replace('jpeg', 'jpg');
        await FileSystem.copyAsync({
          from: MediaStore.uriFor(path),
          to: `${imagesDir}${memory.id}_reply_${reply.id}_${imgIdx}.${ext}`,
        });
      }
    }
  }

  const dateStamp = new Date().toISOString().split('T')[0];
  const outPath = `${FileSystem.cacheDirectory}arke-archive-${dateStamp}.zip`;
  await zip(stagingDir, outPath);
  await FileSystem.deleteAsync(stagingDir, { idempotent: true });
  return outPath;
}

/** Imports one image: prefers copying the matching file straight out of
 * the extracted zip's images/ folder (cheap, no base64 decode); falls back
 * to decoding the base64 embedded in memories.json's data URL if that
 * entry is missing (e.g. an archive from an older export that didn't
 * include an images/ folder, or partial extraction). */
async function importImage(extractedDir: string, idPrefix: string, dataUrl: string): Promise<string> {
  const ext = extFromDataUrl(dataUrl).replace('jpeg', 'jpg');
  const relativePath = `${idPrefix}.${ext}`;
  const zipEntryPath = `${extractedDir}images/${idPrefix}.${ext}`;

  const info = await FileSystem.getInfoAsync(zipEntryPath);
  if (info.exists) {
    await MediaStore.importFileFromPath(zipEntryPath, relativePath);
  } else {
    await MediaStore.importFromDataUrl(dataUrl, relativePath);
  }
  return relativePath;
}

async function importArchiveFromZip(zipFileUri: string): Promise<void> {
  // Document-picker URIs (especially `content://` on Android) aren't
  // always readable directly by the native zip extractor, so copy to a
  // plain file path in cache first — cheap, and sidesteps a whole class of
  // platform-specific URI quirks.
  const stagedZipPath = `${FileSystem.cacheDirectory}arke-import-${Date.now()}.zip`;
  await FileSystem.copyAsync({ from: zipFileUri, to: stagedZipPath });

  const extractedDir = `${FileSystem.cacheDirectory}arke-import-${Date.now()}/`;
  await unzip(stagedZipPath, extractedDir);

  const jsonCandidates = ['memories.json', 'archive.json', 'arke-archive.json'];
  let jsonPath: string | null = null;
  for (const name of jsonCandidates) {
    const path = `${extractedDir}${name}`;
    if ((await FileSystem.getInfoAsync(path)).exists) {
      jsonPath = path;
      break;
    }
  }
  if (jsonPath == null) throw new Error('No archive file found in ZIP');

  const jsonText = await FileSystem.readAsStringAsync(jsonPath);
  const data = JSON.parse(jsonText) as { memories?: ArchiveMemory[] };
  if (!Array.isArray(data.memories)) throw new Error('Invalid archive JSON');

  for (const m of data.memories) {
    const photoPath = await importImage(extractedDir, `${m.id}_photo`, m.photoUrl);
    const thumbnailPath =
      m.thumbnailUrl === m.photoUrl ? photoPath : await importImage(extractedDir, `${m.id}_thumb`, m.thumbnailUrl);

    const replies: Reply[] = [];
    for (const rawReply of m.replies ?? []) {
      const imagePaths: string[] = [];
      for (let idx = 0; idx < (rawReply.images ?? []).length; idx++) {
        imagePaths.push(await importImage(extractedDir, `${m.id}_reply_${rawReply.id}_${idx}`, rawReply.images[idx]));
      }
      replies.push({
        id: rawReply.id,
        content: rawReply.content,
        timestamp: rawReply.timestamp,
        layer: rawReply.layer,
        parentReplyId: rawReply.parentReplyId,
        imagePaths,
        links: rawReply.links ?? [],
      });
    }

    putMemory({
      id: m.id,
      photoPath,
      thumbnailPath,
      story: m.story,
      mood: m.mood,
      location: m.location,
      replies,
      dateAdded: m.dateAdded,
      timesViewed: m.timesViewed ?? 0,
      lastViewed: m.lastViewed,
    });
  }

  await FileSystem.deleteAsync(stagedZipPath, { idempotent: true });
  await FileSystem.deleteAsync(extractedDir, { idempotent: true });
}

export const ArkERepository = {
  loadAll,
  getById,
  addMemory,
  updateMemory,
  deleteMemory,
  addReply,
  editReply,
  deleteReply,
  incrementViews,
  resetArchive,
  exportArchiveAsZip,
  importArchiveFromZip,
};
