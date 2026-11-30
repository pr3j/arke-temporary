// src/components/ToastOverlay.tsx
// Sits at the root of the app (mounted once in App.tsx), above everything
// else, and renders whatever's currently in useToastStore — same
// "fixed bottom-6" positioning as web and arke_flutter's ToastOverlay.

import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { ToastMessage, useToastStore } from '../state/toastStore';
import { mono } from '../theme/textStyles';
import { AppColors } from '../theme/colors';

export function ToastOverlay() {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <View pointerEvents={toasts.length === 0 ? 'none' : 'box-none'} style={styles.wrap}>
      {toasts.map((t) => (
        <ToastPill key={t.id} toast={t} />
      ))}
    </View>
  );
}

function ToastPill({ toast }: { toast: ToastMessage }) {
  const remove = useToastStore((s) => s.remove);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  }, [anim]);

  const isErr = toast.type === 'err';

  return (
    <Pressable onPress={() => remove(toast.id)}>
      <Animated.View
        style={[
          styles.pill,
          {
            backgroundColor: isErr ? 'rgba(127,29,29,0.4)' : AppColors.white10,
            borderColor: isErr ? 'rgba(239,68,68,0.3)' : AppColors.white20,
            opacity: anim,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
          },
        ]}
      >
        <Text style={mono({ fontSize: 12, color: isErr ? '#FCA5A5' : AppColors.white80, letterSpacing: 0.5 })}>{toast.message}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center', gap: 8 },
  pill: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999, borderWidth: 1, marginTop: 8 },
});
