// lib/screens/constellation_screen.dart
//
// Ported from web/src/components/constellation/MemoryConstellation.tsx's
// MobileView — the app never renders web's desktop-only 3D
// @react-three/fiber scene (see ARCHITECTURE.md's Scope section: this app
// only rebuilds the views actually reachable on mobile, and web itself
// already falls back to this exact card-list layout below its own 768px
// breakpoint). Search + mood filter chips, matching web's mobile filters.

import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/memory.dart';
import '../models/mood.dart';
import '../providers/memories_provider.dart';
import '../providers/mood_provider.dart';
import '../providers/repository_providers.dart';
import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';

class ConstellationScreen extends ConsumerStatefulWidget {
  final void Function(Memory) onMemorySelect;
  final VoidCallback onAddMemory;

  const ConstellationScreen({super.key, required this.onMemorySelect, required this.onAddMemory});

  @override
  ConsumerState<ConstellationScreen> createState() => _ConstellationScreenState();
}

class _ConstellationScreenState extends ConsumerState<ConstellationScreen> {
  final _searchController = TextEditingController();
  String? _filterMood;
  bool _showFilters = false;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  List<Memory> _filtered(List<Memory> memories) {
    final query = _searchController.text.trim().toLowerCase();
    return memories.where((m) {
      if (_filterMood != null && m.mood != _filterMood) return false;
      if (query.isNotEmpty) {
        final text = m.story.replaceAll(RegExp(r'<[^>]*>'), '').toLowerCase();
        final locationName = m.location?.name.toLowerCase() ?? '';
        if (!text.contains(query) && !locationName.contains(query)) return false;
      }
      return true;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final memories = ref.watch(memoriesProvider).memories;
    final allMoods = ref.watch(moodsProvider);
    final filtered = _filtered(memories);
    final hasFilter = _searchController.text.trim().isNotEmpty || _filterMood != null;

    return Container(
      color: AppColors.background,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _searchController,
                        onChanged: (_) => setState(() {}),
                        decoration: InputDecoration(
                          prefixIcon: const Icon(Icons.search, size: 18, color: Colors.white24),
                          hintText: 'common.search'.tr(),
                          hintStyle: AppTextStyles.mono(fontSize: 13, color: AppColors.white20),
                          filled: true,
                          fillColor: AppColors.white05,
                          contentPadding: const EdgeInsets.symmetric(vertical: 12),
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: AppColors.white10)),
                        ),
                        style: AppTextStyles.mono(fontSize: 13, color: AppColors.white70),
                      ),
                    ),
                    const SizedBox(width: 8),
                    GestureDetector(
                      onTap: () => setState(() => _showFilters = !_showFilters),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(12),
                          color: (_showFilters || _filterMood != null) ? AppColors.white15 : AppColors.white05,
                          border: Border.all(color: (_showFilters || _filterMood != null) ? AppColors.white25 : AppColors.white10),
                        ),
                        child: Text(
                          'constellation.filter'.tr() + (_filterMood != null ? ' ${'constellation.filterActive'.tr()}' : ''),
                          style: AppTextStyles.mono(fontSize: 11, color: AppColors.white50),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    GestureDetector(
                      onTap: widget.onAddMemory,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), color: AppColors.white10, border: Border.all(color: AppColors.white10)),
                        child: Text('+', style: AppTextStyles.mono(fontSize: 13, color: AppColors.white60)),
                      ),
                    ),
                  ],
                ),
                if (_showFilters)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          _moodChip(
                            label: 'constellation.all'.tr(),
                            selected: _filterMood == null,
                            color: null,
                            onTap: () => setState(() => _filterMood = null),
                          ),
                          for (final m in allMoods)
                            _moodChip(
                              label: m.isCustom ? '${m.emoji} ${m.label}' : 'memory.mood.${m.value}'.tr(),
                              selected: _filterMood == m.value,
                              color: AppColors.fromHex(m.color),
                              onTap: () => setState(() => _filterMood = _filterMood == m.value ? null : m.value),
                            ),
                        ],
                      ),
                    ),
                  ),
                if (hasFilter)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          '${filtered.length} ${'common.memory'.plural(filtered.length)}',
                          style: AppTextStyles.mono(fontSize: 10, color: AppColors.white25),
                        ),
                        GestureDetector(
                          onTap: () => setState(() {
                            _searchController.clear();
                            _filterMood = null;
                          }),
                          child: Text('${'common.clear'.tr()} ✕', style: AppTextStyles.mono(fontSize: 10, color: AppColors.white20)),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: filtered.isEmpty
                ? Center(
                    child: memories.isEmpty
                        ? Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('timeline.noMemories'.tr(), style: AppTextStyles.mono(fontSize: 13, color: AppColors.white25)),
                              const SizedBox(height: 6),
                              Text('common.tapToAddFirst'.tr(), style: AppTextStyles.mono(fontSize: 11, color: AppColors.white15)),
                              const SizedBox(height: 14),
                              GestureDetector(
                                onTap: widget.onAddMemory,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(999), color: AppColors.white08, border: Border.all(color: AppColors.white10)),
                                  child: Text('+ ${'common.addMemory'.tr()}', style: AppTextStyles.mono(fontSize: 12, color: AppColors.white50)),
                                ),
                              ),
                            ],
                          )
                        : Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('common.noMatches'.tr(), style: AppTextStyles.mono(fontSize: 13, color: AppColors.white25)),
                              const SizedBox(height: 6),
                              Text('constellation.tryDifferentWords'.tr(), style: AppTextStyles.mono(fontSize: 11, color: AppColors.white15)),
                            ],
                          ),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    itemCount: filtered.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, index) => _MemoryCard(
                      memory: filtered[index],
                      onTap: () => widget.onMemorySelect(filtered[index]),
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  Widget _moodChip({required String label, required bool selected, required Color? color, required VoidCallback onTap}) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          color: selected ? AppColors.white20 : AppColors.white05,
          border: Border.all(color: selected && color != null ? color.withOpacity(0.5) : (selected ? AppColors.white30 : AppColors.white08)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (color != null) ...[
              Container(width: 6, height: 6, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
              const SizedBox(width: 5),
            ],
            Text(label, style: AppTextStyles.mono(fontSize: 10, color: selected ? Colors.white : AppColors.white35)),
          ],
        ),
      ),
    );
  }
}

class _MemoryCard extends ConsumerWidget {
  final Memory memory;
  final VoidCallback onTap;

  const _MemoryCard({required this.memory, required this.onTap});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final allMoods = ref.watch(moodsProvider);
    MoodDefinition? mood;
    for (final m in allMoods) {
      if (m.value == memory.mood) {
        mood = m;
        break;
      }
    }
    final media = ref.read(mediaStoreProvider);

    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppColors.white05,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.white10),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: FutureBuilder<File>(
                future: media.fileFor(memory.thumbnailPath),
                builder: (context, snapshot) {
                  if (!snapshot.hasData) return Container(width: 72, height: 72, color: AppColors.white10);
                  return Image.file(
                    snapshot.data!,
                    width: 72,
                    height: 72,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => Container(width: 72, height: 72, color: AppColors.white10),
                  );
                },
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _plainTextStory(memory.story),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.mono(fontSize: 13, color: AppColors.white65, height: 1.3),
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 6,
                    children: [
                      if (mood != null) ...[
                        Row(mainAxisSize: MainAxisSize.min, children: [
                          Container(width: 6, height: 6, decoration: BoxDecoration(color: AppColors.fromHex(mood.color), shape: BoxShape.circle)),
                          const SizedBox(width: 4),
                          Text(
                            mood.isCustom ? '${mood.emoji} ${mood.label}' : 'memory.mood.${mood.value}'.tr(),
                            style: AppTextStyles.mono(fontSize: 10, color: AppColors.white25),
                          ),
                        ]),
                        Text('·', style: AppTextStyles.mono(fontSize: 9, color: AppColors.white15)),
                      ],
                      Text(_formatDate(memory.dateAdded), style: AppTextStyles.mono(fontSize: 10, color: AppColors.white20)),
                      if (memory.replies.isNotEmpty) ...[
                        Text('·', style: AppTextStyles.mono(fontSize: 9, color: AppColors.white15)),
                        Text('💬 ${memory.replies.length}', style: AppTextStyles.mono(fontSize: 10, color: AppColors.white20)),
                      ],
                      if (memory.location?.name != null)
                        Text('📍 ${memory.location!.name}', style: AppTextStyles.mono(fontSize: 10, color: AppColors.white15)),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // story is HTML-lite (newlines as <br/>) — strip that for the card
  // preview; the full sanitized render happens in the memory-detail screen.
  String _plainTextStory(String story) => story.replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), ' ');

  String _formatDate(DateTime d) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${months[d.month - 1]} ${d.year}';
  }
}
