// src/screens/ConstellationScreen.tsx
//
// Ported from web/src/components/constellation/MemoryConstellation.tsx's
// MobileView, same as arke_flutter/lib/screens/constellation_screen.dart —
// see that file's header for why this app never needs web's desktop-only
// 3D view: this card-list layout is what web itself already falls back to
// below its own 768px breakpoint. Search + mood filter chips, tap a card
// to open it, "+" to add a memory.
//
// First real (non-placeholder) screen built this session, alongside
// AddMemoryModal — together they're enough to actually exercise the whole
// data layer end to end (add a memory, see it appear, filter for it).

import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { AppColors } from '../theme/colors';
import { mono } from '../theme/textStyles';
import { useMemoriesStore } from '../state/memoriesStore';
import { useMoodsStore } from '../state/moodsStore';
import { Memory, MoodDefinition } from '../models/types';
import { MediaStore } from '../data/mediaStore';
import { AddMemoryModal } from '../components/AddMemoryModal';
import { AppMenu } from '../components/AppMenu';
import { HeaderIconButton } from '../components/HeaderIconButton';

type Props = NativeStackScreenProps<RootStackParamList, 'Constellation'>;

export function ConstellationScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const memories = useMemoriesStore((s) => s.memories);
  const load = useMemoriesStore((s) => s.load);
  const allMoods = useMoodsStore((s) => s.allMoods);

  useEffect(() => {
    load();
  }, [load]);

  const [query, setQuery] = useState('');
  const [filterMood, setFilterMood] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories.filter((m) => {
      if (filterMood && m.mood !== filterMood) return false;
      if (q) {
        const text = m.story.replace(/<[^>]*>/g, '').toLowerCase();
        const locationName = m.location?.name.toLowerCase() ?? '';
        if (!text.includes(q) && !locationName.includes(q)) return false;
      }
      return true;
    });
  }, [memories, query, filterMood]);

  const hasFilter = query.trim().length > 0 || filterMood != null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('common.search') ?? 'Search'}
          placeholderTextColor={AppColors.white20}
          style={[styles.searchInput, mono({ fontSize: 13, color: AppColors.white70 })]}
        />
        <Pressable
          onPress={() => setShowFilters((v) => !v)}
          style={[styles.filterButton, { backgroundColor: showFilters || filterMood ? AppColors.white15 : AppColors.white05 }]}
        >
          <Text style={mono({ fontSize: 11, color: AppColors.white50 })}>
            {t('constellation.filter')}
            {filterMood ? ` ${t('constellation.filterActive')}` : ''}
          </Text>
        </Pressable>
        <Pressable onPress={() => setShowAddModal(true)} style={styles.addButton}>
          <Text style={mono({ fontSize: 13, color: AppColors.white60 })}>+</Text>
        </Pressable>
        <HeaderIconButton icon="☰" onPress={() => setShowMenu(true)} />
      </View>

      {showFilters && (
        <View style={styles.filterRow}>
          <MoodChip label={t('constellation.all')} selected={filterMood == null} color={null} onPress={() => setFilterMood(null)} />
          {allMoods.map((m) => (
            <MoodChip
              key={m.value}
              label={m.isCustom ? `${m.emoji} ${m.label}` : t(`memory.mood.${m.value}`)}
              selected={filterMood === m.value}
              color={m.color}
              onPress={() => setFilterMood((cur) => (cur === m.value ? null : m.value))}
            />
          ))}
        </View>
      )}

      {hasFilter && (
        <View style={styles.filterSummaryRow}>
          <Text style={mono({ fontSize: 10, color: AppColors.white25 })}>{filtered.length} memories</Text>
          <Pressable
            onPress={() => {
              setQuery('');
              setFilterMood(null);
            }}
          >
            <Text style={mono({ fontSize: 10, color: AppColors.white20 })}>{t('common.clear') ?? 'Clear'} ✕</Text>
          </Pressable>
        </View>
      )}

      {filtered.length === 0 ? (
        <View style={styles.emptyState}>
          {memories.length === 0 ? (
            <>
              <Text style={mono({ fontSize: 13, color: AppColors.white25 })}>{t('timeline.noMemories')}</Text>
              <Pressable onPress={() => setShowAddModal(true)} style={styles.emptyAddButton}>
                <Text style={mono({ fontSize: 12, color: AppColors.white50 })}>+ {t('timeline.addFirst')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={mono({ fontSize: 13, color: AppColors.white25 })}>{t('constellation.tryDifferentWords')}</Text>
            </>
          )}
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <MemoryCard memory={item} moods={allMoods} onPress={() => navigation.navigate('MemoryView', { memoryId: item.id })} />
          )}
        />
      )}

      {showAddModal && <AddMemoryModal onClose={() => setShowAddModal(false)} />}

      <AppMenu visible={showMenu} onClose={() => setShowMenu(false)} onBackToLanding={() => navigation.navigate('Landing')} />
    </View>
  );
}

function MoodChip({ label, selected, color, onPress }: { label: string; selected: boolean; color: string | null; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.moodChip, { backgroundColor: selected ? AppColors.white20 : AppColors.white05 }]}>
      {color && <View style={[styles.moodChipDot, { backgroundColor: color }]} />}
      <Text style={mono({ fontSize: 10, color: selected ? '#ffffff' : AppColors.white35 })}>{label}</Text>
    </Pressable>
  );
}

function MemoryCard({ memory, moods, onPress }: { memory: Memory; moods: MoodDefinition[]; onPress: () => void }) {
  const { t } = useTranslation();
  const mood = moods.find((m) => m.value === memory.mood);
  const plainStory = memory.story.replace(/<br\s*\/?>/gi, ' ');
  const dateLabel = new Date(memory.dateAdded).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

  return (
    <Pressable onPress={onPress} style={styles.card}>
      <Image source={{ uri: MediaStore.uriFor(memory.thumbnailPath) }} style={styles.cardThumb} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={mono({ fontSize: 13, color: AppColors.white65 })}>
          {plainStory}
        </Text>
        <View style={styles.cardMetaRow}>
          {mood && (
            <View style={styles.cardMetaGroup}>
              <View style={[styles.moodChipDot, { backgroundColor: mood.color }]} />
              <Text style={mono({ fontSize: 10, color: AppColors.white25 })}>{mood.isCustom ? `${mood.emoji} ${mood.label}` : t(`memory.mood.${mood.value}`)}</Text>
            </View>
          )}
          <Text style={mono({ fontSize: 10, color: AppColors.white20 })}>{dateLabel}</Text>
          {memory.replies.length > 0 && <Text style={mono({ fontSize: 10, color: AppColors.white20 })}>💬 {memory.replies.length}</Text>}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  headerRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, alignItems: 'center' },
  searchInput: { flex: 1, backgroundColor: AppColors.white05, borderRadius: 12, borderWidth: 1, borderColor: AppColors.white10, paddingHorizontal: 14, paddingVertical: 10 },
  filterButton: { paddingHorizontal: 12, paddingVertical: 12, borderRadius: 12 },
  addButton: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, backgroundColor: AppColors.white10 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 16, paddingBottom: 8 },
  moodChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  moodChipDot: { width: 6, height: 6, borderRadius: 3 },
  filterSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyAddButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999, backgroundColor: AppColors.white08, borderWidth: 1, borderColor: AppColors.white10 },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
  card: { flexDirection: 'row', gap: 12, padding: 12, backgroundColor: AppColors.white05, borderRadius: 16, borderWidth: 1, borderColor: AppColors.white10, marginBottom: 10 },
  cardThumb: { width: 72, height: 72, borderRadius: 10 },
  cardMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, alignItems: 'center' },
  cardMetaGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
