// src/components/HeaderIconButton.tsx
// Small round icon button used for the menu/back buttons that float over
// Landing/Constellation/MemoryView — matches the "⋯"/menu button styling
// already established in ReplyCard/MemoryViewScreen.

import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { AppColors } from '../theme/colors';

export function HeaderIconButton({ icon, onPress }: { icon: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.button} hitSlop={8}>
      <Text style={{ fontSize: 15, color: AppColors.white70 }}>{icon}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, borderRadius: 12, backgroundColor: AppColors.white05, borderWidth: 1, borderColor: AppColors.white10, alignItems: 'center', justifyContent: 'center' },
});
