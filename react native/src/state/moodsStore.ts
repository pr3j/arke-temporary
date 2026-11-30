// src/state/moodsStore.ts
//
// Reactive wrapper around MoodRepository, mirroring useMoods.ts's public
// interface (and arke_flutter/lib/providers/mood_provider.dart) —
// allMoods/addMood/editMood/deleteMood.

import { create } from 'zustand';
import { MoodRepository } from '../data/moodRepository';
import { MoodDefinition } from '../models/types';

interface MoodsState {
  allMoods: MoodDefinition[];

  /** Returns the new mood's value so callers can auto-select it, same as
   * the web app's AddMemoryModal/EditMemoryModal (and Flutter's) do. */
  addMood: (args: { label: string; emoji: string; color: string }) => string;
  editMood: (value: string, updates: { label?: string; emoji?: string; color?: string }) => void;
  deleteMood: (value: string) => void;
}

export const useMoodsStore = create<MoodsState>((set) => ({
  allMoods: MoodRepository.allMoods(),

  addMood: (args) => {
    const value = MoodRepository.addMood(args);
    set({ allMoods: MoodRepository.allMoods() });
    return value;
  },

  editMood: (value, updates) => {
    MoodRepository.editMood(value, updates);
    set({ allMoods: MoodRepository.allMoods() });
  },

  deleteMood: (value) => {
    MoodRepository.deleteMood(value);
    set({ allMoods: MoodRepository.allMoods() });
  },
}));
