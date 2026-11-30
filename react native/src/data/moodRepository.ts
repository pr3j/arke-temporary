// src/data/moodRepository.ts
//
// Pure data-access layer, ported from web's useMoods.ts (also mirrors
// arke_flutter/lib/data/mood_repository.dart, which ported the same
// source). No React/store dependency here on purpose — the reactive
// wrapper for the UI lives in src/state/moodsStore.ts (not written yet),
// so this stays easy to reason about (and test) on its own.
//
// One MMKV instance, one entry per custom mood, keyed by the mood's
// `value` slug — an edit or delete only touches its own record, same as
// Flutter's per-key Hive box and unlike web's localStorage approach of
// rewriting one JSON array on every change.

import { MMKV } from 'react-native-mmkv';
import { DEFAULT_MOODS, MoodDefinition } from '../models/types';

const storage = new MMKV({ id: 'custom_moods' });

/** Same slugify rule as web's addMood (and Flutter's _slugify): lowercase,
 * non-alphanumeric runs collapsed to a single '-', leading/trailing '-'
 * trimmed, falling back to a timestamp-based id if that leaves nothing
 * (e.g. an emoji-only or symbols-only label). Exported (not just used
 * internally) so it can be unit-tested directly — see
 * src/__tests__/moodRepository.test.ts — without needing to mock MMKV. */
export function slugify(label: string): string {
  let slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
  if (!slug) {
    slug = `mood-${Date.now().toString(36)}`;
  }
  return slug;
}

export const MoodRepository = {
  customMoods(): MoodDefinition[] {
    return storage
      .getAllKeys()
      .map((key) => storage.getString(key))
      .filter((raw): raw is string => raw != null)
      .map((raw) => JSON.parse(raw) as MoodDefinition);
  },

  /** Default moods + custom moods, same order as web's `allMoods` (and
   * Flutter's) — defaults first, customs appended. */
  allMoods(): MoodDefinition[] {
    return [...DEFAULT_MOODS, ...this.customMoods()];
  },

  /** Returns the new mood's `value` so the caller can auto-select it, same
   * as web's AddMemoryModal/EditMemoryModal (and Flutter's) do after
   * creating a mood. */
  addMood({ label, emoji, color }: { label: string; emoji: string; color: string }): string {
    const value = slugify(label);
    const mood: MoodDefinition = { value, label, emoji, color, isCustom: true };
    storage.set(value, JSON.stringify(mood));
    return value;
  },

  editMood(value: string, updates: Partial<Pick<MoodDefinition, 'label' | 'emoji' | 'color'>>): void {
    const raw = storage.getString(value);
    if (raw == null) return;
    const existing = JSON.parse(raw) as MoodDefinition;
    const updated: MoodDefinition = { ...existing, ...updates };
    storage.set(value, JSON.stringify(updated));
  },

  deleteMood(value: string): void {
    storage.delete(value);
  },
};
