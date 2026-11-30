// src/components/GiftScreen.tsx
//
// Ported from web/src/components/gift/TheGift.tsx (also mirrors
// arke_flutter/lib/screens/gift_screen.dart): a customizable gift-card
// preview (recipient, message, font, colors, background style, image fit)
// rendered from a memory, exported as a shareable image.
//
// Same two deliberate mobile adaptations as the Flutter port (both
// simplifications, not feature losses):
// 1. Web generates the card via html2canvas in two passes (low-res
//    preview, then full-res download) because the card isn't actually
//    on-screen at full fidelity until captured. Here the card *is* the
//    live on-screen view, so `react-native-view-shot` capturing it once is
//    the whole job — no separate preview pass needed.
// 2. Web triggers a browser download. Mobile has no filesystem download
//    folder in the same sense, so this hands the generated PNG to the OS
//    share sheet via `expo-sharing` — same role `share_plus` plays in the
//    Flutter port's archive export — letting the person save it to
//    Photos, AirDrop it, etc.

import React, { useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

import { Memory } from '../models/types';
import { AppColors } from '../theme/colors';
import { mono } from '../theme/textStyles';
import { MediaStore } from '../data/mediaStore';
import { BottomSheet } from './BottomSheet';

type BgStyle = 'dark' | 'light' | 'gradient';
type ImageFit = 'cover' | 'contain' | 'none';

const SWATCHES = ['#ffffff', '#000000', '#4a6fa5', '#6bc577', '#d4a53c', '#9999bb', '#c57bb5', '#e05d5d', '#5dc9e0', '#8f5de0'];

interface FontOption {
  label: string;
  // RN takes a single fontFamily, not a fallback list (see theme/textStyles.ts's
  // header for why) — first entry per platform is used, matching the
  // platform-appropriate face Flutter's fontFamilyFallback would resolve to.
  family: string;
}

const FONTS: FontOption[] = [
  { label: 'Mono', family: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' })! },
  { label: 'Sans', family: Platform.select({ ios: 'Helvetica Neue', android: 'sans-serif', default: 'sans-serif' })! },
  { label: 'Serif', family: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' })! },
  { label: 'Georgia', family: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' })! },
  { label: 'Courier New', family: Platform.select({ ios: 'Courier New', android: 'monospace', default: 'monospace' })! },
];

interface GiftScreenProps {
  memory: Memory;
  onClose: () => void;
}

export function GiftScreen({ memory, onClose }: GiftScreenProps) {
  const { t } = useTranslation();
  const viewShotRef = useRef<ViewShot>(null);

  const [recipient, setRecipient] = useState('');
  const [message, setMessage] = useState(t('gift.message'));
  const [font, setFont] = useState(FONTS[0]);
  const [textColor, setTextColor] = useState('#ffffff');
  const [accentColor, setAccentColor] = useState('#6bc577');
  const [bgStyle, setBgStyle] = useState<BgStyle>('dark');
  const [imageFit, setImageFit] = useState<ImageFit>('cover');
  const [isGenerating, setIsGenerating] = useState(false);
  const [colorPickerFor, setColorPickerFor] = useState<'text' | 'accent' | null>(null);

  const generateAndShare = async () => {
    setIsGenerating(true);
    try {
      const uri = await viewShotRef.current?.capture?.();
      if (!uri) return;
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) await Sharing.shareAsync(uri);
    } catch {
      // swallow — matches Flutter's catch-and-toast-nothing-fancy approach for this
    } finally {
      setIsGenerating(false);
    }
  };

  const bgColor = bgStyle === 'light' ? '#ffffff' : bgStyle === 'gradient' ? '#0a0a0a' : '#000000';
  const overlayOpacity = bgStyle === 'light' ? 0 : bgStyle === 'gradient' ? 0.55 : 0.5;
  const resizeMode = imageFit === 'contain' ? 'contain' : imageFit === 'none' ? 'center' : 'cover';

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} />
      <View style={styles.centerWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={mono({ fontSize: 13, color: AppColors.white80 })}>{t('gift.titleFull')}</Text>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={mono({ fontSize: 13, color: AppColors.white50 })}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1 }} style={styles.cardOuter}>
              <View style={[styles.card, { backgroundColor: bgColor }]}>
                <Image
                  source={{ uri: MediaStore.uriFor(memory.photoPath) }}
                  style={StyleSheet.absoluteFillObject}
                  resizeMode={resizeMode}
                />
                <View style={[StyleSheet.absoluteFillObject, { backgroundColor: '#000000', opacity: overlayOpacity }]} />
                <View style={styles.cardContent}>
                  <View>
                    <Text style={{ fontFamily: font.family, fontSize: 11, color: accentColor }}>{t('gift.memoryGift')}</Text>
                    <Text numberOfLines={5} style={{ fontFamily: font.family, fontSize: 15, color: textColor, marginTop: 6, lineHeight: 15 * 1.4 }}>
                      {memory.story.replace(/<br\s*\/?>/gi, '\n')}
                    </Text>
                  </View>
                  <View>
                    <View style={[styles.cardFooterTop, { borderTopColor: `${accentColor}40` }]}>
                      <View>
                        <Text style={{ fontFamily: font.family, fontSize: 9, color: `${accentColor}B3` }}>{t('gift.from')}</Text>
                        <Text style={{ fontFamily: font.family, fontSize: 12, color: textColor }}>{t('gift.you')}</Text>
                      </View>
                      {recipient.trim().length > 0 && (
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontFamily: font.family, fontSize: 9, color: `${accentColor}B3` }}>{t('gift.to')}</Text>
                          <Text style={{ fontFamily: font.family, fontSize: 12, color: textColor }}>{recipient.trim()}</Text>
                        </View>
                      )}
                    </View>
                    {message.trim().length > 0 && (
                      <Text numberOfLines={2} style={{ fontFamily: font.family, fontSize: 11, fontStyle: 'italic', color: textColor, opacity: 0.8, marginTop: 8 }}>
                        "{message.trim()}"
                      </Text>
                    )}
                  </View>
                </View>
              </View>
            </ViewShot>

            <View style={{ marginTop: 20, gap: 12 }}>
              <LabeledField label={t('gift.recipient')}>
                <TextInput value={recipient} onChangeText={setRecipient} placeholder={t('gift.nameOrBlank') ?? undefined} placeholderTextColor={AppColors.white20} style={[styles.textField, mono({ fontSize: 13, color: AppColors.white70 })]} />
              </LabeledField>
              <LabeledField label={t('gift.personalMessage')}>
                <TextInput value={message} onChangeText={setMessage} multiline numberOfLines={2} style={[styles.textField, mono({ fontSize: 13, color: AppColors.white70 })]} />
              </LabeledField>
              <LabeledField label={t('gift.font')}>
                <View style={styles.chipRow}>
                  {FONTS.map((f) => (
                    <Chip key={f.label} label={f.label} selected={f.label === font.label} onPress={() => setFont(f)} />
                  ))}
                </View>
              </LabeledField>
              <View style={styles.twoCol}>
                <LabeledField label={t('gift.textColor')} style={{ flex: 1 }}>
                  <Pressable onPress={() => setColorPickerFor('text')} style={[styles.swatchButton, { backgroundColor: textColor }]} />
                </LabeledField>
                <LabeledField label={t('gift.accentColor')} style={{ flex: 1 }}>
                  <Pressable onPress={() => setColorPickerFor('accent')} style={[styles.swatchButton, { backgroundColor: accentColor }]} />
                </LabeledField>
              </View>
              <LabeledField label={t('gift.backgroundStyle')}>
                <View style={styles.chipRow}>
                  <Chip label={t('gift.styleDark')} selected={bgStyle === 'dark'} onPress={() => setBgStyle('dark')} />
                  <Chip label={t('gift.styleLight')} selected={bgStyle === 'light'} onPress={() => setBgStyle('light')} />
                  <Chip label={t('gift.styleGradient')} selected={bgStyle === 'gradient'} onPress={() => setBgStyle('gradient')} />
                </View>
              </LabeledField>
              <LabeledField label={t('gift.imageFit')}>
                <View style={styles.chipRow}>
                  <Chip label={t('gift.fitCover')} selected={imageFit === 'cover'} onPress={() => setImageFit('cover')} />
                  <Chip label={t('gift.fitContain')} selected={imageFit === 'contain'} onPress={() => setImageFit('contain')} />
                  <Chip label={t('gift.fitNone')} selected={imageFit === 'none'} onPress={() => setImageFit('none')} />
                </View>
              </LabeledField>

              <Pressable disabled={isGenerating} onPress={generateAndShare} style={styles.shareButton}>
                <Text style={mono({ fontSize: 13, color: AppColors.white80 })}>{isGenerating ? t('gift.generating') : t('gift.download')}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>

      <BottomSheet visible={colorPickerFor != null} onClose={() => setColorPickerFor(null)}>
        <View style={styles.swatchGrid}>
          {SWATCHES.map((hex) => (
            <Pressable
              key={hex}
              onPress={() => {
                if (colorPickerFor === 'text') setTextColor(hex);
                else if (colorPickerFor === 'accent') setAccentColor(hex);
                setColorPickerFor(null);
              }}
              style={[styles.swatchOption, { backgroundColor: hex }]}
            />
          ))}
        </View>
      </BottomSheet>
    </View>
  );
}

function LabeledField({ label, children, style }: { label: string; children: React.ReactNode; style?: object }) {
  return (
    <View style={style}>
      <Text style={mono({ fontSize: 10, color: AppColors.white40 })}>{label}</Text>
      <View style={{ marginTop: 6 }}>{children}</View>
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, { backgroundColor: selected ? AppColors.white20 : AppColors.white05 }]}>
      <Text style={mono({ fontSize: 11, color: selected ? '#ffffff' : AppColors.white40 })}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.9)' },
  centerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '90%', backgroundColor: AppColors.surface, borderRadius: 20, borderWidth: 1, borderColor: AppColors.white10, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  closeButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: AppColors.white05, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingBottom: 16 },
  cardOuter: { borderRadius: 16, overflow: 'hidden' },
  card: { aspectRatio: 4 / 3, overflow: 'hidden' },
  cardContent: { flex: 1, padding: 20, justifyContent: 'space-between' },
  cardFooterTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderTopWidth: 1, paddingTop: 10 },
  textField: { backgroundColor: AppColors.white05, borderRadius: 10, borderWidth: 1, borderColor: AppColors.white10, paddingHorizontal: 12, paddingVertical: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  twoCol: { flexDirection: 'row', gap: 12 },
  swatchButton: { height: 40, borderRadius: 10, borderWidth: 1, borderColor: AppColors.white10 },
  shareButton: { backgroundColor: AppColors.white10, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  swatchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 20 },
  swatchOption: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: AppColors.white20 },
});
