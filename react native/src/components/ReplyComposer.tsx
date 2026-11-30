// src/components/ReplyComposer.tsx
//
// Ported from web/src/components/memory/MemoryView.tsx's ReplyComposer
// (also mirrors arke_flutter/lib/widgets/reply_composer.dart). Used both
// for the top-level "reply to your past self" box and for replying to a
// reply / editing a reply — one component, three uses, same as both other
// platforms.

import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import uuid from 'react-native-uuid';

import { LinkPreview } from '../models/types';
import { AppColors } from '../theme/colors';
import { AppTextStyles, mono } from '../theme/textStyles';
import { MediaStore } from '../data/mediaStore';
import { detectLink } from '../utils/linkUtils';
import { BottomSheet, BottomSheetItem } from './BottomSheet';

export interface ReplyComposerInitial {
  content: string; // display text, <br/> already converted to \n by caller
  imagePaths?: string[];
  links?: LinkPreview[];
}

interface ReplyComposerProps {
  onSubmit: (content: string, imagePaths: string[], links: LinkPreview[]) => void;
  onCancel: () => void;
  initial?: ReplyComposerInitial;
  label?: string;
}

export function ReplyComposer({ onSubmit, onCancel, initial, label }: ReplyComposerProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial?.content ?? '');
  const [imagePaths, setImagePaths] = useState<string[]>(initial?.imagePaths ?? []);
  const [links, setLinks] = useState<LinkPreview[]>(initial?.links ?? []);
  const [linkInput, setLinkInput] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);
  const [isAttaching, setIsAttaching] = useState(false);

  const canSubmit = text.trim().length > 0 || imagePaths.length > 0 || links.length > 0;

  const addLink = () => {
    const raw = linkInput.trim();
    if (!raw) return;
    const full = raw.startsWith('http') ? raw : `https://${raw}`;
    setLinks((prev) => [...prev, detectLink(full)]);
    setLinkInput('');
    setShowLinkInput(false);
  };

  const pickFrom = async (source: 'camera' | 'library') => {
    setPhotoPickerOpen(false);
    const permission =
      source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result =
      source === 'camera' ? await ImagePicker.launchCameraAsync({ quality: 1 }) : await ImagePicker.launchImageLibraryAsync({ quality: 1 });
    if (result.canceled || result.assets.length === 0) return;

    setIsAttaching(true);
    try {
      const saved = await MediaStore.compressAndSave(result.assets[0].uri, `reply_${uuid.v4()}`);
      setImagePaths((prev) => [...prev, saved.photoPath]);
    } finally {
      setIsAttaching(false);
    }
  };

  const removeImage = (index: number) => setImagePaths((prev) => prev.filter((_, i) => i !== index));
  const removeLink = (index: number) => setLinks((prev) => prev.filter((_, i) => i !== index));

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed && imagePaths.length === 0 && links.length === 0) return;
    onSubmit(trimmed, imagePaths, links);
  };

  return (
    <View>
      <Text style={AppTextStyles.label()}>{label ?? t('memoryView.whatWouldYouTell')}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        numberOfLines={3}
        autoFocus
        placeholder={t('memoryView.writeToYourself') ?? undefined}
        placeholderTextColor={AppColors.white20}
        style={[styles.textInput, mono({ fontSize: 13, color: AppColors.white80 })]}
      />

      {imagePaths.length > 0 && (
        <View style={styles.imageRow}>
          {imagePaths.map((path, i) => (
            <AttachedImage key={path} relativePath={path} onRemove={() => removeImage(i)} />
          ))}
        </View>
      )}

      {links.length > 0 && (
        <View style={{ gap: 8, marginTop: 10 }}>
          {links.map((link, i) => (
            <RemovableLinkChip key={link.url + i} link={link} onRemove={() => removeLink(i)} />
          ))}
        </View>
      )}

      {showLinkInput && (
        <View style={styles.linkInputRow}>
          <TextInput
            value={linkInput}
            onChangeText={setLinkInput}
            autoFocus
            onSubmitEditing={addLink}
            placeholder={t('memoryView.linkPlaceholder') ?? undefined}
            placeholderTextColor={AppColors.white20}
            style={[styles.linkInput, mono({ fontSize: 12, color: AppColors.white70 })]}
          />
          <Pressable onPress={addLink} hitSlop={8}>
            <Text style={mono({ fontSize: 11, color: AppColors.white60 })}>{t('memoryView.add')}</Text>
          </Pressable>
          <Pressable onPress={() => setShowLinkInput(false)} hitSlop={8} style={{ marginLeft: 8 }}>
            <Text style={mono({ fontSize: 12, color: AppColors.white30 })}>✕</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.actionsRow}>
        <View style={styles.actionsLeft}>
          <Pressable disabled={isAttaching} onPress={() => setPhotoPickerOpen(true)} hitSlop={6}>
            <Text style={mono({ fontSize: 11, color: AppColors.white30 })}>{isAttaching ? '…' : t('memoryView.photoButton')}</Text>
          </Pressable>
          <Pressable onPress={() => setShowLinkInput((v) => !v)} hitSlop={6}>
            <Text style={mono({ fontSize: 11, color: AppColors.white30 })}>🔗 {t('memoryView.link')}</Text>
          </Pressable>
        </View>
        <View style={styles.actionsRight}>
          <Pressable onPress={onCancel} hitSlop={6}>
            <Text style={mono({ fontSize: 12, color: AppColors.white30 })}>{t('memoryView.cancel')}</Text>
          </Pressable>
          <Pressable disabled={!canSubmit} onPress={submit} style={[styles.sendButton, { backgroundColor: canSubmit ? AppColors.white10 : AppColors.white05 }]}>
            <Text style={mono({ fontSize: 12, color: AppColors.white70 })}>{t('memoryView.send')}</Text>
          </Pressable>
        </View>
      </View>

      <BottomSheet visible={photoPickerOpen} onClose={() => setPhotoPickerOpen(false)}>
        <BottomSheetItem label={t('addMemory.camera')} onPress={() => pickFrom('camera')} />
        <BottomSheetItem label={t('addMemory.photoLibrary')} onPress={() => pickFrom('library')} />
      </BottomSheet>
    </View>
  );
}

function AttachedImage({ relativePath, onRemove }: { relativePath: string; onRemove: () => void }) {
  return (
    <View style={styles.attachedImageWrap}>
      <Image source={{ uri: MediaStore.uriFor(relativePath) }} style={styles.attachedImage} />
      <Pressable onPress={onRemove} style={styles.removeBadge} hitSlop={6}>
        <Text style={mono({ fontSize: 9, color: AppColors.white60 })}>✕</Text>
      </Pressable>
    </View>
  );
}

const LINK_ICON: Record<LinkPreview['type'], string> = { youtube: '▶', vimeo: '▶', image: '🖼', video: '🎬', link: '🔗' };

function RemovableLinkChip({ link, onRemove }: { link: LinkPreview; onRemove: () => void }) {
  return (
    <View>
      <View style={styles.staticLinkChip}>
        <Text style={{ fontSize: 14 }}>{LINK_ICON[link.type]}</Text>
        <Text numberOfLines={1} style={[mono({ fontSize: 11, color: AppColors.white40 }), { flex: 1, marginLeft: 8 }]}>
          {link.url}
        </Text>
      </View>
      <Pressable onPress={onRemove} style={styles.removeLinkBadge} hitSlop={6}>
        <Text style={mono({ fontSize: 10, color: AppColors.white50 })}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  textInput: { minHeight: 70, backgroundColor: AppColors.white05, borderRadius: 12, borderWidth: 1, borderColor: AppColors.white10, padding: 12, marginTop: 8, textAlignVertical: 'top' },
  imageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  attachedImageWrap: { width: 64, height: 64 },
  attachedImage: { width: 64, height: 64, borderRadius: 10 },
  removeBadge: { position: 'absolute', top: -6, right: -6, width: 18, height: 18, borderRadius: 9, backgroundColor: '#000', borderWidth: 1, borderColor: AppColors.white20, alignItems: 'center', justifyContent: 'center' },
  linkInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  linkInput: { flex: 1, backgroundColor: AppColors.white05, borderRadius: 10, borderWidth: 1, borderColor: AppColors.white10, paddingHorizontal: 12, paddingVertical: 8 },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  actionsLeft: { flexDirection: 'row', gap: 16 },
  actionsRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sendButton: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  staticLinkChip: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: AppColors.white05, borderWidth: 1, borderColor: AppColors.white10, borderRadius: 10 },
  removeLinkBadge: { position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.6)', borderWidth: 1, borderColor: AppColors.white20, alignItems: 'center', justifyContent: 'center' },
});
