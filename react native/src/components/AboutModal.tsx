// src/components/AboutModal.tsx
// Ported from App.tsx's AboutModal (also mirrors
// arke_flutter/lib/screens/about_modal.dart) — same bottom-sheet styling,
// same credits, same three groups (developer / logo design / sponsored
// by). Content confirmed correct against the user's own instructions, not
// re-decided here — see arke.md memory.

import React from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppColors } from '../theme/colors';
import { AppTextStyles, mono } from '../theme/textStyles';

interface CreditGroup {
  labelKey: string;
  links: { name: string; url: string }[];
}

const CREDIT_GROUPS: CreditGroup[] = [
  {
    labelKey: 'app.about.developer',
    links: [
      { name: 'github.com/mh3nj', url: 'https://github.com/mh3nj' },
      { name: 'mh3n.com', url: 'https://mh3n.com' },
    ],
  },
  { labelKey: 'app.about.logoDesign', links: [{ name: 'parsegan.com', url: 'https://parsegan.com' }] },
  { labelKey: 'app.about.sponsoredBy', links: [{ name: 'dahgan.com', url: 'https://dahgan.com' }] },
];

export function AboutModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} />
      <View style={styles.wrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={AppTextStyles.title()}>{t('app.about.title')}</Text>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={mono({ fontSize: 13, color: AppColors.white50 })}>✕</Text>
            </Pressable>
          </View>
          <View style={styles.hr} />

          <View style={styles.logoSection}>
            <View style={styles.logoBox}>
              <Image source={require('../../assets/images/logo_mark.png')} style={styles.logoImage} resizeMode="contain" />
            </View>
            <Text style={mono({ fontSize: 14, color: AppColors.white80, letterSpacing: 2 })}>ARK-E</Text>
            <Text style={[mono({ fontSize: 10, color: AppColors.white25 }), { marginTop: 2 }]}>{t('app.tagline')}</Text>
          </View>
          <View style={styles.hr} />

          <View style={styles.creditsSection}>
            {CREDIT_GROUPS.map((group, i) => (
              <View key={group.labelKey} style={[styles.creditRow, i > 0 && { marginTop: 16 }]}>
                <Text style={mono({ fontSize: 10, color: AppColors.white30, letterSpacing: 1.2 })}>{t(group.labelKey).toUpperCase()}</Text>
                <View style={styles.creditLinks}>
                  {group.links.map((link, j) => (
                    <React.Fragment key={link.url}>
                      {j > 0 && <Text style={mono({ fontSize: 12, color: AppColors.white15 })}>·</Text>}
                      <Pressable onPress={() => Linking.openURL(link.url)}>
                        <Text style={mono({ fontSize: 12, color: AppColors.white70 })}>{link.name}</Text>
                      </Pressable>
                    </React.Fragment>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: AppColors.background, opacity: 0.85 },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxWidth: 420, width: '100%', alignSelf: 'center', backgroundColor: AppColors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: AppColors.white10, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  closeButton: { width: 28, height: 28, borderRadius: 14, backgroundColor: AppColors.white05, alignItems: 'center', justifyContent: 'center' },
  hr: { height: 1, backgroundColor: AppColors.white05 },
  logoSection: { alignItems: 'center', paddingVertical: 32 },
  logoBox: { width: 56, height: 56, marginBottom: 8, padding: 10, backgroundColor: AppColors.white05, borderWidth: 1, borderColor: AppColors.white10, borderRadius: 18 },
  logoImage: { width: '100%', height: '100%' },
  creditsSection: { paddingHorizontal: 24, paddingVertical: 20 },
  creditRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  creditLinks: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
