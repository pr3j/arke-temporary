// lib/screens/edit_memory_modal.dart
//
// Ported from web/src/components/memory/MemoryView.tsx's EditMemoryModal.
// Mood-chip picker + custom-mood create/edit/delete reuses the exact same
// pattern as add_memory_modal.dart (long-press action sheet instead of
// web's hover-revealed icons — see that file's header for why).

import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';

import '../models/location.dart';
import '../models/memory.dart';
import '../models/mood.dart';
import '../providers/mood_provider.dart';
import '../providers/repository_providers.dart';
import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';
import '../widgets/create_mood_form.dart';

const _uuid = Uuid();

class MemoryEditResult {
  final String story;
  final String mood;
  final MemoryLocation? location;
  final bool clearLocation;
  final String? photoPath;
  final String? thumbnailPath;
  const MemoryEditResult({
    required this.story,
    required this.mood,
    this.location,
    this.clearLocation = false,
    this.photoPath,
    this.thumbnailPath,
  });
}

class EditMemoryModal extends ConsumerStatefulWidget {
  final Memory memory;
  final void Function(MemoryEditResult) onSave;
  final VoidCallback onClose;

  const EditMemoryModal({super.key, required this.memory, required this.onSave, required this.onClose});

  @override
  ConsumerState<EditMemoryModal> createState() => _EditMemoryModalState();
}

class _EditMemoryModalState extends ConsumerState<EditMemoryModal> {
  late final TextEditingController _storyController;
  late final TextEditingController _locationController;
  late String _mood;
  String? _newPhotoPath;
  String? _newThumbnailPath;
  bool _isCompressing = false;

  bool _showCreateMood = false;
  String? _editingCustomMood;

  @override
  void initState() {
    super.initState();
    _storyController = TextEditingController(
      text: widget.memory.story.replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), '\n'),
    );
    _locationController = TextEditingController(text: widget.memory.location?.name ?? '');
    _mood = widget.memory.mood;
  }

  @override
  void dispose() {
    _storyController.dispose();
    _locationController.dispose();
    super.dispose();
  }

  Future<void> _pickPhoto() async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      backgroundColor: AppColors.surface,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.camera_alt_outlined, color: Colors.white70),
              title: Text('addMemory.camera'.tr(), style: AppTextStyles.body),
              onTap: () => Navigator.pop(context, ImageSource.camera),
            ),
            ListTile(
              leading: const Icon(Icons.photo_library_outlined, color: Colors.white70),
              title: Text('addMemory.photoLibrary'.tr(), style: AppTextStyles.body),
              onTap: () => Navigator.pop(context, ImageSource.gallery),
            ),
          ],
        ),
      ),
    );
    if (source == null) return;
    final picked = await ImagePicker().pickImage(source: source, imageQuality: 100);
    if (picked == null) return;

    setState(() => _isCompressing = true);
    try {
      final media = ref.read(mediaStoreProvider);
      final result = await media.compressAndSave(picked, idPrefix: _uuid.v4());
      setState(() {
        _newPhotoPath = result.photoPath;
        _newThumbnailPath = result.thumbnailPath;
      });
    } finally {
      if (mounted) setState(() => _isCompressing = false);
    }
  }

  void _handleSave() {
    final locationName = _locationController.text.trim();
    widget.onSave(MemoryEditResult(
      story: _storyController.text.trim().replaceAll('\n', '<br/>'),
      mood: _mood,
      location: locationName.isEmpty ? null : MemoryLocation(name: locationName, lat: 0, lng: 0),
      clearLocation: locationName.isEmpty,
      photoPath: _newPhotoPath,
      thumbnailPath: _newThumbnailPath,
    ));
    widget.onClose();
  }

  @override
  Widget build(BuildContext context) {
    final allMoods = ref.watch(moodsProvider);
    final media = ref.read(mediaStoreProvider);

    return Stack(
      children: [
        GestureDetector(
          onTap: widget.onClose,
          child: Container(color: AppColors.background.withOpacity(0.85)),
        ),
        Align(
          alignment: Alignment.bottomCenter,
          child: SafeArea(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: Container(
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  border: Border.all(color: AppColors.white10),
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                ),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('common.edit'.tr(), style: AppTextStyles.title),
                          Material(
                            color: AppColors.white05,
                            shape: const CircleBorder(),
                            child: InkWell(
                              onTap: widget.onClose,
                              customBorder: const CircleBorder(),
                              child: SizedBox(
                                width: 28,
                                height: 28,
                                child: Center(child: Text('✕', style: AppTextStyles.mono(fontSize: 13, color: AppColors.white50))),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Flexible(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('memoryView.photo'.tr(), style: AppTextStyles.label),
                            const SizedBox(height: 8),
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(12),
                                  child: FutureBuilder<File>(
                                    future: media.fileFor(_newThumbnailPath ?? widget.memory.thumbnailPath),
                                    builder: (context, snapshot) {
                                      if (!snapshot.hasData) return const SizedBox(width: 64, height: 64);
                                      return Image.file(snapshot.data!, width: 64, height: 64, fit: BoxFit.cover);
                                    },
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    GestureDetector(
                                      onTap: _isCompressing ? null : _pickPhoto,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                        decoration: BoxDecoration(color: AppColors.white05, borderRadius: BorderRadius.circular(8)),
                                        child: Text(
                                          _isCompressing ? 'addMemory.convertingToWebp'.tr() : 'addMemory.changePhoto'.tr(),
                                          style: AppTextStyles.mono(fontSize: 11, color: AppColors.white50),
                                        ),
                                      ),
                                    ),
                                    if (_newPhotoPath != null)
                                      Padding(
                                        padding: const EdgeInsets.only(top: 4),
                                        child: Text('memoryView.newPhotoReady'.tr(), style: AppTextStyles.mono(fontSize: 10, color: AppColors.white25)),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                            const SizedBox(height: 20),
                            Text('memoryView.story'.tr(), style: AppTextStyles.label),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _storyController,
                              maxLines: 4,
                              decoration: InputDecoration(
                                filled: true,
                                fillColor: AppColors.white05,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: AppColors.white10)),
                              ),
                              style: AppTextStyles.mono(fontSize: 13, color: AppColors.white80),
                            ),
                            const SizedBox(height: 20),
                            Text('memoryView.mood'.tr(), style: AppTextStyles.label),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                for (final m in allMoods) _buildMoodChip(m),
                                GestureDetector(
                                  onTap: () => setState(() {
                                    _showCreateMood = true;
                                    _editingCustomMood = null;
                                  }),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                    decoration: BoxDecoration(borderRadius: BorderRadius.circular(999), border: Border.all(color: AppColors.white15)),
                                    child: Text('+', style: AppTextStyles.mono(fontSize: 12, color: AppColors.white30)),
                                  ),
                                ),
                              ],
                            ),
                            if (_showCreateMood)
                              Padding(
                                padding: const EdgeInsets.only(top: 8),
                                child: CreateMoodForm(
                                  key: ValueKey(_editingCustomMood ?? 'new'),
                                  initial: _editingCustomMood != null
                                      ? MoodFormData(
                                          label: allMoods.firstWhere((m) => m.value == _editingCustomMood).label,
                                          emoji: allMoods.firstWhere((m) => m.value == _editingCustomMood).emoji,
                                          color: allMoods.firstWhere((m) => m.value == _editingCustomMood).color,
                                        )
                                      : null,
                                  onCancel: () => setState(() {
                                    _showCreateMood = false;
                                    _editingCustomMood = null;
                                  }),
                                  onSave: (data) async {
                                    final notifier = ref.read(moodsProvider.notifier);
                                    if (_editingCustomMood != null) {
                                      await notifier.editMood(_editingCustomMood!, label: data.label, emoji: data.emoji, color: data.color);
                                    } else {
                                      final newValue = await notifier.addMood(label: data.label, emoji: data.emoji, color: data.color);
                                      setState(() => _mood = newValue);
                                    }
                                    setState(() {
                                      _showCreateMood = false;
                                      _editingCustomMood = null;
                                    });
                                  },
                                ),
                              ),
                            const SizedBox(height: 20),
                            Row(
                              children: [
                                Text('memoryView.location'.tr(), style: AppTextStyles.label),
                                const SizedBox(width: 6),
                                Text('memoryView.optional'.tr(), style: AppTextStyles.mono(fontSize: 9, color: AppColors.white15)),
                              ],
                            ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _locationController,
                              decoration: InputDecoration(
                                hintText: 'memoryView.locationPlaceholder'.tr(),
                                hintStyle: AppTextStyles.mono(fontSize: 12, color: AppColors.white20),
                                filled: true,
                                fillColor: AppColors.white05,
                                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: AppColors.white10)),
                              ),
                              style: AppTextStyles.mono(fontSize: 13, color: AppColors.white70),
                            ),
                          ],
                        ),
                      ),
                    ),
                    Container(height: 1, color: AppColors.white05),
                    Padding(
                      padding: const EdgeInsets.all(20),
                      child: Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: widget.onClose,
                              style: OutlinedButton.styleFrom(side: BorderSide.none, backgroundColor: AppColors.white05, padding: const EdgeInsets.symmetric(vertical: 12)),
                              child: Text('memoryView.cancel'.tr(), style: AppTextStyles.mono(fontSize: 13, color: AppColors.white50)),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: _handleSave,
                              style: ElevatedButton.styleFrom(backgroundColor: AppColors.white10, padding: const EdgeInsets.symmetric(vertical: 12)),
                              child: Text('memoryView.save'.tr(), style: AppTextStyles.mono(fontSize: 13, color: AppColors.white80)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Future<void> _showCustomMoodActions(MoodDefinition m) async {
    final action = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: AppColors.surface,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Text('✏️'),
              title: Text('Edit "${m.label}"', style: AppTextStyles.body),
              onTap: () => Navigator.pop(context, 'edit'),
            ),
            ListTile(
              leading: const Text('🗑️'),
              title: Text('Delete "${m.label}"', style: AppTextStyles.mono(fontSize: 13, color: const Color(0xFFF87171))),
              onTap: () => Navigator.pop(context, 'delete'),
            ),
          ],
        ),
      ),
    );
    if (action == 'edit') {
      setState(() {
        _editingCustomMood = m.value;
        _showCreateMood = true;
      });
    } else if (action == 'delete' && mounted) {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          backgroundColor: AppColors.surface,
          content: Text('Delete this mood?', style: AppTextStyles.body),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: Text('Cancel', style: AppTextStyles.mono(fontSize: 12, color: AppColors.white50))),
            TextButton(onPressed: () => Navigator.pop(context, true), child: Text('Delete', style: AppTextStyles.mono(fontSize: 12, color: const Color(0xFFF87171)))),
          ],
        ),
      );
      if (confirmed == true) {
        await ref.read(moodsProvider.notifier).deleteMood(m.value);
        if (_mood == m.value) setState(() => _mood = 'quiet-joy');
      }
    }
  }

  Widget _buildMoodChip(MoodDefinition m) {
    final selected = _mood == m.value;
    return GestureDetector(
      onTap: () => setState(() => _mood = m.value),
      onLongPress: m.isCustom ? () => _showCustomMoodActions(m) : null,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          color: selected ? AppColors.white10 : AppColors.white05,
          border: Border.all(color: selected ? AppColors.fromHex(m.color).withOpacity(0.6) : AppColors.white08),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (!m.isCustom) ...[
              Container(width: 6, height: 6, decoration: BoxDecoration(color: AppColors.fromHex(m.color), shape: BoxShape.circle)),
              const SizedBox(width: 6),
            ],
            Text(m.emoji, style: const TextStyle(fontSize: 12)),
            const SizedBox(width: 4),
            Text(
              m.isCustom ? m.label : 'memory.mood.${m.value}'.tr(),
              style: AppTextStyles.mono(fontSize: 12, color: selected ? AppColors.white80 : AppColors.white40),
            ),
          ],
        ),
      ),
    );
  }
}
