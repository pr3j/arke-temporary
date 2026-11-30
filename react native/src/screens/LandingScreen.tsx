// src/screens/LandingScreen.tsx
//
// Real implementation, replacing the placeholder — see
// ../components/LifeReviewScene.tsx's header for the full reasoning
// behind what's rendered here and how it relates to Flutter's
// life_review_scene.dart. This file is just the overlay chrome (title,
// hint, enter button, menu) laid on top of that ambient scene — same
// header/footer layout as web's BlackHoleLanding.tsx mobile variant and
// arke_flutter/lib/screens/landing_screen.dart:
//   - top: menu button
//   - middle: "ARKE" wordmark + thin underline
//   - bottom: (if no memories yet) a short prompt, then the enter button,
//     then a small ambient caption
// Same intentional swap as Flutter's version: web's bottom caption is an
// interaction hint ("touch to rotate") for its drag-to-orbit camera. This
// scene has no camera to orbit — it's ambient, not interactive — so
// `landing.touchToRotate`/`dragHint` don't apply; `landing.hint`
// ("memories orbiting the event horizon") is used instead.

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { AppColors } from '../theme/colors';
import { mono } from '../theme/textStyles';
import { useMemoriesStore } from '../state/memoriesStore';
import { useMoodsStore } from '../state/moodsStore';
import { HeaderIconButton } from '../components/HeaderIconButton';
import { AppMenu } from '../components/AppMenu';
import { LifeReviewScene } from '../components/LifeReviewScene';

type Props = NativeStackScreenProps<RootStackParamList, 'Landing'>;

export function LandingScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const memories = useMemoriesStore((s) => s.memories);
  const hasMemories = useMemoriesStore((s) => s.hasMemories);
  const allMoods = useMoodsStore((s) => s.allMoods);
  const [showMenu, setShowMenu] = useState(false);
  const [entering, setEntering] = useState(false);

  // Mood colors actually used in the person's own archive, blended
  // sparingly into the scene's palette — see LifeReviewScene's header /
  // lifeReviewMotes.ts's header for why this stays subtle rather than
  // looking like literal data visualization.
  const usedMoodHexes = Array.from(new Set(memories.map((m) => allMoods.find((mm) => mm.value === m.mood)?.color).filter((c): c is string => !!c))).slice(0, 6);

  const handleEnter = () => {
    if (entering) return;
    setEntering(true);
    // Small pause before transitioning — same beat as Flutter's version
    // (itself matching web's mobile landing's ~600ms tap delay): long
    // enough to register as a deliberate moment, short enough not to feel
    // like a loading wait.
    setTimeout(() => navigation.replace('Constellation'), 260);
  };

  return (
    <View style={styles.container}>
      <LifeReviewScene personalAccents={usedMoodHexes} memoryCount={memories.length} />

      <SafeAreaView style={styles.headerRow} pointerEvents="box-none">
        <View />
        <HeaderIconButton icon="☰" onPress={() => setShowMenu(true)} />
      </SafeAreaView>

      <View style={styles.centerContent} pointerEvents="box-none">
        <View style={styles.titleBlock}>
          <Text style={mono({ fontSize: 30, color: AppColors.white90, letterSpacing: 9 })}>{t('landing.title')}</Text>
          <View style={styles.underline} />
        </View>
      </View>

      <SafeAreaView style={styles.footer} pointerEvents="box-none">
        {!hasMemories && (
          <Text style={[mono({ fontSize: 11, color: AppColors.white30 }), styles.hint]}>{t('landing.noMemories')}</Text>
        )}
        <Pressable disabled={entering} style={styles.button} onPress={handleEnter}>
          <Text style={mono({ fontSize: 11, color: AppColors.white70, letterSpacing: 1.5 })}>✦ {t('landing.button')}</Text>
        </Pressable>
        <Text style={[mono({ fontSize: 8, color: AppColors.white20, letterSpacing: 1.2 }), { marginTop: 14 }]}>{t('landing.hint')}</Text>
      </SafeAreaView>

      <AppMenu visible={showMenu} onClose={() => setShowMenu(false)} onBackToLanding={() => {}} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  headerRow: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  centerContent: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  titleBlock: { alignItems: 'center', gap: 8 },
  underline: { width: 32, height: 1, backgroundColor: AppColors.white20 },
  footer: { alignItems: 'center', paddingBottom: 28 },
  hint: { textAlign: 'center', maxWidth: 260, marginBottom: 12, paddingHorizontal: 40 },
  button: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999, backgroundColor: AppColors.white05, borderWidth: 1, borderColor: AppColors.white15 },
});
