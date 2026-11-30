// src/components/MenuDrawer.tsx
// Ported from App.tsx's MenuDrawer (also mirrors
// arke_flutter/lib/widgets/menu_drawer.dart): right-side sliding panel,
// hamburger menu — add memory, export/import archive, back to landing,
// language picker, reset archive, about.
//
// RTL note: switching to fa/ar here only changes which strings render —
// it does NOT mirror this drawer (or anything else) to the other side of
// the screen. See src/i18n/index.ts's header for why RN's RTL story is
// more involved than web's/Flutter's and isn't solved yet. Worth knowing
// before this ships: a Persian/Arabic speaker would get correct text in a
// drawer still hinged on the wrong side.

import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';

import { AppColors } from '../theme/colors';
import { AppTextStyles, mono } from '../theme/textStyles';
import { SUPPORTED_LANGUAGES, SupportedLanguage } from '../i18n';

const LANG_LABELS: Record<SupportedLanguage, string> = { en: 'EN', fa: 'FA', de: 'DE', ar: 'AR', tr: 'TR' };
// Same display order as Flutter's/web's language picker.
const LANG_ORDER: SupportedLanguage[] = ['en', 'fa', 'de', 'ar', 'tr'];

interface MenuDrawerProps {
  visible: boolean;
  onClose: () => void;
  onAddMemory: () => void;
  onExport: () => void;
  onImport: (fileUri: string) => void;
  onReset: () => void;
  onBackToLanding: () => void;
  onAbout: () => void;
  hasMemories: boolean;
}

export function MenuDrawer({ visible, onClose, onAddMemory, onExport, onImport, onReset, onBackToLanding, onAbout, hasMemories }: MenuDrawerProps) {
  const { t, i18n } = useTranslation();
  const [showLang, setShowLang] = useState(false);
  const translateX = useRef(new Animated.Value(288)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(translateX, { toValue: 0, duration: 220, useNativeDriver: true }),
        Animated.timing(backdropOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else {
      translateX.setValue(288);
      backdropOpacity.setValue(0);
      setShowLang(false);
    }
  }, [visible, translateX, backdropOpacity]);

  const pickImportFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/zip', copyToCacheDirectory: true });
    if (result.canceled || result.assets.length === 0) return;
    onImport(result.assets[0].uri);
    onClose();
  };

  const confirmReset = () => {
    Alert.alert(t('app.confirmResetArchive'), undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          onReset();
          onClose();
        },
      },
    ]);
  };

  const currentLangLabel = LANG_LABELS[(SUPPORTED_LANGUAGES as readonly string[]).includes(i18n.language) ? (i18n.language as SupportedLanguage) : 'en'];

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdropOpacity }]} />
      </Pressable>
      <View style={styles.panelWrap} pointerEvents="box-none">
        <Animated.View style={[styles.panel, { transform: [{ translateX }] }]}>
          <View style={styles.header}>
            <Text style={AppTextStyles.title()}>{t('app.menu')}</Text>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={mono({ fontSize: 13, color: AppColors.white50 })}>✕</Text>
            </Pressable>
          </View>
          <View style={styles.hr} />

          <ScrollView contentContainerStyle={styles.body}>
            <MenuBtn
              icon="+"
              label={t('app.addMemory')}
              onPress={() => {
                onAddMemory();
                onClose();
              }}
            />
            {hasMemories && (
              <MenuBtn
                icon="↓"
                label={t('app.exportArchive')}
                onPress={() => {
                  onExport();
                  onClose();
                }}
              />
            )}
            <MenuBtn icon="↑" label={t('app.importArchive')} onPress={pickImportFile} />
            <MenuBtn
              icon="🌀"
              label={t('app.backToBlackHole')}
              onPress={() => {
                onBackToLanding();
                onClose();
              }}
            />

            <View style={{ height: 8 }} />
            <MenuBtn icon="🌐" label={`${t('app.language')} · ${currentLangLabel}`} onPress={() => setShowLang((v) => !v)} />
            {showLang && (
              <View style={styles.langPicker}>
                {LANG_ORDER.map((code) => (
                  <Pressable
                    key={code}
                    onPress={() => {
                      i18n.changeLanguage(code);
                      setShowLang(false);
                    }}
                    style={styles.langRow}
                  >
                    <Text style={mono({ fontSize: 12, color: i18n.language === code ? AppColors.white80 : AppColors.white40 })}>
                      {t(`app.languages.${code}`)}
                    </Text>
                    <Text style={mono({ fontSize: 12, color: AppColors.white20 })}>{LANG_LABELS[code]}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={{ height: 24 }} />
            <View style={styles.hr} />
            <View style={{ height: 8 }} />

            {hasMemories && <MenuBtn icon="⚠" label={t('app.resetArchive')} danger onPress={confirmReset} />}
            <MenuBtn
              icon="ℹ"
              label={t('app.about.menuLabel')}
              onPress={() => {
                onAbout();
                onClose();
              }}
            />
          </ScrollView>

          <View style={styles.hr} />
          <View style={styles.footer}>
            <Text style={mono({ fontSize: 10, color: AppColors.white15 })}>{t('app.tagline')}</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function MenuBtn({ icon, label, onPress, danger = false }: { icon: string; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={styles.menuBtn}>
      <Text style={[styles.menuBtnIcon, { color: danger ? 'rgba(255,0,0,0.6)' : AppColors.white40 }]}>{icon}</Text>
      <Text style={[mono({ fontSize: 12, color: danger ? 'rgba(248,113,113,0.6)' : AppColors.white50 }), { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.6)' },
  panelWrap: { flex: 1, alignItems: 'flex-end' },
  panel: { width: 288, height: '100%', backgroundColor: 'rgba(0,0,0,0.95)', borderLeftWidth: 1, borderLeftColor: AppColors.white10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, marginTop: 40 },
  closeButton: { width: 28, height: 28, borderRadius: 14, backgroundColor: AppColors.white05, alignItems: 'center', justifyContent: 'center' },
  hr: { height: 1, backgroundColor: AppColors.white05 },
  body: { paddingHorizontal: 12, paddingVertical: 16 },
  menuBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, gap: 12 },
  menuBtnIcon: { width: 16, textAlign: 'center' },
  langPicker: { marginLeft: 8, marginTop: 4, backgroundColor: AppColors.white05, borderRadius: 12, overflow: 'hidden' },
  langRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  footer: { paddingHorizontal: 20, paddingVertical: 12, marginBottom: 20 },
});
