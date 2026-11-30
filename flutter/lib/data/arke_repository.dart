// lib/data/arke_repository.dart
//
// Pure data-access layer, ported from web's useArkE.ts. No Flutter/Riverpod
// dependency here on purpose — same reasoning as mood_repository.dart.
//
// One Hive box, one entry per memory, keyed by memory.id, value =
// jsonEncode(Memory.toJson()) (which uses local file paths — see
// models/memory.dart and models/reply.dart headers). A separate pair of
// private methods (_memoryToArchiveJson / _memoryFromArchiveJson) handles
// translating to/from the web-compatible base64-embedded wire format only
// at export/import time — see ARCHITECTURE.md's "Photos: local files, not
// base64" section for the full reasoning.

import 'dart:convert';
import 'dart:io';

import 'package:archive/archive.dart';
import 'package:hive/hive.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:uuid/uuid.dart';

import '../models/link_preview.dart';
import '../models/location.dart';
import '../models/memory.dart';
import '../models/reply.dart';
import 'media_store.dart';

const String kMemoriesBoxName = 'memories';
const String kArchiveVersion = '1.0.0';
const _uuid = Uuid();

class ArkERepository {
  final Box<String> _box;
  final MediaStore _media;

  ArkERepository(this._box, this._media);

  static Future<ArkERepository> open(MediaStore media) async {
    final box = await Hive.openBox<String>(kMemoriesBoxName);
    return ArkERepository(box, media);
  }

  // ── Load ─────────────────────────────────────────────────────────────

  /// Newest first, same as the display order the web app gets "for free"
  /// from always prepending new memories to the front of its array — Hive
  /// iteration order isn't guaranteed to stay chronological across edits,
  /// so this sorts explicitly by dateAdded instead of relying on it.
  List<Memory> loadAll() {
    final memories = _box.values.map((raw) => Memory.fromJson(jsonDecode(raw) as Map<String, dynamic>)).toList();
    memories.sort((a, b) => b.dateAdded.compareTo(a.dateAdded));
    return memories;
  }

  /// Single-record read, for callers (like MemoriesNotifier's reply-level
  /// methods) that only need to refresh one memory and shouldn't pay for
  /// reading + sorting the whole box to do it.
  Memory? getById(String id) {
    final raw = _box.get(id);
    if (raw == null) return null;
    return Memory.fromJson(jsonDecode(raw) as Map<String, dynamic>);
  }

  Future<void> _put(Memory m) async {
    await _box.put(m.id, jsonEncode(m.toJson()));
  }

  // ── Memories ─────────────────────────────────────────────────────────

  Future<Memory> addMemory({
    required String photoPath,
    required String thumbnailPath,
    required String story,
    required String mood,
    MemoryLocation? location,
  }) async {
    final memory = Memory(
      id: _uuid.v4(),
      photoPath: photoPath,
      thumbnailPath: thumbnailPath,
      story: story,
      mood: mood,
      location: location,
      replies: const [],
      dateAdded: DateTime.now(),
      timesViewed: 0,
    );
    await _put(memory);
    return memory;
  }

  /// Partial update, same fields web's updateMemory accepts
  /// (story/mood/location/photoPath/thumbnailPath). If photoPath or
  /// thumbnailPath change, the old file is deleted — web doesn't need this
  /// (replacing a base64 string just lets the old one get garbage
  /// collected), but a real file left behind here would leak forever.
  Future<Memory?> updateMemory(
    String id, {
    String? story,
    String? mood,
    MemoryLocation? location,
    bool clearLocation = false,
    String? photoPath,
    String? thumbnailPath,
  }) async {
    final raw = _box.get(id);
    if (raw == null) return null;
    final existing = Memory.fromJson(jsonDecode(raw) as Map<String, dynamic>);

    final newPhotoPath = photoPath ?? existing.photoPath;
    final newThumbnailPath = thumbnailPath ?? existing.thumbnailPath;

    // Delete old files that are being replaced, but only if the updated
    // memory won't still reference them under the other field — guards the
    // case where photo and thumbnail happen to share a single file.
    if (existing.photoPath != newPhotoPath && existing.photoPath != newThumbnailPath) {
      await _media.deleteFile(existing.photoPath);
    }
    if (existing.thumbnailPath != existing.photoPath &&
        existing.thumbnailPath != newPhotoPath &&
        existing.thumbnailPath != newThumbnailPath) {
      await _media.deleteFile(existing.thumbnailPath);
    }

    final updated = existing.copyWith(
      story: story,
      mood: mood,
      location: location,
      clearLocation: clearLocation,
      photoPath: photoPath,
      thumbnailPath: thumbnailPath,
    );
    await _put(updated);
    return updated;
  }

  Future<void> deleteMemory(String id) async {
    final raw = _box.get(id);
    if (raw == null) return;
    final memory = Memory.fromJson(jsonDecode(raw) as Map<String, dynamic>);

    await _media.deleteFile(memory.photoPath);
    if (memory.thumbnailPath != memory.photoPath) {
      await _media.deleteFile(memory.thumbnailPath);
    }
    for (final reply in memory.replies) {
      for (final path in reply.imagePaths) {
        await _media.deleteFile(path);
      }
    }

    await _box.delete(id);
  }

  // ── Replies ──────────────────────────────────────────────────────────

  Future<void> addReply(
    String memoryId, {
    required String content,
    List<String> imagePaths = const [],
    List<LinkPreview> links = const [],
    String? parentReplyId,
  }) async {
    final raw = _box.get(memoryId);
    if (raw == null) return;
    final memory = Memory.fromJson(jsonDecode(raw) as Map<String, dynamic>);

    Reply? parent;
    if (parentReplyId != null) {
      for (final r in memory.replies) {
        if (r.id == parentReplyId) {
          parent = r;
          break;
        }
      }
    }

    final reply = Reply(
      id: _uuid.v4(),
      content: content,
      timestamp: DateTime.now(),
      layer: parent != null ? parent.layer + 1 : 0,
      parentReplyId: parentReplyId,
      imagePaths: imagePaths,
      links: links,
    );

    await _put(memory.copyWith(replies: [reply, ...memory.replies]));
  }

  Future<void> editReply(
    String memoryId,
    String replyId, {
    String? content,
    List<String>? imagePaths,
    List<LinkPreview>? links,
  }) async {
    final raw = _box.get(memoryId);
    if (raw == null) return;
    final memory = Memory.fromJson(jsonDecode(raw) as Map<String, dynamic>);

    final updatedReplies = <Reply>[];
    for (final r in memory.replies) {
      if (r.id != replyId) {
        updatedReplies.add(r);
        continue;
      }
      // Clean up any images that were removed from this reply so they
      // don't linger as orphaned files.
      if (imagePaths != null) {
        for (final oldPath in r.imagePaths) {
          if (!imagePaths.contains(oldPath)) {
            await _media.deleteFile(oldPath);
          }
        }
      }
      updatedReplies.add(r.copyWith(content: content, imagePaths: imagePaths, links: links));
    }

    await _put(memory.copyWith(replies: updatedReplies));
  }

  /// Cascading delete — removing a reply also removes every reply that
  /// (transitively) replies to it, same as web's deleteReply.
  Future<void> deleteReply(String memoryId, String replyId) async {
    final raw = _box.get(memoryId);
    if (raw == null) return;
    final memory = Memory.fromJson(jsonDecode(raw) as Map<String, dynamic>);

    final idsToRemove = <String>{replyId};
    var changed = true;
    while (changed) {
      changed = false;
      for (final r in memory.replies) {
        if (r.parentReplyId != null && idsToRemove.contains(r.parentReplyId) && !idsToRemove.contains(r.id)) {
          idsToRemove.add(r.id);
          changed = true;
        }
      }
    }

    for (final r in memory.replies) {
      if (idsToRemove.contains(r.id)) {
        for (final path in r.imagePaths) {
          await _media.deleteFile(path);
        }
      }
    }

    final remaining = memory.replies.where((r) => !idsToRemove.contains(r.id)).toList();
    await _put(memory.copyWith(replies: remaining));
  }

  Future<void> incrementViews(String id) async {
    final raw = _box.get(id);
    if (raw == null) return;
    final memory = Memory.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    await _put(memory.copyWith(timesViewed: memory.timesViewed + 1, lastViewed: DateTime.now()));
  }

  Future<void> resetArchive() async {
    for (final id in _box.keys.toList()) {
      await deleteMemory(id as String);
    }
  }

  // ── Archive export/import ───────────────────────────────────────────
  // See ARCHITECTURE.md. memories.json here must stay byte-compatible with
  // what useArkE.ts's exportArchiveAsZip produces: same keys, same
  // structure, images embedded as base64 data URLs — just built by reading
  // local files instead of already having base64 in memory.

  Future<Map<String, dynamic>> _memoryToArchiveJson(Memory m) async {
    final photoUrl = await _media.toBase64DataUrl(m.photoPath);
    final thumbnailUrl = m.thumbnailPath == m.photoPath ? photoUrl : await _media.toBase64DataUrl(m.thumbnailPath);
    return {
      'id': m.id,
      'photoUrl': photoUrl,
      'thumbnailUrl': thumbnailUrl,
      'story': m.story,
      'mood': m.mood,
      if (m.location != null) 'location': m.location!.toJson(),
      'replies': await Future.wait(m.replies.map((r) async => {
            'id': r.id,
            'content': r.content,
            'timestamp': r.timestamp.toIso8601String(),
            'layer': r.layer,
            if (r.parentReplyId != null) 'parentReplyId': r.parentReplyId,
            'images': await Future.wait(r.imagePaths.map((path) => _media.toBase64DataUrl(path))),
            'links': r.links.map((l) => l.toJson()).toList(),
          })),
      'dateAdded': m.dateAdded.toIso8601String(),
      'timesViewed': m.timesViewed,
      if (m.lastViewed != null) 'lastViewed': m.lastViewed!.toIso8601String(),
    };
  }

  /// Extracts the mime subtype straight from a data URL's header — same
  /// value MediaStore.mimeSubtypeFor derives from a file's extension (e.g.
  /// both agree on 'jpeg', never 'jpg'), which is what makes it safe to use
  /// this to reconstruct the expected images/ filename during import: it's
  /// the same string the export step used to name that exact file.
  String _extFromDataUrl(String dataUrl) {
    final match = RegExp(r'image/(\w+)').firstMatch(dataUrl);
    return match?.group(1) ?? 'png';
  }

  /// Builds the zip and writes it to the app's temporary/cache directory,
  /// returning the resulting File (the caller — a screen — shares it via
  /// share_plus, same as the web app's file-saver download prompt).
  Future<File> exportArchiveAsZip() async {
    final memories = loadAll();
    final archiveJson = {
      'version': kArchiveVersion,
      'memories': await Future.wait(memories.map(_memoryToArchiveJson)),
      'createdAt': DateTime.now().toIso8601String(),
      'updatedAt': DateTime.now().toIso8601String(),
    };

    final archive = Archive();
    final jsonBytes = utf8.encode(const JsonEncoder.withIndent('  ').convert(archiveJson));
    archive.addFile(ArchiveFile('memories.json', jsonBytes.length, jsonBytes));

    // images/ folder — same naming convention as web, but we already have
    // raw file bytes on disk, so this just copies them rather than
    // re-encoding from the base64 we just built above.
    for (final memory in memories) {
      final photoBytes = await (await _media.fileFor(memory.photoPath)).readAsBytes();
      final photoExt = _media.mimeSubtypeFor(memory.photoPath);
      archive.addFile(ArchiveFile('images/${memory.id}_photo.$photoExt', photoBytes.length, photoBytes));

      if (memory.thumbnailPath != memory.photoPath) {
        final thumbBytes = await (await _media.fileFor(memory.thumbnailPath)).readAsBytes();
        final thumbExt = _media.mimeSubtypeFor(memory.thumbnailPath);
        archive.addFile(ArchiveFile('images/${memory.id}_thumb.$thumbExt', thumbBytes.length, thumbBytes));
      }

      for (final reply in memory.replies) {
        for (var idx = 0; idx < reply.imagePaths.length; idx++) {
          final path = reply.imagePaths[idx];
          final bytes = await (await _media.fileFor(path)).readAsBytes();
          final ext = _media.mimeSubtypeFor(path);
          archive.addFile(
            ArchiveFile('images/${memory.id}_reply_${reply.id}_$idx.$ext', bytes.length, bytes),
          );
        }
      }
    }

    final zipBytes = ZipEncoder().encode(archive);
    final cacheDir = await getTemporaryDirectory();
    final dateStamp = DateTime.now().toIso8601String().split('T').first;
    final outFile = File(p.join(cacheDir.path, 'arke-archive-$dateStamp.zip'));
    await outFile.writeAsBytes(zipBytes!);
    return outFile;
  }

  Future<void> importArchiveFromZip(File zipFile) async {
    final bytes = await zipFile.readAsBytes();
    final archive = ZipDecoder().decodeBytes(bytes);

    final jsonEntry = archive.findFile('memories.json') ??
        archive.findFile('archive.json') ??
        archive.findFile('arke-archive.json');
    if (jsonEntry == null) {
      throw const FormatException('No archive file found in ZIP');
    }

    final jsonText = utf8.decode(jsonEntry.content as List<int>);
    final data = jsonDecode(jsonText) as Map<String, dynamic>;
    final rawMemories = data['memories'];
    if (rawMemories is! List) {
      throw const FormatException('Invalid archive JSON');
    }

    for (final rawMemory in rawMemories) {
      final m = rawMemory as Map<String, dynamic>;
      final memoryId = m['id'] as String;

      final photoUrl = m['photoUrl'] as String;
      final photoPath = await _importImage(archive, '${memoryId}_photo', photoUrl);

      final thumbnailUrl = m['thumbnailUrl'] as String;
      final String thumbnailPath;
      if (thumbnailUrl == photoUrl) {
        thumbnailPath = photoPath;
      } else {
        thumbnailPath = await _importImage(archive, '${memoryId}_thumb', thumbnailUrl);
      }

      final rawReplies = (m['replies'] as List<dynamic>?) ?? const [];
      final replies = <Reply>[];
      for (final rawReplyDyn in rawReplies) {
        final rawReply = rawReplyDyn as Map<String, dynamic>;
        final replyId = rawReply['id'] as String;
        final rawImages = (rawReply['images'] as List<dynamic>?) ?? const [];
        final imagePaths = <String>[];
        for (var idx = 0; idx < rawImages.length; idx++) {
          final path = await _importImage(
            archive,
            '${memoryId}_reply_${replyId}_$idx',
            rawImages[idx] as String,
          );
          imagePaths.add(path);
        }
        replies.add(Reply(
          id: replyId,
          content: rawReply['content'] as String,
          timestamp: DateTime.parse(rawReply['timestamp'] as String),
          layer: rawReply['layer'] as int,
          parentReplyId: rawReply['parentReplyId'] as String?,
          imagePaths: imagePaths,
          links: ((rawReply['links'] as List<dynamic>?) ?? const [])
              .map((l) => LinkPreview.fromJson(l as Map<String, dynamic>))
              .toList(),
        ));
      }

      final memory = Memory(
        id: memoryId,
        photoPath: photoPath,
        thumbnailPath: thumbnailPath,
        story: m['story'] as String,
        mood: m['mood'] as String,
        location: m['location'] != null ? MemoryLocation.fromJson(m['location'] as Map<String, dynamic>) : null,
        replies: replies,
        dateAdded: DateTime.parse(m['dateAdded'] as String),
        timesViewed: m['timesViewed'] as int? ?? 0,
        lastViewed: m['lastViewed'] != null ? DateTime.parse(m['lastViewed'] as String) : null,
      );
      await _put(memory);
    }
  }

  /// Imports one image: prefers copying the matching file straight out of
  /// the zip's images/ folder (cheap, no base64 decode); falls back to
  /// decoding the base64 embedded in memories.json's dataUrl if that entry
  /// is missing — see ARCHITECTURE.md's import section for why.
  Future<String> _importImage(Archive archive, String idPrefix, String dataUrl) async {
    final ext = _extFromDataUrl(dataUrl);
    final relativePath = '$idPrefix.$ext';

    final zipEntry = archive.findFile('images/$idPrefix.$ext');
    if (zipEntry != null) {
      await _media.importFileFromBytes(zipEntry.content as List<int>, relativePath);
    } else {
      await _media.importFromDataUrl(dataUrl, relativePath);
    }
    return relativePath;
  }
}
