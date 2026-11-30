// src/components/RichLinkCard.tsx
//
// Ported from web/src/components/memory/MemoryView.tsx's RichLinkCard
// (also mirrors arke_flutter/lib/widgets/rich_link_card.dart). Same
// deliberate mobile adaptation as Flutter's version: web embeds
// YouTube/Vimeo inline via an <iframe> once tapped; this opens the video
// externally instead via RN's built-in `Linking` API (no extra dependency
// needed here — unlike Flutter, which needed `url_launcher`) rather than
// adding a WebView dependency for one feature. Image/generic link cards
// render exactly as on web.

import React, { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { LinkPreview } from '../models/types';
import { AppColors } from '../theme/colors';
import { mono } from '../theme/textStyles';
import { fetchOG } from '../utils/linkUtils';

function open(url: string) {
  Linking.openURL(url).catch(() => {});
}

export function RichLinkCard({ link }: { link: LinkPreview }) {
  const [og, setOg] = useState<LinkPreview>(link);

  useEffect(() => {
    if (link.type === 'link') {
      let cancelled = false;
      fetchOG(link.url).then((data) => {
        if (!cancelled) setOg(data);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [link]);

  if (link.type === 'image') {
    return (
      <Pressable onPress={() => open(link.url)} style={styles.imageWrap}>
        <Image source={{ uri: link.url }} style={styles.image} resizeMode="contain" />
      </Pressable>
    );
  }

  if (link.type === 'video') {
    return <VideoOrEmbedCard onPress={() => open(link.url)} thumb={null} brandColor={AppColors.white30} label={link.url} />;
  }

  if ((link.type === 'youtube' || link.type === 'vimeo') && link.embedId) {
    const isYoutube = link.type === 'youtube';
    const thumb = isYoutube ? `https://img.youtube.com/vi/${link.embedId}/hqdefault.jpg` : null;
    const brandColor = isYoutube ? '#FF0000' : '#1AB7EA';
    const logo = isYoutube ? '▶ YouTube' : '▶ Vimeo';
    return (
      <VideoOrEmbedCard
        onPress={() => open(link.url)}
        thumb={thumb}
        brandColor={brandColor}
        label={og.title ?? logo}
        sublabel={og.description ?? logo}
      />
    );
  }

  // generic link
  return (
    <Pressable onPress={() => open(link.url)} style={styles.genericCard}>
      {og.image && <Image source={{ uri: og.image }} style={styles.genericImage} resizeMode="cover" />}
      <View style={styles.genericBody}>
        {og.siteName && <Text style={[mono({ fontSize: 10, color: AppColors.white25 }), { marginBottom: 2 }]}>{og.siteName}</Text>}
        <Text numberOfLines={2} style={mono({ fontSize: 12, color: AppColors.white65 })}>
          {og.title ?? link.url}
        </Text>
        {og.description && (
          <Text numberOfLines={2} style={[mono({ fontSize: 10, color: AppColors.white30 }), { marginTop: 4 }]}>
            {og.description}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function VideoOrEmbedCard({
  onPress,
  thumb,
  brandColor,
  label,
  sublabel,
}: {
  onPress: () => void;
  thumb: string | null;
  brandColor: string;
  label: string;
  sublabel?: string;
}) {
  return (
    <Pressable onPress={onPress} style={styles.videoWrap}>
      {thumb ? <Image source={{ uri: thumb }} style={StyleSheet.absoluteFillObject} resizeMode="cover" /> : <View style={[StyleSheet.absoluteFillObject, styles.videoFallbackBg]} />}
      <View style={[StyleSheet.absoluteFillObject, styles.videoDarken]} />
      <View style={styles.playButtonWrap}>
        <View style={[styles.playButton, { backgroundColor: `${brandColor}CC` }]}>
          <Text style={styles.playIcon}>▶</Text>
        </View>
      </View>
      <LinearGradient colors={['#00000000', '#000000CC']} style={styles.videoLabelGradient}>
        <Text numberOfLines={1} style={mono({ fontSize: 12, color: AppColors.white80 })}>
          {label}
        </Text>
        {sublabel && (
          <Text numberOfLines={1} style={mono({ fontSize: 10, color: AppColors.white40 })}>
            {sublabel}
          </Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  imageWrap: { borderRadius: 12, borderWidth: 1, borderColor: AppColors.white10, maxHeight: 192, overflow: 'hidden' },
  image: { width: '100%', height: 192 },
  genericCard: { backgroundColor: 'rgba(255,255,255,0.025)', borderWidth: 1, borderColor: AppColors.white10, borderRadius: 12, overflow: 'hidden' },
  genericImage: { width: '100%', height: 96 },
  genericBody: { padding: 12 },
  videoWrap: { aspectRatio: 16 / 9, borderRadius: 12, borderWidth: 1, borderColor: AppColors.white10, overflow: 'hidden', justifyContent: 'flex-end' },
  videoFallbackBg: { backgroundColor: 'rgba(0,0,0,0.45)' },
  videoDarken: { backgroundColor: 'rgba(0,0,0,0.15)' },
  playButtonWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  playButton: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  playIcon: { color: '#fff', fontSize: 20 },
  videoLabelGradient: { paddingHorizontal: 12, paddingTop: 20, paddingBottom: 10 },
});
