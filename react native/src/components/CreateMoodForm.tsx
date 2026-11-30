// src/components/CreateMoodForm.tsx
//
// Ported from CreateMoodForm.tsx (web) / create_mood_form.dart (Flutter) —
// emoji + name + color inputs, cancel/save. Shared between AddMemoryModal
// and MemoryView's edit flow (once that's built), same as both other
// platforms consolidated it into one component used by both instead of
// duplicating the inline form.

import React, { useState } from 'react';
import { StyleSheet, TextInput, View, Pressable, Text } from 'react-native';
import { AppColors, colorWithOpacity } from '../theme/colors';
import { mono, monoFontFamily } from '../theme/textStyles';
import { BottomSheet } from './BottomSheet';

export interface MoodFormData {
  label: string;
  emoji: string;
  color: string; // hex, e.g. '#6bc577'
}

// Same fixed swatch set as a typical `<input type="color">` quick-pick (and
// Flutter's version) — a full custom color wheel isn't worth the extra
// dependency here.
const SWATCHES = ['#4a6fa5', '#6bc577', '#d4a53c', '#9999bb', '#c57bb5', '#e05d5d', '#5dc9e0', '#e0a15d', '#8f5de0', '#5de0a1'];

interface CreateMoodFormProps {
  initial?: MoodFormData;
  onSave: (data: MoodFormData) => void;
  onCancel: () => void;
}

export function CreateMoodForm({ initial, onSave, onCancel }: CreateMoodFormProps) {
  const [label, setLabel] = useState(initial?.label ?? '');
  const [emoji, setEmoji] = useState(initial?.emoji ?? '😌');
  const [color, setColor] = useState(initial?.color ?? '#6bc577');
  const [pickerOpen, setPickerOpen] = useState(false);

  const handleSave = () => {
    const trimmedLabel = label.trim();
    if (!trimmedLabel) return;
    const trimmedEmoji = emoji.trim();
    onSave({ label: trimmedLabel, emoji: trimmedEmoji || '😌', color });
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TextInput
          value={emoji}
          onChangeText={setEmoji}
          maxLength={4}
          textAlign="center"
          style={[styles.emojiInput, { fontSize: 18 }]}
        />
        <TextInput
          value={label}
          onChangeText={setLabel}
          autoFocus
          placeholder="Mood name"
          placeholderTextColor={AppColors.white20}
          style={[styles.labelInput, mono({ fontSize: 13, color: AppColors.white80 })]}
        />
        <Pressable onPress={() => setPickerOpen(true)} style={[styles.swatchButton, { backgroundColor: color }]} />
      </View>
      <View style={styles.actions}>
        <Pressable onPress={onCancel} style={styles.cancelButton}>
          <Text style={mono({ fontSize: 10, color: AppColors.white40 })}>Cancel</Text>
        </Pressable>
        <Pressable onPress={handleSave} style={styles.saveButton}>
          <Text style={mono({ fontSize: 10, color: AppColors.white80 })}>Save</Text>
        </Pressable>
      </View>

      <BottomSheet visible={pickerOpen} onClose={() => setPickerOpen(false)}>
        <View style={styles.swatchGrid}>
          {SWATCHES.map((hex) => (
            <Pressable
              key={hex}
              onPress={() => {
                setColor(hex);
                setPickerOpen(false);
              }}
              style={[styles.swatchOption, { backgroundColor: hex }]}
            />
          ))}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
    backgroundColor: AppColors.white05,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.white10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emojiInput: {
    width: 40,
    height: 40,
    backgroundColor: AppColors.white05,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: AppColors.white10,
    fontFamily: monoFontFamily,
    color: AppColors.white80,
  },
  labelInput: {
    flex: 1,
    height: 40,
    backgroundColor: AppColors.white05,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: AppColors.white10,
    paddingHorizontal: 12,
  },
  swatchButton: { width: 40, height: 40, borderRadius: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  cancelButton: { paddingHorizontal: 10, paddingVertical: 6 },
  saveButton: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: AppColors.white10, borderRadius: 6 },
  swatchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 20 },
  swatchOption: { width: 40, height: 40, borderRadius: 20 },
});

// colorWithOpacity re-exported for call sites that need mood-color
// swatches at reduced opacity (mood chip borders, etc.) without importing
// theme/colors directly everywhere.
export { colorWithOpacity };
