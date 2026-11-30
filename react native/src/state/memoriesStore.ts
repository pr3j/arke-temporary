// src/state/memoriesStore.ts
//
// Reactive wrapper around ArkERepository, mirroring useArkE.ts's public
// interface (and arke_flutter/lib/providers/memories_provider.dart, which
// ported the same source) — memories/isLoading/hasMemories plus all the
// CRUD methods, so screens read/call this store the same way web
// components read/call useArkE().
//
// One genuine simplification over the Flutter port: Hive's Box.open() is
// async, so Flutter needs a whole separate file
// (providers/repository_providers.dart) just to thread already-opened
// repository instances into the provider graph before runApp. MMKV opens
// synchronously, so this store can construct ArkERepository's dependency
// (nothing, actually — see arkeRepository.ts, it's already just plain
// functions backed by a module-level MMKV instance) and be usable
// immediately on import, no override-after-async-init ceremony needed.

import { create } from 'zustand';
import { ArkERepository } from '../data/arkeRepository';
import { LinkPreview, Memory, MemoryLocation } from '../models/types';

interface MemoriesState {
  memories: Memory[];
  isLoading: boolean;
  hasMemories: boolean;

  load: () => void;
  addMemory: (args: { photoPath: string; thumbnailPath: string; story: string; mood: string; location?: MemoryLocation }) => Promise<Memory>;
  updateMemory: (
    id: string,
    updates: { story?: string; mood?: string; location?: MemoryLocation; clearLocation?: boolean; photoPath?: string; thumbnailPath?: string },
  ) => Promise<void>;
  deleteMemory: (id: string) => Promise<void>;
  addReply: (memoryId: string, args: { content: string; imagePaths?: string[]; links?: LinkPreview[]; parentReplyId?: string }) => Promise<void>;
  editReply: (memoryId: string, replyId: string, updates: { content?: string; imagePaths?: string[]; links?: LinkPreview[] }) => Promise<void>;
  deleteReply: (memoryId: string, replyId: string) => Promise<void>;
  incrementViews: (id: string) => Promise<void>;
  resetArchive: () => Promise<void>;
  exportArchiveAsZip: () => Promise<string>;
  importArchiveFromZip: (zipFileUri: string) => Promise<void>;

  /** Re-reads a single memory from the repository after a reply-level
   * mutation, rather than reloading (and re-sorting) the whole list — same
   * reasoning as Flutter's _refreshOne. */
  _refreshOne: (memoryId: string) => void;
}

export const useMemoriesStore = create<MemoriesState>((set, get) => ({
  memories: [],
  isLoading: true,
  hasMemories: false,

  load: () => {
    const memories = ArkERepository.loadAll();
    set({ memories, isLoading: false, hasMemories: memories.length > 0 });
  },

  addMemory: async (args) => {
    const memory = await ArkERepository.addMemory(args);
    set((s) => ({ memories: [memory, ...s.memories], hasMemories: true }));
    return memory;
  },

  updateMemory: async (id, updates) => {
    const updated = await ArkERepository.updateMemory(id, updates);
    if (updated == null) return;
    set((s) => ({ memories: s.memories.map((m) => (m.id === id ? updated : m)) }));
  },

  deleteMemory: async (id) => {
    await ArkERepository.deleteMemory(id);
    set((s) => {
      const memories = s.memories.filter((m) => m.id !== id);
      return { memories, hasMemories: memories.length > 0 };
    });
  },

  addReply: async (memoryId, args) => {
    await ArkERepository.addReply(memoryId, args);
    get()._refreshOne(memoryId);
  },

  editReply: async (memoryId, replyId, updates) => {
    await ArkERepository.editReply(memoryId, replyId, updates);
    get()._refreshOne(memoryId);
  },

  deleteReply: async (memoryId, replyId) => {
    await ArkERepository.deleteReply(memoryId, replyId);
    get()._refreshOne(memoryId);
  },

  incrementViews: async (id) => {
    await ArkERepository.incrementViews(id);
    get()._refreshOne(id);
  },

  resetArchive: async () => {
    await ArkERepository.resetArchive();
    set({ memories: [], hasMemories: false });
  },

  exportArchiveAsZip: () => ArkERepository.exportArchiveAsZip(),

  importArchiveFromZip: async (zipFileUri) => {
    await ArkERepository.importArchiveFromZip(zipFileUri);
    get().load();
  },

  _refreshOne: (memoryId) => {
    const updated = ArkERepository.getById(memoryId);
    if (updated == null) return;
    set((s) => ({ memories: s.memories.map((m) => (m.id === memoryId ? updated : m)) }));
  },
}));
