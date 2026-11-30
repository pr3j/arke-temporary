// src/components/AddMemoryModal.tsx
//
// Ported from AddMemoryModal.tsx (web) / add_memory_modal.dart (Flutter):
// photo → story (+mood+location) → done, same three-step flow. Two
// deliberate behavior/UI differences from web, both already established
// (and explained in more depth) in the Flutter port — carried over
// unchanged rather than re-decided:
//
// 1. Camera-vs-gallery choice via a BottomSheet before picking (web's
//    plain <input type="file"> doesn't need this; native mobile does).
// 2. This component owns its own close timing after save instead of
//    racing a parent that closes immediately — the "done" step's
//    checkmark is actually visible here, where on web it's rarely seen.

import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import uuid from 'react-native-uuid';

import { AppColors } from '../theme/colors';
import { mono, AppTextStyles } from '../theme/textStyles';
import { MediaStore } from '../data/mediaStore';
import { useMemoriesStore } from '../state/memoriesStore';
import { useMoodsStore } from '../state/moodsStore';
import { MoodDefinition } from '../models/types';
import { BottomSheet, BottomSheetItem } from './BottomSheet';
import { CreateMoodForm, MoodFormData } from './CreateMoodForm';

type Step = 'photo' | 'story' | 'done';

function formatBytes(b: number): string {
  return b > 1e6 ? `${(b / 1e6).toFixed(1)}MB` : `${Math.round(b / 1024)}KB`;
}

interface AddMemoryModalProps {
  onClose: () => void;
}

export function AddMemoryModal({ onClose }: AddMemoryModalProps) {
  const { t } = useTranslation();
  const addMemory = useMemoriesStore((s) => s.addMemory);
  const allMoods = useMoodsStore((s) => s.allMoods);
  const addMood = useMoodsStore((s) => s.addMood);
  const editMood = useMoodsStore((s) => s.editMood);
  const deleteMood = useMoodsStore((s) => s.deleteMood);

  const [step, setStep] = useState<Step>('photo');
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);

  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [thumbnailPath, setThumbnailPath] = useState<string | null>(null);
  const [origSize, setOrigSize] = useState<number | null>(null);
  const [compSize, setCompSize] = useState<number | null>(null);

  const [story, setStory] = useState('');
  const [location, setLocation] = useState('');
  const [mood, setMood] = useState('quiet-joy');

  const [showCreateMood, setShowCreateMood] = useState(false);
  const [editingCustomMood, setEditingCustomMood] = useState<string | null>(null);

  const pickFrom = async (source: 'camera' | 'library') => {
    setPhotoPickerOpen(false);
    const permission =
      source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({ quality: 1 });
    if (result.canceled || result.assets.length === 0) return;

    await handlePicked(result.assets[0].uri);
  };

  const handlePicked = async (sourceUri: string) => {
    setIsCompressing(true);
    try {
      const origInfo = await FileSystem.getInfoAsync(sourceUri);
      const idPrefix = uuid.v4() as string; // unique local filename, independent of the eventual memory id — see arkeRepository.ts's export step for the {memoryId}_photo naming convention that gets applied later
      const result = await MediaStore.compressAndSave(sourceUri, idPrefix);
      const compInfo = await FileSystem.getInfoAsync(MediaStore.uriFor(result.photoPath));

      setPhotoPath(result.photoPath);
      setThumbnailPath(result.thumbnailPath);
      setOrigSize(origInfo.exists ? origInfo.size : null);
      setCompSize(compInfo.exists ? compInfo.size : null);
      setStep('story');
    } catch {
      Alert.alert(t('addMemory.imageCompressionFailed'));
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSave = async () => {
    if (!photoPath || !thumbnailPath || !story.trim()) return;
    setIsSaving(true);
    try {
      const trimmedLocation = location.trim();
      await addMemory({
        photoPath,
        thumbnailPath,
        story: story.trim().replace(/\n/g, '<br/>'),
        mood,
        location: trimmedLocation ? { name: trimmedLocation, lat: 0, lng: 0 } : undefined,
      });
      setStep('done');
      // Owning the close timing here (rather than the parent closing
      // immediately) means the "saved" checkmark actually gets seen — see
      // file header.
      setTimeout(onClose, 1100);
    } catch (e) {
      Alert.alert(`${t('addMemory.saveFailed')}: ${t('addMemory.unknown')} (${String(e)})`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleMoodActions = (m: MoodDefinition) => {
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

  const handleMoodFormSave = (data: MoodFormData) => {
    if (editingCustomMood) {
      editMood(editingCustomMood, data);
    } else {
      setMood(addMood(data));
    }
    setShowCreateMood(false);
    setEditingCustomMood(null);
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={step !== 'done' ? onClose : undefined} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              {step === 'story' && (
                <Pressable onPress={() => setStep('photo')} hitSlop={8}>
                  <Text style={{ color: AppColors.white50, fontSize: 16 }}>←</Text>
                </Pressable>
              )}
              <Text style={AppTextStyles.title()}>
                {step === 'photo' ? t('addMemory.title') : step === 'story' ? t('addMemory.yourStory') : t('addMemory.saved')}
              </Text>
            </View>
            {step !== 'done' && (
              <Pressable onPress={onClose} style={styles.closeButton}>
                <Text style={mono({ fontSize: 13, color: AppColors.white50 })}>✕</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.stepDots}>
            {(['photo', 'story'] as Step[]).map((s) => (
              <View
                key={s}
                style={[
                  styles.stepDot,
                  { backgroundColor: step === 'done' || stepIndex(step) >= stepIndex(s) ? AppColors.white40 : AppColors.white10 },
                ]}
              />
            ))}
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {step === 'photo' && (
              <PhotoStep
                isCompressing={isCompressing}
                onPick={() => setPhotoPickerOpen(true)}
                origSize={origSize}
                compSize={compSize}
                t={t}
              />
            )}
            {step === 'story' && (
              <StoryStep
                thumbnailPath={thumbnailPath}
                story={story}
                setStory={setStory}
                onChangePhoto={() => {
                  setStep('photo');
                  setPhotoPath(null);
                  setThumbnailPath(null);
                }}
                mood={mood}
                setMood={setMood}
                allMoods={allMoods}
                showCreateMood={showCreateMood}
                onOpenCreateMood={() => {
                  setEditingCustomMood(null);
                  setShowCreateMood(true);
                }}
                editingMoodData={editingMoodData}
                onMoodFormSave={handleMoodFormSave}
                onMoodFormCancel={() => {
                  setShowCreateMood(false);
                  setEditingCustomMood(null);
                }}
                onMoodLongPress={handleMoodActions}
                location={location}
                setLocation={setLocation}
                t={t}
              />
            )}
            {step === 'done' && <DoneStep t={t} />}
          </ScrollView>

          {step === 'story' && (
            <View style={styles.saveButtonWrap}>
              <Pressable
                disabled={!story.trim() || isSaving}
                onPress={handleSave}
                style={[styles.saveButton, { opacity: story.trim() && !isSaving ? 1 : 0.5 }]}
              >
                <Text style={mono({ fontSize: 13, color: AppColors.white80 })}>{isSaving ? t('addMemory.saving') : t('addMemory.saveMemory')}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>

      <BottomSheet visible={photoPickerOpen} onClose={() => setPhotoPickerOpen(false)}>
        <BottomSheetItem label={t('addMemory.camera')} onPress={() => pickFrom('camera')} />
        <BottomSheetItem label={t('addMemory.photoLibrary')} onPress={() => pickFrom('library')} />
      </BottomSheet>
    </View>
  );
}

function stepIndex(s: Step): number {
  return s === 'photo' ? 0 : s === 'story' ? 1 : 2;
}

function PhotoStep({
  isCompressing,
  onPick,
  origSize,
  compSize,
  t,
}: {
  isCompressing: boolean;
  onPick: () => void;
  origSize: number | null;
  compSize: number | null;
  t: (key: string) => string;
}) {
  return (
    <View>
      <Pressable disabled={isCompressing} onPress={onPick} style={styles.photoDropzone}>
        <Text style={{ fontSize: 32 }}>📷</Text>
        <Text style={mono({ fontSize: 13, color: AppColors.white50 })}>{t('addMemoryModal.tapToChoose')}</Text>
        <Text style={mono({ fontSize: 11, color: AppColors.white20 })}>{t('addMemoryModal.orDropHere')}</Text>
        {isCompressing && (
          <View style={styles.compressingOverlay}>
            <ActivityIndicator color={AppColors.white70} />
            <Text style={mono({ fontSize: 11, color: AppColors.white50 })}>{t('addMemory.convertingToWebp')}</Text>
          </View>
        )}
      </Pressable>
      {origSize != null && compSize != null && (
        <Text style={[mono({ fontSize: 10, color: AppColors.white25 }), { marginTop: 8 }]}>
          {formatBytes(origSize)} → {formatBytes(compSize)} · {Math.round((1 - compSize / origSize) * 100)}% {t('addMemory.smaller')}
        </Text>
      )}
    </View>
  );
}

function StoryStep(props: {
  thumbnailPath: string | null;
  story: string;
  setStory: (s: string) => void;
  onChangePhoto: () => void;
  mood: string;
  setMood: (m: string) => void;
  allMoods: MoodDefinition[];
  showCreateMood: boolean;
  onOpenCreateMood: () => void;
  editingMoodData?: MoodFormData;
  onMoodFormSave: (data: MoodFormData) => void;
  onMoodFormCancel: () => void;
  onMoodLongPress: (m: MoodDefinition) => void;
  location: string;
  setLocation: (l: string) => void;
  t: (key: string) => string;
}) {
  const { thumbnailPath, story, setStory, onChangePhoto, mood, setMood, allMoods, showCreateMood, onOpenCreateMood, editingMoodData, onMoodFormSave, onMoodFormCancel, onMoodLongPress, location, setLocation, t } = props;

  return (
    <View>
      {thumbnailPath && (
        <View style={styles.photoPreviewRow}>
          <Image source={{ uri: MediaStore.uriFor(thumbnailPath) }} style={styles.photoThumb} />
          <View style={{ flex: 1 }}>
            <Text style={mono({ fontSize: 11, color: AppColors.white30 })}>{t('addMemoryModal.photoReady')}</Text>
            <Pressable onPress={onChangePhoto}>
              <Text style={mono({ fontSize: 10, color: AppColors.white20 })}>{t('addMemory.changePhoto')}</Text>
            </Pressable>
          </View>
        </View>
      )}

      <Text style={[AppTextStyles.label(), styles.sectionLabel]}>{t('addMemory.yourStory')}</Text>
      <TextInput
        value={story}
        onChangeText={setStory}
        multiline
        numberOfLines={4}
        autoFocus
        placeholder={t('addMemory.storyPlaceholder')}
        placeholderTextColor={AppColors.white20}
        style={[styles.storyInput, mono({ fontSize: 13, color: AppColors.white80 })]}
      />
      <Text style={[mono({ fontSize: 10, color: AppColors.white20 }), styles.charCount]}>{story.length}</Text>

      <Text style={[AppTextStyles.label(), styles.sectionLabel]}>{t('addMemoryModal.mood')}</Text>
      <View style={styles.moodRow}>
        {allMoods.map((m) => (
          <MoodChip key={m.value} mood={m} selected={mood === m.value} onPress={() => setMood(m.value)} onLongPress={() => m.isCustom && onMoodLongPress(m)} t={t} />
        ))}
        <Pressable onPress={onOpenCreateMood} style={styles.addMoodChip}>
          <Text style={mono({ fontSize: 12, color: AppColors.white30 })}>+</Text>
        </Pressable>
      </View>
      {showCreateMood && (
        <View style={{ marginTop: 8 }}>
          <CreateMoodForm initial={editingMoodData} onSave={onMoodFormSave} onCancel={onMoodFormCancel} />
        </View>
      )}

      <View style={styles.locationLabelRow}>
        <Text style={AppTextStyles.label()}>{t('addMemoryModal.location')}</Text>
        <Text style={mono({ fontSize: 9, color: AppColors.white15 })}>{t('addMemoryModal.optional')}</Text>
      </View>
      <TextInput
        value={location}
        onChangeText={setLocation}
        placeholder={t('addMemoryModal.locationPlaceholder')}
        placeholderTextColor={AppColors.white20}
        style={[styles.locationInput, mono({ fontSize: 13, color: AppColors.white70 })]}
      />
    </View>
  );
}

function MoodChip({
  mood,
  selected,
  onPress,
  onLongPress,
  t,
}: {
  mood: MoodDefinition;
  selected: boolean;
  onPress: () => void;
  onLongPress: () => void;
  t: (key: string) => string;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={mood.isCustom ? onLongPress : undefined}
      style={[
        styles.moodChip,
        {
          backgroundColor: selected ? AppColors.white10 : AppColors.white05,
          borderColor: selected ? colorWithOpacity6(mood.color) : AppColors.white08,
        },
      ]}
    >
      {!mood.isCustom && <View style={[styles.moodDot, { backgroundColor: mood.color }]} />}
      <Text style={{ fontSize: 12 }}>{mood.emoji}</Text>
      <Text style={mono({ fontSize: 12, color: selected ? AppColors.white80 : AppColors.white40 })}>
        {mood.isCustom ? mood.label : t(`memory.mood.${mood.value}`)}
      </Text>
    </Pressable>
  );
}

// Local helper kept private to this file — full colorWithOpacity lives in
// theme/colors.ts; this just fixes the 0.6 alpha used for a selected
// mood chip's border, matching Flutter's `AppColors.fromHex(m.color).withOpacity(0.6)`.
function colorWithOpacity6(hex: string): string {
  const cleaned = hex.replace('#', '');
  const r = parseInt(cleaned.substring(0, 2), 16);
  const g = parseInt(cleaned.substring(2, 4), 16);
  const b = parseInt(cleaned.substring(4, 6), 16);
  return `rgba(${r},${g},${b},0.6)`;
}

function DoneStep({ t }: { t: (key: string) => string }) {
  return (
    <View style={styles.doneWrap}>
      <View style={styles.doneCircle}>
        <Text style={{ fontSize: 24, color: AppColors.white70 }}>✦</Text>
      </View>
      <Text style={mono({ fontSize: 13, color: AppColors.white70 })}>{t('addMemoryModal.memorySaved')}</Text>
      <Text style={mono({ fontSize: 11, color: AppColors.white30 })}>{t('addMemoryModal.willLiveForever')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: AppColors.scrim },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxWidth: 480, width: '100%', alignSelf: 'center', backgroundColor: AppColors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: AppColors.white10, maxHeight: '90%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  closeButton: { width: 28, height: 28, borderRadius: 14, backgroundColor: AppColors.white05, alignItems: 'center', justifyContent: 'center' },
  stepDots: { flexDirection: 'row', paddingHorizontal: 20, gap: 6 },
  stepDot: { flex: 1, height: 2, borderRadius: 2 },
  body: { padding: 20 },
  photoDropzone: { minHeight: 200, borderRadius: 16, borderWidth: 2, borderColor: AppColors.white15, alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 8 },
  compressingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 10 },
  photoPreviewRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  photoThumb: { width: 64, height: 64, borderRadius: 12 },
  sectionLabel: { marginTop: 16, marginBottom: 8 },
  storyInput: { minHeight: 90, backgroundColor: AppColors.white05, borderRadius: 12, borderWidth: 1, borderColor: AppColors.white10, padding: 12, textAlignVertical: 'top' },
  charCount: { textAlign: 'right', marginTop: 4 },
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moodChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  moodDot: { width: 6, height: 6, borderRadius: 3 },
  addMoodChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: AppColors.white15 },
  locationLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, marginBottom: 8 },
  locationInput: { backgroundColor: AppColors.white05, borderRadius: 12, borderWidth: 1, borderColor: AppColors.white10, paddingHorizontal: 16, paddingVertical: 12 },
  saveButtonWrap: { padding: 20, paddingTop: 12 },
  saveButton: { backgroundColor: AppColors.white10, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  doneWrap: { alignItems: 'center', paddingVertical: 24, gap: 4 },
  doneCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: AppColors.white10, borderWidth: 1, borderColor: AppColors.white20, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
});
