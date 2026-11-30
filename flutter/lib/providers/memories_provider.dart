// lib/providers/memories_provider.dart
//
// Reactive wrapper around ArkERepository, mirroring useArkE.ts's public
// interface (memories/isLoading/hasMemories + all the CRUD methods) so
// screens read/call this the same way web components read/call useArkE().
// The repository does the actual Hive + file I/O; this notifier just keeps
// an in-memory copy in sync and tells widgets when to rebuild.

import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/arke_repository.dart';
import '../models/link_preview.dart';
import '../models/location.dart';
import '../models/memory.dart';
import 'repository_providers.dart';

class MemoriesState {
  final List<Memory> memories;
  final bool isLoading;

  const MemoriesState({this.memories = const [], this.isLoading = true});

  bool get hasMemories => memories.isNotEmpty;

  MemoriesState copyWith({List<Memory>? memories, bool? isLoading}) {
    return MemoriesState(
      memories: memories ?? this.memories,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}

class MemoriesNotifier extends StateNotifier<MemoriesState> {
  final ArkERepository _repo;

  MemoriesNotifier(this._repo) : super(const MemoriesState()) {
    _load();
  }

  void _load() {
    // loadAll() is synchronous (Hive's Box reads are in-memory once the box
    // is open — no await needed here), but isLoading exists for symmetry
    // with the web hook and in case a future backing store needs it.
    final memories = _repo.loadAll();
    state = state.copyWith(memories: memories, isLoading: false);
  }

  Future<Memory> addMemory({
    required String photoPath,
    required String thumbnailPath,
    required String story,
    required String mood,
    MemoryLocation? location,
  }) async {
    final memory = await _repo.addMemory(
      photoPath: photoPath,
      thumbnailPath: thumbnailPath,
      story: story,
      mood: mood,
      location: location,
    );
    state = state.copyWith(memories: [memory, ...state.memories]);
    return memory;
  }

  Future<void> updateMemory(
    String id, {
    String? story,
    String? mood,
    MemoryLocation? location,
    bool clearLocation = false,
    String? photoPath,
    String? thumbnailPath,
  }) async {
    final updated = await _repo.updateMemory(
      id,
      story: story,
      mood: mood,
      location: location,
      clearLocation: clearLocation,
      photoPath: photoPath,
      thumbnailPath: thumbnailPath,
    );
    if (updated == null) return;
    state = state.copyWith(
      memories: [for (final m in state.memories) if (m.id == id) updated else m],
    );
  }

  Future<void> deleteMemory(String id) async {
    await _repo.deleteMemory(id);
    state = state.copyWith(memories: state.memories.where((m) => m.id != id).toList());
  }

  Future<void> addReply(
    String memoryId, {
    required String content,
    List<String> imagePaths = const [],
    List<LinkPreview> links = const [],
    String? parentReplyId,
  }) async {
    await _repo.addReply(
      memoryId,
      content: content,
      imagePaths: imagePaths,
      links: links,
      parentReplyId: parentReplyId,
    );
    _refreshOne(memoryId);
  }

  Future<void> editReply(
    String memoryId,
    String replyId, {
    String? content,
    List<String>? imagePaths,
    List<LinkPreview>? links,
  }) async {
    await _repo.editReply(memoryId, replyId, content: content, imagePaths: imagePaths, links: links);
    _refreshOne(memoryId);
  }

  Future<void> deleteReply(String memoryId, String replyId) async {
    await _repo.deleteReply(memoryId, replyId);
    _refreshOne(memoryId);
  }

  Future<void> incrementViews(String id) async {
    await _repo.incrementViews(id);
    _refreshOne(id);
  }

  Future<void> resetArchive() async {
    await _repo.resetArchive();
    state = state.copyWith(memories: []);
  }

  Future<File> exportArchiveAsZip() => _repo.exportArchiveAsZip();

  Future<void> importArchiveFromZip(File zipFile) async {
    await _repo.importArchiveFromZip(zipFile);
    _load();
  }

  /// Re-reads a single memory from the repository after a reply-level
  /// mutation, rather than reloading (and re-sorting) the whole list —
  /// keeps the point of per-record Hive storage intact even for apps with
  /// thousands of memories.
  void _refreshOne(String memoryId) {
    final updated = _repo.getById(memoryId);
    if (updated == null) return;
    state = state.copyWith(
      memories: [for (final m in state.memories) if (m.id == memoryId) updated else m],
    );
  }
}

final memoriesProvider = StateNotifierProvider<MemoriesNotifier, MemoriesState>((ref) {
  return MemoriesNotifier(ref.watch(arkERepositoryProvider));
});
