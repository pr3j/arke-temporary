// src/hooks/useArkE.ts
import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import { useCallback, useEffect, useState } from 'react';
import type { Archive, Memory, Reply } from '../types';
import { generateId } from '../utils/id';

const STORAGE_KEY = 'arke-archive';
const VERSION = '1.0.0';

// Shape of a Memory/Reply as it actually exists once round-tripped through
// JSON (localStorage or an imported .arke archive) — date fields come back
// as ISO strings, not Date instances, until hydrateMemory() converts them.
type SerializedReply = Omit<Reply, 'timestamp'> & { timestamp: string };
type SerializedMemory = Omit<Memory, 'dateAdded' | 'lastViewed' | 'replies'> & {
  dateAdded: string;
  lastViewed?: string;
  replies?: SerializedReply[];
};

function hydrateMemory(m: SerializedMemory): Memory {
  return {
    ...m,
    dateAdded: new Date(m.dateAdded),
    lastViewed: m.lastViewed ? new Date(m.lastViewed) : undefined,
    replies: (m.replies || []).map((r) => ({ ...r, timestamp: new Date(r.timestamp) })),
  };
}

export function useArkE() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        // What's actually on disk has serialized (string) dates — Archive's
        // `Memory[]` shape only holds once hydrateMemory() has run.
        const parsed: Omit<Archive, 'memories'> & { memories?: SerializedMemory[] } = JSON.parse(raw);
        setMemories((parsed.memories || []).map(hydrateMemory));
      }
    } catch (e) {
      console.error('Load failed:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const persist = useCallback((next: Memory[]) => {
    try {
      const archive: Archive = { version: VERSION, memories: next, createdAt: new Date(), updatedAt: new Date() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(archive));
      setMemories(next);
    } catch (e) {
      console.error('Save failed:', e);
      // localStorage might be full - try clearing old views data
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        alert('Storage full. Try exporting and deleting older memories.');
      }
    }
  }, []);

  const addMemory = useCallback(async (data: {
    photoUrl: string;
    thumbnailUrl: string;
    story: string;
    mood: Memory['mood'];
    location?: Memory['location'];
  }): Promise<Memory> => {
    const m: Memory = {
      id: generateId(),
      photoUrl: data.photoUrl,
      thumbnailUrl: data.thumbnailUrl,
      story: data.story,
      mood: data.mood,
      location: data.location,
      replies: [],
      dateAdded: new Date(),
      timesViewed: 0,
    };
    persist([m, ...memories]);
    return m;
  }, [memories, persist]);

  const updateMemory = useCallback((id: string, updates: Partial<Pick<Memory, 'story' | 'mood' | 'location' | 'photoUrl' | 'thumbnailUrl'>>) => {
    persist(memories.map(m => m.id === id ? { ...m, ...updates } : m));
  }, [memories, persist]);

  const deleteMemory = useCallback((id: string) => {
    persist(memories.filter(m => m.id !== id));
  }, [memories, persist]);

  const addReply = useCallback((memoryId: string, data: { content: string; images?: string[]; links?: Reply['links']; parentReplyId?: string }) => {
    const memory = memories.find(m => m.id === memoryId);
    const parentReply = memory?.replies.find(r => r.id === data.parentReplyId);
    const reply: Reply = {
      id: generateId(),
      content: data.content,
      timestamp: new Date(),
      layer: parentReply ? parentReply.layer + 1 : 0,
      parentReplyId: data.parentReplyId,
      images: data.images || [],
      links: data.links || [],
    };
    persist(memories.map(m => m.id === memoryId ? { ...m, replies: [reply, ...m.replies] } : m));
  }, [memories, persist]);

  const editReply = useCallback((memoryId: string, replyId: string, updates: { content?: string; images?: string[]; links?: Reply['links'] }) => {
    persist(memories.map(m => m.id === memoryId
      ? { ...m, replies: m.replies.map(r => r.id === replyId ? { ...r, ...updates } : r) }
      : m
    ));
  }, [memories, persist]);

  const deleteReply = useCallback((memoryId: string, replyId: string) => {
    const memory = memories.find(m => m.id === memoryId);
    if (!memory) return;
    const idsToRemove = new Set<string>([replyId]);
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

    persist(memories.map(m => m.id === memoryId
      ? { ...m, replies: m.replies.filter(r => !idsToRemove.has(r.id)) }
      : m
    ));
  }, [memories, persist]);

  const incrementViews = useCallback((id: string) => {
    persist(memories.map(m => m.id === id ? { ...m, timesViewed: m.timesViewed + 1, lastViewed: new Date() } : m));
  }, [memories, persist]);

  const importArchiveFromJSON = useCallback(async (jsonText: string): Promise<void> => {
    const data: { memories?: SerializedMemory[] } = JSON.parse(jsonText);
    if (!data || typeof data !== 'object' || !Array.isArray(data.memories)) {
      throw new Error('Invalid archive JSON');
    }
    persist((data.memories || []).map(hydrateMemory));
  }, [persist]);

  const exportArchiveAsZip = useCallback(async () => {
    const zip = new JSZip();
    const archiveData: Archive = {
      version: VERSION,
      memories,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    zip.file('memories.json', JSON.stringify(archiveData, null, 2));
    const imagesFolder = zip.folder('images');

    const addDataUrlImage = (dataUrl: string, filename: string) => {
      const [header, data] = dataUrl.split(',');
      const mimeMatch = header.match(/image\/(\w+)/);
      const ext = mimeMatch ? mimeMatch[1] : 'png';
      imagesFolder?.file(`${filename}.${ext}`, data, { base64: true });
    };

    for (const memory of memories) {
      if (memory.photoUrl && memory.photoUrl.startsWith('data:image')) {
        addDataUrlImage(memory.photoUrl, `${memory.id}_photo`);
      }
      if (memory.thumbnailUrl && memory.thumbnailUrl !== memory.photoUrl && memory.thumbnailUrl.startsWith('data:image')) {
        addDataUrlImage(memory.thumbnailUrl, `${memory.id}_thumb`);
      }
      for (const reply of memory.replies) {
        if (reply.images) {
          for (let idx = 0; idx < reply.images.length; idx += 1) {
            const img = reply.images[idx];
            if (typeof img === 'string' && img.startsWith('data:image')) {
              addDataUrlImage(img, `${memory.id}_reply_${reply.id}_${idx}`);
            }
          }
        }
      }
    }

    const blob = await zip.generateAsync({ type: 'blob' });
    saveAs(blob, `arke-archive-${new Date().toISOString().split('T')[0]}.zip`);
  }, [memories]);

  const importArchiveFromZip = useCallback(async (file: File): Promise<void> => {
    const zip = await JSZip.loadAsync(file);
    const jsonFile = zip.file('memories.json') || zip.file('archive.json') || zip.file('arke-archive.json');
    if (!jsonFile) {
      throw new Error('No archive file found in ZIP');
    }
    const text = await jsonFile.async('string');
    await importArchiveFromJSON(text);
  }, [importArchiveFromJSON]);

  const resetArchive = useCallback(() => {
    persist([]);
  }, [persist]);

  return {
    memories,
    isLoading,
    hasMemories: memories.length > 0,
    addMemory,
    updateMemory,
    deleteMemory,
    addReply,
    editReply,
    deleteReply,
    incrementViews,
    exportArchiveAsZip,
    importArchiveFromZip,
    resetArchive,
  };
}
