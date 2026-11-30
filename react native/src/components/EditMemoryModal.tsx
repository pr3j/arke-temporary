// src/components/EditMemoryModal.tsx
//
// Ported from web/src/components/memory/MemoryView.tsx's EditMemoryModal
// (also mirrors arke_flutter/lib/screens/edit_memory_modal.dart).
// Mood-chip picker + custom-mood create/edit/delete reuses the exact same
// pattern as AddMemoryModal.tsx (Alert.alert action sheet instead of web's
// hover-revealed icons — see that file's header for why).

import React, { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import uuid from 'react-native-uuid';

import { Memory, MemoryLocation, MoodDefinition } from '../models/types';
import { AppColors } from '../theme/colors';
import { AppTextStyles, mono } from '../theme/textStyles';
import { MediaStore } from '../data/mediaStore';
import { useMoodsStore } from '../state/moodsStore';
import { BottomSheet, BottomSheetItem } from './BottomSheet';
import { CreateMoodForm, MoodFormData } from './CreateMoodForm';

export interface MemoryEditResult {
  story: string;
  mood: string;
  location?: MemoryLocation;
  clearLocation: boolean;
  photoPath?: string;
  thumbnailPath?: string;
}

interface EditMemoryModalProps {
  memory: Memory;
  onSave: (result: MemoryEditResult) => void;
  onClose: () => void;
}

function colorWithOpacity6(hex: string): string {
  const cleaned = hex.replace('#', '');
  const r = parseInt(cleaned.substring(0, 2), 16);
  const g = parseInt(cleaned.substring(2, 4), 16);
  const b = parseInt(cleaned.substring(4, 6), 16);
  return `rgba(${r},${g},${b},0.6)`;
}

export function EditMemoryModal({ memory, onSave, onClose }: EditMemoryModalProps) {
  const { t } = useTranslation();
  const allMoods = useMoodsStore((s) => s.allMoods);
  const addMood = useMoodsStore((s) => s.addMood);
  const editMood = useMoodsStore((s) => s.editMood);
  const deleteMood = useMoodsStore((s) => s.deleteMood);

  const [story, setStory] = useState(memory.story.replace(/<br\s*\/?>/gi, '\n'));
  const [locationName, setLocationName] = useState(memory.location?.name ?? '');
  const [mood, setMood] = useState(memory.mood);
  const [newPhotoPath, setNewPhotoPath] = useState<string | undefined>();
  const [newThumbnailPath, setNewThumbnailPath] = useState<string | undefined>();
  const [isCompressing, setIsCompressing] = useState(false);
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);

  const [showCreateMood, setShowCreateMood] = useState(false);
  const [editingCustomMood, setEditingCustomMood] = useState<string | null>(null);

  const pickFrom = async (source: 'camera' | 'library') => {
    setPhotoPickerOpen(false);
    const permission =
      source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result =
      source === 'camera' ? await ImagePicker.launchCameraAsync({ quality: 1 }) : await ImagePicker.launchImageLibraryAsync({ quality: 1 });
    if (result.canceled || result.assets.length === 0) return;

    setIsCompressing(true);
    try {
      const saved = await MediaStore.compressAndSave(result.assets[0].uri, uuid.v4() as string);
      setNewPhotoPath(saved.photoPath);
      setNewThumbnailPath(saved.thumbnailPath);
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSave = () => {
    const trimmedLocation = locationName.trim();
    onSave({
      story: story.trim().replace(/\n/g, '<br/>'),
      mood,
      location: trimmedLocation ? { name: trimmedLocation, lat: 0, lng: 0 } : undefined,
      clearLocation: !trimmedLocation,
      photoPath: newPhotoPath,
      thumbnailPath: newThumbnailPath,
    });
    onClose();
  };

  const handleMoodFormSave = (data: MoodFormData) => {
    if (editingCustomMood) {
      editMood(editingCustomMood, data);
    } else {
      setMood(addMood(data));
    }
    setShowCreateMood(false);
    setEditingCustomMood(null);
  };

  const handleMoodLongPress = (m: MoodDefinition) => {
    Alert.alert(m.label, undefined, [
      { text: 'Edit', onPress: () => { setEditingCustomMood(m.value); setShowCreateMood(true); } },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Delete this mood?', undefined, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => {
                deleteMood(m.value);
                if (mood === m.value) setMood('quiet-joy');
              },
            },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const editingMoodData: MoodFormData | undefined = editingCustomMood
    ? (() => {
        const m = allMoods.find((mm) => mm.value === editingCustomMood);
        return m ? { label: m.label, emoji: m.emoji, color: m.color } : undefined;
      })()
    : undefined;

  const displayThumbnail = newThumbnailPath ?? memory.thumbnailPath;

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={AppTextStyles.title()}>{t('common.edit')}</Text>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={mono({ fontSize: 13, color: AppColors.white50 })}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Text style={AppTextStyles.label()}>{t('memoryView.photo')}</Text>
            <View style={styles.photoRow}>
              <Image source={{ uri: MediaStore.uriFor(displayThumbnail) }} style={styles.photoThumb} />
              <View>
                <Pressable disabled={isCompressing} onPress={() => setPhotoPickerOpen(true)} style={styles.changePhotoButton}>
                  <Text style={mono({ fontSize: 11, color: AppColors.white50 })}>
                    {isCompressing ? t('addMemory.convertingToWebp') : t('addMemory.changePhoto')}
                  </Text>
                </Pressable>
                {newPhotoPath && (
                  <Text style={[mono({ fontSize: 10, color: AppColors.white25 }), { marginTop: 4 }]}>{t('memoryView.newPhotoReady')}</Text>
                )}
              </View>
            </View>

            <Text style={[AppTextStyles.label(), styles.sectionLabel]}>{t('memoryView.story')}</Text>
            <TextInput
              value={story}
              onChangeText={setStory}
              multiline
              numberOfLines={4}
              style={[styles.storyInput, mono({ fontSize: 13, color: AppColors.white80 })]}
            />

            <Text style={[AppTextStyles.label(), styles.sectionLabel]}>{t('memoryView.mood')}</Text>
            <View style={styles.moodRow}>
              {allMoods.map((m) => (
                <Pressable
                  key={m.value}
                  onPress={() => setMood(m.value)}
                  onLongPress={m.isCustom ? () => handleMoodLongPress(m) : undefined}
                  style={[
                    styles.moodChip,
                    {
                      backgroundColor: mood === m.value ? AppColors.white10 : AppColors.white05,
                      borderColor: mood === m.value ? colorWithOpacity6(m.color) : AppColors.white08,
                    },
                  ]}
                >
                  {!m.isCustom && <View style={[styles.moodDot, { backgroundColor: m.color }]} />}
                  <Text style={{ fontSize: 12 }}>{m.emoji}</Text>
                  <Text style={mono({ fontSize: 12, color: mood === m.value ? AppColors.white80 : AppColors.white40 })}>
                    {m.isCustom ? m.label : t(`memory.mood.${m.value}`)}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => {
                  setEditingCustomMood(null);
                  setShowCreateMood(true);
                }}
                style={styles.addMoodChip}
              >
                <Text style={mono({ fontSize: 12, color: AppColors.white30 })}>+</Text>
              </Pressable>
            </View>
            {showCreateMood && (
              <View style={{ marginTop: 8 }}>
                <CreateMoodForm
                  initial={editingMoodData}
                  onSave={handleMoodFormSave}
                  onCancel={() => {
                    setShowCreateMood(false);
                    setEditingCustomMood(null);
                  }}
                />
              </View>
            )}

            <View style={styles.locationLabelRow}>
              <Text style={AppTextStyles.label()}>{t('memoryView.location')}</Text>
              <Text style={mono({ fontSize: 9, color: AppColors.white15 })}>{t('memoryView.optional')}</Text>
            </View>
            <TextInput
              value={locationName}
              onChangeText={setLocationName}
              placeholder={t('memoryView.locationPlaceholder') ?? undefined}
              placeholderTextColor={AppColors.white20}
              style={[styles.locationInput, mono({ fontSize: 13, color: AppColors.white70 })]}
            />
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={[styles.footerButton, { backgroundColor: AppColors.white05 }]}>
              <Text style={mono({ fontSize: 13, color: AppColors.white50 })}>{t('memoryView.cancel')}</Text>
            </Pressable>
            <Pressable onPress={handleSave} style={[styles.footerButton, { backgroundColor: AppColors.white10 }]}>
              <Text style={mono({ fontSize: 13, color: AppColors.white80 })}>{t('memoryView.save')}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <BottomSheet visible={photoPickerOpen} onClose={() => setPhotoPickerOpen(false)}>
        <BottomSheetItem label={t('addMemory.camera')} onPress={() => pickFrom('camera')} />
        <BottomSheetItem label={t('addMemory.photoLibrary')} onPress={() => pickFrom('library')} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: AppColors.background, opacity: 0.85 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxWidth: 480, width: '100%', alignSelf: 'center', backgroundColor: AppColors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: AppColors.white10, maxHeight: '90%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  closeButton: { width: 28, height: 28, borderRadius: 14, backgroundColor: AppColors.white05, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 20 },
  photoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  photoThumb: { width: 64, height: 64, borderRadius: 12 },
  changePhotoButton: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: AppColors.white05, borderRadius: 8 },
  sectionLabel: { marginTop: 20, marginBottom: 8 },
  storyInput: { minHeight: 90, backgroundColor: AppColors.white05, borderRadius: 12, borderWidth: 1, borderColor: AppColors.white10, padding: 12, textAlignVertical: 'top' },
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moodChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  moodDot: { width: 6, height: 6, borderRadius: 3 },
  addMoodChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: AppColors.white15 },
  locationLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20, marginBottom: 8 },
  locationInput: { backgroundColor: AppColors.white05, borderRadius: 12, borderWidth: 1, borderColor: AppColors.white10, paddingHorizontal: 16, paddingVertical: 12 },
  footer: { flexDirection: 'row', gap: 12, padding: 20, borderTopWidth: 1, borderTopColor: AppColors.white05 },
  footerButton: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
});
