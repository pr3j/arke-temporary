// src/components/ReplyCard.tsx
//
// Ported from web/src/components/memory/MemoryView.tsx's ReplyCard (also
// mirrors arke_flutter/lib/widgets/reply_card.dart) — recursive threading
// up to maxDepth (3), long-content collapse, inline image grid, link
// previews, nested reply composer.
//
// Same deliberate mobile adaptation as Flutter's version: web reveals
// edit/delete/reply via a hover-triggered "⋯" button (hover has no mobile
// equivalent); here "⋯" opens a BottomSheet action sheet instead — same
// pattern as AddMemoryModal's custom-mood actions.

import React, { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { LinkPreview, Reply } from '../models/types';
import { AppColors } from '../theme/colors';
import { mono } from '../theme/textStyles';
import { MediaStore } from '../data/mediaStore';
import { BottomSheet, BottomSheetItem } from './BottomSheet';
import { ReplyComposer } from './ReplyComposer';
import { RichLinkCard } from './RichLinkCard';

interface ReplyCardProps {
  reply: Reply;
  allReplies: Reply[];
  onReply: (parentId: string, content: string, imagePaths: string[], links: LinkPreview[]) => void;
  onEdit: (reply: Reply) => void;
  onDelete: (replyId: string) => void;
  depth?: number;
  maxDepth?: number;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function ReplyCard({ reply, allReplies, onReply, onEdit, onDelete, depth = 0, maxDepth = 3 }: ReplyCardProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [showReplyInput, setShowReplyInput] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);

  const plainContent = reply.content.replace(/<br\s*\/?>/gi, '\n');
  const isLong = plainContent.length > 300;
  const displayContent = isLong && !expanded ? `${plainContent.slice(0, 280)}...` : plainContent;
  const children = allReplies.filter((r) => r.parentReplyId === reply.id);
  const canReply = depth < maxDepth;

  const handleAction = (action: 'edit' | 'reply' | 'delete') => {
    setActionsOpen(false);
    if (action === 'edit') onEdit(reply);
    else if (action === 'reply') setShowReplyInput(true);
    else if (action === 'delete') onDelete(reply.id);
  };

  return (
    <View style={{ marginLeft: depth * 20 }}>
      <View style={styles.row}>
        <View style={styles.threadLine} />
        <View style={styles.content}>
          <View style={styles.headerRow}>
            <Text style={mono({ fontSize: 10, color: AppColors.white25 })}>{formatDate(reply.timestamp)}</Text>
            <Pressable onPress={() => setActionsOpen(true)} hitSlop={8} style={styles.actionsButton}>
              <Text style={mono({ fontSize: 14, color: AppColors.white30 })}>⋯</Text>
            </Pressable>
          </View>

          <Text style={[mono({ fontSize: 13, color: AppColors.white65 }), styles.contentText]}>{displayContent}</Text>
          {isLong && (
            <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={6}>
              <Text style={[mono({ fontSize: 10, color: AppColors.white25 }), { marginTop: 2 }]}>
                {expanded ? t('memoryView.collapse') : t('memoryView.readMore')}
              </Text>
            </Pressable>
          )}

          {reply.imagePaths.length > 0 && (
            <View style={styles.imageRow}>
              {reply.imagePaths.map((path) => (
                <ReplyImage key={path} relativePath={path} />
              ))}
            </View>
          )}

          {reply.links.length > 0 && (
            <View style={{ gap: 8, marginTop: 8 }}>
              {reply.links.map((link, i) => (
                <RichLinkCard key={link.url + i} link={link} />
              ))}
            </View>
          )}

          {showReplyInput && canReply && (
            <View style={{ marginTop: 10 }}>
              <ReplyComposer
                label={t('memoryView.replyToThisReply') ?? undefined}
                onSubmit={(content, imagePaths, links) => {
                  onReply(reply.id, content, imagePaths, links);
                  setShowReplyInput(false);
                }}
                onCancel={() => setShowReplyInput(false)}
              />
            </View>
          )}

          {children.map((child) => (
            <View key={child.id} style={{ marginTop: 12 }}>
              <ReplyCard reply={child} allReplies={allReplies} onReply={onReply} onEdit={onEdit} onDelete={onDelete} depth={depth + 1} maxDepth={maxDepth} />
            </View>
          ))}
        </View>
      </View>

      <BottomSheet visible={actionsOpen} onClose={() => setActionsOpen(false)}>
        <BottomSheetItem label={t('memoryView.edit')} onPress={() => handleAction('edit')} />
        {canReply && <BottomSheetItem label={t('memoryView.reply')} onPress={() => handleAction('reply')} />}
        <BottomSheetItem label={t('memoryView.delete')} color="#F87171" onPress={() => handleAction('delete')} />
      </BottomSheet>
    </View>
  );
}

function ReplyImage({ relativePath }: { relativePath: string }) {
  const [fullscreen, setFullscreen] = useState(false);
  const uri = MediaStore.uriFor(relativePath);

  return (
    <>
      <Pressable onPress={() => setFullscreen(true)}>
        <Image source={{ uri }} style={styles.replyImage} />
      </Pressable>
      <Modal visible={fullscreen} transparent animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <Pressable style={styles.fullscreenBackdrop} onPress={() => setFullscreen(false)}>
          <Image source={{ uri }} style={styles.fullscreenImage} resizeMode="contain" />
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  threadLine: { width: 1, marginTop: 4, marginRight: 12, minHeight: 20, backgroundColor: AppColors.white10 },
  content: { flex: 1, paddingBottom: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actionsButton: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  contentText: { marginTop: 4, lineHeight: 13 * 1.5 },
  imageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  replyImage: { width: 80, height: 80, borderRadius: 10 },
  fullscreenBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  fullscreenImage: { width: '100%', height: '80%' },
});
