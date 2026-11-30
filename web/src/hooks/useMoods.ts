import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_MOODS, type MoodDefinition } from '../types';

const STORAGE_KEY = 'ark-e-custom-moods';

function loadCustom(): MoodDefinition[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

let cached: MoodDefinition[] | null = null;

function loadCustomCached(): MoodDefinition[] {
  if (cached) return cached;
  cached = loadCustom();
  return cached;
}

function persistCustom(moods: MoodDefinition[]) {
  cached = moods;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(moods));
}

export function useMoods() {
  const [customMoods, setCustomMoods] = useState<MoodDefinition[]>(loadCustomCached);

  useEffect(() => {
    persistCustom(customMoods);
  }, [customMoods]);

  // Stable reference unless customMoods actually changes, so components that
  // depend on it (useMemo/useCallback deps, React.memo comparisons) don't
  // needlessly recompute or re-render on every parent render.
  const allMoods: MoodDefinition[] = useMemo(() => [...DEFAULT_MOODS, ...customMoods], [customMoods]);

  const addMood = useCallback((data: { label: string; emoji: string; color: string }) => {
    const value = data.label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      || 'mood-' + Date.now().toString(36);
    const newMood: MoodDefinition = { value, label: data.label, emoji: data.emoji, color: data.color, isCustom: true };
    setCustomMoods(prev => [...prev, newMood]);
  }, []);

  const editMood = useCallback((value: string, updates: Partial<Omit<MoodDefinition, 'value'>>) => {
    setCustomMoods(prev => prev.map(m => m.value === value ? { ...m, ...updates } : m));
  }, []);

  const deleteMood = useCallback((value: string) => {
    setCustomMoods(prev => prev.filter(m => m.value !== value));
  }, []);

  return { allMoods, customMoods, addMood, editMood, deleteMood };
}
