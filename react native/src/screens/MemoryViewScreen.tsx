// src/screens/MemoryViewScreen.tsx
//
// Ported from web/src/components/memory/MemoryView.tsx (also mirrors
// arke_flutter/lib/screens/memory_view_screen.dart): full-screen photo
// with expand/collapse, story text, mood badge, location, threaded
// replies (up to 3 levels deep via ReplyCard), link previews, reply
// composer, edit/delete, gift trigger.
//
// Reads the memory live from useMemoriesStore by id (the route's
// `memoryId` param) rather than a snapshot passed at navigation time — same
// reasoning as Flutter's version: edits/replies made inside this screen
// are reflected immediately with no separate "keep it in sync" step.

import React, { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';

import { AppColors } from '../theme/colors';
import { AppTextStyles, mono } from '../theme/textStyles';
import { MediaStore } from '../data/mediaStore';
import { useMemoriesStore } from '../state/memoriesStore';
import { useMoodsStore } from '../state/moodsStore';
import { useToastStore } from '../state/toastStore';
import { Reply } from '../models/types';
import { ReplyCard } from '../components/ReplyCard';
import { ReplyComposer, ReplyComposerInitial } from '../components/ReplyComposer';
import { EditMemoryModal, MemoryEditResult } from '../components/EditMemoryModal';
import { GiftScreen } from '../components/GiftScreen';
import { BottomSheet, BottomSheetItem } from '../components/BottomSheet';
import { AppMenu } from '../components/AppMenu';
import { HeaderIconButton } from '../components/HeaderIconButton';

type Props = NativeStackScreenProps<RootStackParamList, 'MemoryView'>;

function formatFullDate(iso: string): string {
  const d = new Date(iso);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function MemoryViewScreen({ route, navigation }: Props) {
  const { memoryId } = route.params;
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  const memory = useMemoriesStore((s) => s.memories.find((m) => m.id === memoryId));
  const addReply = useMemoriesStore((s) => s.addReply);
  const editReply = useMemoriesStore((s) => s.editReply);
  const deleteReply = useMemoriesStore((s) => s.deleteReply);
  const updateMemory = useMemoriesStore((s) => s.updateMemory);
  const deleteMemory = useMemoriesStore((s) => s.deleteMemory);
  const allMoods = useMoodsStore((s) => s.allMoods);
  const showToast = useToastStore((s) => s.show);

  const [showComposer, setShowComposer] = useState(false);
  const [editingReply, setEditingReply] = useState<Reply | null>(null);
  const [showEditMemory, setShowEditMemory] = useState(false);
  const [showGift, setShowGift] = useState(false);
  const [imgExpanded, setImgExpanded] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  if (!memory) {
    // Deleted from elsewhere while this screen was showing.
    return <View style={styles.container} />;
  }

  const moodInfo = allMoods.find((m) => m.value === memory.mood);
  const moodColor = moodInfo?.color ?? '#6bc577';
  const topLevelReplies = memory.replies.filter((r) => !r.parentReplyId);

  const handleAddReply = (content: string, imagePaths: string[], links: Reply['links'], parentReplyId?: string) => {
    addReply(memory.id, { content: content.replace(/\n/g, '<br/>'), imagePaths, links, parentReplyId });
    setShowComposer(false);
    showToast(t('app.toasts.replyAdded'));
  };

  const handleEditReply = (content: string, imagePaths: string[], links: Reply['links']) => {
    if (!editingReply) return;
    editReply(memory.id, editingReply.id, { content: content.replace(/\n/g, '<br/>'), imagePaths, links });
    setEditingReply(null);
    showToast(t('app.toasts.replyUpdated'));
  };

  const handleDeleteReply = (replyId: string) => {
    Alert.alert(t('memory.deleteConfirm'), undefined, [
      { text: t('memory.deleteConfirmKeep'), style: 'cancel' },
      {
        text: t('memoryView.delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteReply(memory.id, replyId);
          showToast(t('app.toasts.replyDeleted'));
        },
      },
    ]);
  };

  const handleDeleteMemory = () => {
    Alert.alert(`${t('common.forget')}?`, t('memory.deleteConfirmMessage') ?? undefined, [
      { text: t('memory.deleteConfirmKeep'), style: 'cancel' },
      {
        text: t('memory.deleteConfirmForget'),
        style: 'destructive',
        onPress: async () => {
          await deleteMemory(memory.id);
          showToast(t('app.toasts.memoryForgotten'));
          navigation.goBack();
        },
      },
    ]);
  };

  const handleSaveEdit = (result: MemoryEditResult) => {
    updateMemory(memory.id, result);
    showToast(t('app.toasts.memoryUpdated'));
  };

  const editingReplyInitial: ReplyComposerInitial | undefined = editingReply
    ? { content: editingReply.content.replace(/<br\s*\/?>/gi, '\n'), imagePaths: editingReply.imagePaths, links: editingReply.links }
    : undefined;

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.headerRow} pointerEvents="box-none">
        <HeaderIconButton icon="←" onPress={() => navigation.goBack()} />
        <HeaderIconButton icon="☰" onPress={() => setShowMenu(true)} />
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Pressable onPress={() => setImgExpanded((v) => !v)}>
          <Image
            source={{ uri: MediaStore.uriFor(memory.photoPath) }}
            style={{ width, height: imgExpanded ? 520 : 260 }}
            resizeMode="cover"
          />
          <Text style={[mono({ fontSize: 10, color: AppColors.white20 }), styles.expandHint]}>
            {imgExpanded ? t('memory.imageCollapse') : t('memory.imageExpand')}
          </Text>
        </Pressable>

        <View style={styles.metaSection}>
          <View style={styles.metaRow}>
            <View style={styles.metaGroup}>
              <View style={[styles.moodDot, { backgroundColor: moodColor }]} />
              <Text style={mono({ fontSize: 10, color: AppColors.white40 })}>
                {moodInfo?.isCustom ? `${moodInfo.emoji} ${moodInfo.label}` : t(`memory.mood.${memory.mood}`)}
              </Text>
            </View>
            <Text style={mono({ fontSize: 10, color: AppColors.white15 })}>·</Text>
            <Text style={mono({ fontSize: 10, color: AppColors.white30 })}>{formatFullDate(memory.dateAdded)}</Text>
            {memory.location?.name && (
              <>
                <Text style={mono({ fontSize: 10, color: AppColors.white15 })}>·</Text>
                <Text style={mono({ fontSize: 10, color: AppColors.white30 })}>📍 {memory.location.name}</Text>
              </>
            )}
          </View>

          <Text style={[AppTextStyles.storyText(), { marginTop: 14 }]}>{memory.story.replace(/<br\s*\/?>/gi, '\n')}</Text>

          <View style={styles.statsRow}>
            <Text style={mono({ fontSize: 10, color: AppColors.white20 })}>
              👁 {memory.timesViewed} {t('memory.views')}
            </Text>
            <Text style={mono({ fontSize: 10, color: AppColors.white20 })}>
              💬 {memory.replies.length} {t('memory.replyCount', { count: memory.replies.length })}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.actionsBar}>
          <Pressable
            onPress={() => setShowComposer((v) => !v)}
            style={[styles.replyButton, showComposer && { borderColor: `${moodColor}66` }]}
          >
            <Text style={mono({ fontSize: 12, color: AppColors.white50 })}>✦ {t('memory.replyToSelf')}</Text>
          </Pressable>
          <RoundIconButton icon="🎁" onPress={() => setShowGift(true)} />
          <RoundIconButton icon="⋯" onPress={() => setActionsOpen(true)} />
        </View>

        {showComposer && !editingReply && (
          <View style={styles.composerWrap}>
            <ReplyComposer label={t('memoryView.whatWouldYouTell') ?? undefined} onSubmit={(c, i, l) => handleAddReply(c, i, l)} onCancel={() => setShowComposer(false)} />
          </View>
        )}

        {editingReply && (
          <View style={styles.composerWrap}>
            <ReplyComposer
              label={t('memoryView.editReply') ?? undefined}
              initial={editingReplyInitial}
              onSubmit={(c, i, l) => handleEditReply(c, i, l)}
              onCancel={() => setEditingReply(null)}
            />
          </View>
        )}

        <View style={styles.repliesWrap}>
          {topLevelReplies.length === 0 ? (
            <View style={styles.emptyReplies}>
              <Text style={mono({ fontSize: 12, color: AppColors.white15 })}>{t('memory.noReplies')}.</Text>
              <Text style={[mono({ fontSize: 10, color: AppColors.white10 }), { marginTop: 4 }]}>{t('memoryView.whatWouldYouTell')}</Text>
            </View>
          ) : (
            topLevelReplies.map((reply) => (
              <ReplyCard
                key={reply.id}
                reply={reply}
                allReplies={memory.replies}
                onReply={(parentId, content, imagePaths, links) => handleAddReply(content, imagePaths, links, parentId)}
                onEdit={(r) => {
                  setEditingReply(r);
                  setShowComposer(false);
                }}
                onDelete={handleDeleteReply}
              />
            ))
          )}
        </View>
      </ScrollView>

      {showEditMemory && <EditMemoryModal memory={memory} onClose={() => setShowEditMemory(false)} onSave={handleSaveEdit} />}

      {showGift && <GiftScreen memory={memory} onClose={() => setShowGift(false)} />}

      <BottomSheet visible={actionsOpen} onClose={() => setActionsOpen(false)}>
        <BottomSheetItem
          label={t('common.edit')}
          onPress={() => {
            setActionsOpen(false);
            setShowEditMemory(true);
          }}
        />
        <BottomSheetItem
          label={t('common.forget')}
          color="#F87171"
          onPress={() => {
            setActionsOpen(false);
            handleDeleteMemory();
          }}
        />
      </BottomSheet>

      <AppMenu visible={showMenu} onClose={() => setShowMenu(false)} onBackToLanding={() => navigation.navigate('Landing')} />
    </View>
  );
}

function RoundIconButton({ icon, onPress }: { icon: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.roundButton}>
      <Text style={{ fontSize: 15 }}>{icon}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  headerRow: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  expandHint: { position: 'absolute', bottom: 8, right: 12 },
  metaSection: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  metaGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  moodDot: { width: 8, height: 8, borderRadius: 4 },
  statsRow: { flexDirection: 'row', gap: 16, marginTop: 14 },
  divider: { height: 1, backgroundColor: AppColors.white05 },
  actionsBar: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 12 },
  replyButton: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12, backgroundColor: AppColors.white05, borderWidth: 1, borderColor: 'transparent' },
  roundButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: AppColors.white05, alignItems: 'center', justifyContent: 'center' },
  composerWrap: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 16 },
  repliesWrap: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 },
  emptyReplies: { alignItems: 'center', paddingVertical: 32 },
});

