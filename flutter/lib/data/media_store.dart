// lib/data/media_store.dart
//
// Owns everything that touches the filesystem for photos: compressing on
// the way in (mirroring web's useCompression.ts), reading/writing/deleting
// files, and the base64 <-> file bridging that lib/data/arke_repository.dart
// needs for .zip export/import (see ARCHITECTURE.md's "Photos: local files,
// not base64" section for why that bridge exists at all).
//
// All paths handled by this class outside of the *Absolute methods are
// relative to the media directory (getApplicationDocumentsDirectory()/media/),
// and that's what gets stored in Memory.photoPath / Reply.imagePaths etc. —
// never an absolute path, since the app's documents directory can change
// between OS versions/reinstalls.

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

// Same numbers as web's useCompression.ts "mobile" branch — this app only
// ever runs as the mobile client, so there's no desktop/mobile branch to
// pick between here.
const int _kMasterMaxPx = 800;
const int _kMasterQuality = 70; // flutter_image_compress wants 0-100, not 0-1
const int _kThumbMaxPx = 300;
const int _kThumbQuality = 70;

class CompressedPaths {
  final String photoPath; // relative
  final String thumbnailPath; // relative
  const CompressedPaths({required this.photoPath, required this.thumbnailPath});
}

class _CompressResult {
  final Uint8List bytes;
  final String extension; // no leading dot, e.g. 'webp', 'jpg'
  const _CompressResult(this.bytes, this.extension);
}

class MediaStore {
  Directory? _mediaDir;

  Future<Directory> _ensureMediaDir() async {
    if (_mediaDir != null) return _mediaDir!;
    final docs = await getApplicationDocumentsDirectory();
    final dir = Directory(p.join(docs.path, 'media'));
    if (!await dir.exists()) {
      await dir.create(recursive: true);
    }
    _mediaDir = dir;
    return dir;
  }

  Future<String> _absolute(String relativePath) async {
    final dir = await _ensureMediaDir();
    return p.join(dir.path, relativePath);
  }

  /// Compresses [source] (from image_picker) into a full-size "master" and a
  /// thumbnail, writes both under the media directory, and returns their
  /// relative paths. [idPrefix] should be unique per memory/reply-image so
  /// files never collide — e.g. `'${memory.id}_photo'` or
  /// `'${memory.id}_reply_${reply.id}_$index'`, matching the naming scheme
  /// the web app already uses inside its exported ZIP's images/ folder.
  Future<CompressedPaths> compressAndSave(XFile source, {required String idPrefix}) async {
    final master = await _compress(source.path, maxPx: _kMasterMaxPx, quality: _kMasterQuality);
    final photoPath = '${idPrefix}_photo.${master.extension}';
    await File(await _absolute(photoPath)).writeAsBytes(master.bytes);

    final thumb = await _compress(source.path, maxPx: _kThumbMaxPx, quality: _kThumbQuality);
    final thumbPath = '${idPrefix}_thumb.${thumb.extension}';
    await File(await _absolute(thumbPath)).writeAsBytes(thumb.bytes);

    return CompressedPaths(photoPath: photoPath, thumbnailPath: thumbPath);
  }

  /// WebP first (matches web's "try WebP, fall back to JPEG" — see
  /// useCompression.ts's drawAndExport), falling back to JPEG if the
  /// platform's encoder can't produce WebP (flutter_image_compress's WebP
  /// write support is inconsistent on iOS as of writing — needs verifying
  /// once this can actually run). Falls back to just copying the original
  /// bytes if compression fails outright, so a bad/unsupported image never
  /// blocks the memory from saving at all.
  ///
  /// Returns which format was actually used alongside the bytes — the
  /// caller needs this to name the file with a matching extension. Getting
  /// this wrong (e.g. always assuming .webp) would silently mislabel
  /// JPEG-fallback files, which then reports the wrong mime type on export
  /// and breaks re-import.
  Future<_CompressResult> _compress(String sourcePath, {required int maxPx, required int quality}) async {
    try {
      final webp = await FlutterImageCompress.compressWithFile(
        sourcePath,
        minWidth: maxPx,
        minHeight: maxPx,
        quality: quality,
        format: CompressFormat.webp,
        keepExif: false,
      );
      if (webp != null && webp.isNotEmpty) return _CompressResult(webp, 'webp');
    } catch (_) {
      // fall through to JPEG
    }
    try {
      final jpeg = await FlutterImageCompress.compressWithFile(
        sourcePath,
        minWidth: maxPx,
        minHeight: maxPx,
        quality: quality,
        format: CompressFormat.jpeg,
        keepExif: false,
      );
      if (jpeg != null && jpeg.isNotEmpty) return _CompressResult(jpeg, 'jpg');
    } catch (_) {
      // fall through to raw copy
    }
    final original = await File(sourcePath).readAsBytes();
    final sourceExt = p.extension(sourcePath).replaceFirst('.', '').toLowerCase();
    return _CompressResult(original, sourceExt.isEmpty ? 'jpg' : sourceExt);
  }

  Future<File> fileFor(String relativePath) async {
    return File(await _absolute(relativePath));
  }

  Future<void> deleteFile(String relativePath) async {
    final file = await fileFor(relativePath);
    if (await file.exists()) await file.delete();
  }

  // ── Archive export/import bridging ────────────────────────────────────
  // See ARCHITECTURE.md — web's memories.json embeds images as base64 data
  // URLs; this app stores real files. These two methods are the only place
  // that translation happens.

  /// Reads a local file and returns it as a `data:image/...;base64,...` URL,
  /// for building a web-compatible memories.json on export.
  Future<String> toBase64DataUrl(String relativePath) async {
    final file = await fileFor(relativePath);
    final bytes = await file.readAsBytes();
    return 'data:image/${mimeSubtypeFor(relativePath)};base64,${base64Encode(bytes)}';
  }

  /// The mime subtype for a given file path — 'jpg' normalizes to 'jpeg'
  /// (the only valid image/* mime subtype for that format; there's no
  /// "image/jpg"), everything else passes through unchanged. This is the
  /// single source of truth both toBase64DataUrl's mime string and
  /// arke_repository.dart's exported images/ filename extension are built
  /// from, so a file's extension inside a .zip always matches the mime type
  /// embedded for it in that same zip's memories.json — self-import would
  /// silently fail to find the right file otherwise.
  String mimeSubtypeFor(String relativePath) {
    final ext = p.extension(relativePath).replaceFirst('.', '').toLowerCase();
    return ext == 'jpg' ? 'jpeg' : ext;
  }

  /// Decodes a `data:image/...;base64,...` URL from an imported
  /// memories.json and writes it to [relativePath] under the media dir.
  /// Only used as a fallback when the zip's images/ folder is missing the
  /// matching file (see ARCHITECTURE.md's import section) — copying the
  /// file directly via [importFileFromBytes] is preferred when available,
  /// since it skips a base64 decode.
  Future<void> importFromDataUrl(String dataUrl, String relativePath) async {
    final commaIndex = dataUrl.indexOf(',');
    if (commaIndex == -1) throw const FormatException('Not a data URL');
    final bytes = base64Decode(dataUrl.substring(commaIndex + 1));
    await importFileFromBytes(bytes, relativePath);
  }

  /// Writes raw bytes (e.g. read directly from a zip's images/ entry)
  /// straight to [relativePath] under the media dir.
  Future<void> importFileFromBytes(List<int> bytes, String relativePath) async {
    final abs = await _absolute(relativePath);
    await File(abs).writeAsBytes(bytes);
  }
}
