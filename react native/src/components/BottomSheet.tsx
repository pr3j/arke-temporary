// src/components/BottomSheet.tsx
//
// RN has no built-in bottom-sheet API the way Flutter has
// `showModalBottomSheet` — this is the shared primitive that stands in for
// it everywhere the Flutter port used one (photo-source picker, custom-
// mood edit/delete action sheet, color-swatch picker, and more as screens
// get built). One component, reused everywhere, rather than reimplementing
// the slide-up-plus-backdrop pattern per call site.
//
// Deliberately built on RN's own `Modal` + `Animated` rather than pulling
// in a bottom-sheet library (`@gorhom/bottom-sheet` etc.) — this app's
// sheets are simple, static-height, non-draggable content (a short list of
// options, a grid of color swatches), not the scrollable/snap-point kind
// those libraries are built for. Adding a real dependency for that would
// be the same kind of unnecessary-weight call the rest of this codebase
// deliberately avoids (see e.g. textStyles.ts's header on not pulling in
// google_fonts equivalent-in-spirit reasoning).

import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { AppColors } from '../theme/colors';
import { monoFontFamily } from '../theme/textStyles';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export function BottomSheet({ visible, onClose, children }: BottomSheetProps) {
  const translateY = useRef(new Animated.Value(300)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }),
        Animated.timing(backdropOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else {
      translateY.setValue(300);
      backdropOpacity.setValue(0);
    }
  }, [visible, translateY, backdropOpacity]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdropOpacity }]} />
      </Pressable>
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>{children}</Animated.View>
      </View>
    </Modal>
  );
}

/** One tappable row inside a BottomSheet — matches Flutter's ListTile
 * usage in the photo-source and mood-actions sheets. */
export function BottomSheetItem({
  icon,
  label,
  color = AppColors.white70,
  onPress,
}: {
  icon?: React.ReactNode;
  label: string;
  color?: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.item} onPress={onPress}>
      {icon}
      <Animated.Text style={[styles.itemLabel, { color }]}>{label}</Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: AppColors.scrim },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: AppColors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: AppColors.white10,
    paddingBottom: 24,
    paddingTop: 8,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14 },
  itemLabel: { fontFamily: monoFontFamily, fontSize: 13 },
});
