// lib/screens/add_memory_modal.dart
//
// Ported from AddMemoryModal.tsx: photo → story (+mood+location) → done,
// same three-step flow. One deliberate behavior change from web, noted
// where it happens below — see that comment for why.

import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';

import '../models/location.dart';
import '../models/mood.dart';
import '../providers/memories_provider.dart';
import '../providers/mood_provider.dart';
import '../providers/repository_providers.dart';
import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';
import '../widgets/create_mood_form.dart';

enum _Step { photo, story, done }

const _uuid = Uuid();

class AddMemoryModal extends ConsumerStatefulWidget {
  final VoidCallback onClose;
  const AddMemoryModal({super.key, required this.onClose});

  @override
  ConsumerState<AddMemoryModal> createState() => _AddMemoryModalState();
}

class _AddMemoryModalState extends ConsumerState<AddMemoryModal> {
  _Step _step = _Step.photo;
  bool _isCompressing = false;
  bool _isSaving = false;

  String? _photoPath; // relative, from MediaStore
  String? _thumbnailPath;
  int? _origSize;
  int? _compSize;

  final _storyController = TextEditingController();
  final _locationController = TextEditingController();
  String _mood = 'quiet-joy';

  bool _showCreateMood = false;
  String? _editingCustomMood;

  @override
  void dispose() {
    _storyController.dispose();
    _locationController.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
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
    await _handleFile(picked);
  }

  Future<void> _handleFile(XFile file) async {
    setState(() => _isCompressing = true);
    try {
      final media = ref.read(mediaStoreProvider);
      final origSize = await file.length();
      // Prefix is just a unique local filename, independent of whatever id
      // the memory ends up with — see arke_repository.dart's export step for
      // where the {memoryId}_photo naming convention actually gets applied.
      final result = await media.compressAndSave(file, idPrefix: _uuid.v4());
      final compSize = await (await media.fileFor(result.photoPath)).length();

      setState(() {
        _photoPath = result.photoPath;
        _thumbnailPath = result.thumbnailPath;
        _origSize = origSize;
        _compSize = compSize;
        _step = _Step.story;
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('addMemory.imageCompressionFailed'.tr())),
        );
      }
    } finally {
      if (mounted) setState(() => _isCompressing = false);
    }
  }

  Future<void> _handleSave() async {
    if (_photoPath == null || _thumbnailPath == null || _storyController.text.trim().isEmpty) return;
    setState(() => _isSaving = true);
    try {
      final location = _locationController.text.trim();
      await ref.read(memoriesProvider.notifier).addMemory(
            photoPath: _photoPath!,
            thumbnailPath: _thumbnailPath!,
            story: _storyController.text.trim().replaceAll('\n', '<br/>'),
            mood: _mood,
            location: location.isEmpty ? null : MemoryLocation(name: location, lat: 0, lng: 0),
          );
      setState(() => _step = _Step.done);
      // Web closes the modal from the parent the instant addMemory resolves,
      // which races the 'done' step's own celebratory animation — in
      // practice the "saved" checkmark is rarely visible before the modal
      // is already gone. Owning the close timing here instead means it
      // actually gets seen, which is clearly the intent of having a
      // dedicated done step at all.
      await Future<void>.delayed(const Duration(milliseconds: 1100));
      if (mounted) widget.onClose();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${'addMemory.saveFailed'.tr()}: ${'addMemory.unknown'.tr()} ($e)')),
        );
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  String _fmtBytes(int b) => b > 1e6 ? '${(b / 1e6).toStringAsFixed(1)}MB' : '${(b / 1024).toStringAsFixed(0)}KB';

  @override
  Widget build(BuildContext context) {
    final allMoods = ref.watch(moodsProvider);

    return Stack(
      children: [
        GestureDetector(
          onTap: _step != _Step.done ? widget.onClose : null,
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
                    _buildHeader(),
                    _buildStepDots(),
                    Flexible(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.all(20),
                        child: switch (_step) {
                          _Step.photo => _buildPhotoStep(),
                          _Step.story => _buildStoryStep(allMoods),
                          _Step.done => _buildDoneStep(),
                        },
                      ),
                    ),
                    if (_step == _Step.story) _buildSaveButton(),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildHeader() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              if (_step == _Step.story)
                IconButton(
                  onPressed: () => setState(() => _step = _Step.photo),
                  icon: const Icon(Icons.arrow_back, size: 16, color: Colors.white54),
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(),
                ),
              if (_step == _Step.story) const SizedBox(width: 12),
              Text(
                switch (_step) {
                  _Step.photo => 'addMemory.title'.tr(),
                  _Step.story => 'addMemory.yourStory'.tr(),
                  _Step.done => 'addMemory.saved'.tr(),
                },
                style: AppTextStyles.title,
              ),
            ],
          ),
          if (_step != _Step.done)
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
    );
  }

  Widget _buildStepDots() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        children: [
          for (final s in [_Step.photo, _Step.story])
            Expanded(
              child: Container(
                height: 2,
                margin: const EdgeInsets.only(right: 6),
                decoration: BoxDecoration(
                  color: (_step == _Step.done || _step.index >= s.index) ? AppColors.white40 : AppColors.white10,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildPhotoStep() {
    return Column(
      children: [
        GestureDetector(
          onTap: _isCompressing ? null : _pickImage,
          child: Container(
            constraints: const BoxConstraints(minHeight: 200),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.white15, width: 2, style: BorderStyle.solid),
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 24),
                  child: Column(
                    children: [
                      Text('📷', style: TextStyle(fontSize: 32, color: AppColors.white40)),
                      const SizedBox(height: 12),
                      Text('addMemoryModal.tapToChoose'.tr(), style: AppTextStyles.mono(fontSize: 13, color: AppColors.white50)),
                      const SizedBox(height: 4),
                      Text('addMemoryModal.orDropHere'.tr(), style: AppTextStyles.mono(fontSize: 11, color: AppColors.white20)),
                    ],
                  ),
                ),
                if (_isCompressing)
                  Container(
                    decoration: BoxDecoration(color: Colors.black.withOpacity(0.7), borderRadius: BorderRadius.circular(14)),
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const SizedBox(
                            width: 24,
                            height: 24,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white54),
                          ),
                          const SizedBox(height: 10),
                          Text('addMemory.convertingToWebp'.tr(), style: AppTextStyles.mono(fontSize: 11, color: AppColors.white50)),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        if (_origSize != null && _compSize != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              '${_fmtBytes(_origSize!)} → ${_fmtBytes(_compSize!)} · ${((1 - _compSize! / _origSize!) * 100).round()}% ${'addMemory.smaller'.tr()}',
              style: AppTextStyles.mono(fontSize: 10, color: AppColors.white25),
            ),
          ),
      ],
    );
  }

  Widget _buildStoryStep(List<MoodDefinition> allMoods) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (_thumbnailPath != null)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: FutureBuilder<File>(
                  future: ref.read(mediaStoreProvider).fileFor(_thumbnailPath!),
                  builder: (context, snapshot) {
                    if (!snapshot.hasData) return const SizedBox(width: 64, height: 64);
                    return Image.file(snapshot.data!, width: 64, height: 64, fit: BoxFit.cover);
                  },
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('addMemoryModal.photoReady'.tr(), style: AppTextStyles.mono(fontSize: 11, color: AppColors.white30)),
                    const SizedBox(height: 2),
                    GestureDetector(
                      onTap: () => setState(() {
                        _step = _Step.photo;
                        _photoPath = null;
                        _thumbnailPath = null;
                      }),
                      child: Text('addMemory.changePhoto'.tr(), style: AppTextStyles.mono(fontSize: 10, color: AppColors.white20)),
                    ),
                  ],
                ),
              ),
            ],
          ),
        const SizedBox(height: 16),
        Text('addMemory.yourStory'.tr(), style: AppTextStyles.label),
        const SizedBox(height: 8),
        TextField(
          controller: _storyController,
          maxLines: 4,
          autofocus: true,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            hintText: 'addMemory.storyPlaceholder'.tr(),
            hintStyle: AppTextStyles.mono(fontSize: 12, color: AppColors.white20),
            filled: true,
            fillColor: AppColors.white05,
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: AppColors.white10)),
          ),
          style: AppTextStyles.mono(fontSize: 13, color: AppColors.white80),
        ),
        Align(
          alignment: Alignment.centerRight,
          child: Text('${_storyController.text.length}', style: AppTextStyles.mono(fontSize: 10, color: AppColors.white20)),
        ),
        const SizedBox(height: 16),
        Text('addMemoryModal.mood'.tr(), style: AppTextStyles.label),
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
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: AppColors.white15),
                ),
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
        const SizedBox(height: 16),
        Row(
          children: [
            Text('addMemoryModal.location'.tr(), style: AppTextStyles.label),
            const SizedBox(width: 6),
            Text('addMemoryModal.optional'.tr(), style: AppTextStyles.mono(fontSize: 9, color: AppColors.white15)),
          ],
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _locationController,
          decoration: InputDecoration(
            hintText: 'addMemoryModal.locationPlaceholder'.tr(),
            hintStyle: AppTextStyles.mono(fontSize: 12, color: AppColors.white20),
            filled: true,
            fillColor: AppColors.white05,
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: AppColors.white10)),
          ),
          style: AppTextStyles.mono(fontSize: 13, color: AppColors.white70),
        ),
      ],
    );
  }

  Future<void> _showCustomMoodActions(MoodDefinition m) async {
    // Mobile has no hover state, so web's two hover-revealed icon buttons
    // (✏️ edit / 🗑️ delete) on a custom mood chip become a long-press
    // action sheet instead — same two actions, touch-appropriate trigger.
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

  Widget _buildDoneStep() {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 24),
      child: Column(
        children: [
          Container(
            width: 56,
            height: 56,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.white10,
              border: Border.all(color: AppColors.white20),
            ),
            child: Center(child: Text('✦', style: TextStyle(fontSize: 24, color: AppColors.white70))),
          ),
          const SizedBox(height: 16),
          Text('addMemoryModal.memorySaved'.tr(), style: AppTextStyles.mono(fontSize: 13, color: AppColors.white70)),
          const SizedBox(height: 4),
          Text('addMemoryModal.willLiveForever'.tr(), style: AppTextStyles.mono(fontSize: 11, color: AppColors.white30)),
        ],
      ),
    );
  }

  Widget _buildSaveButton() {
    final canSave = _storyController.text.trim().isNotEmpty && !_isSaving;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
      child: SizedBox(
        width: double.infinity,
        child: ElevatedButton(
          onPressed: canSave ? _handleSave : null,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.white10,
            disabledBackgroundColor: AppColors.white05,
            padding: const EdgeInsets.symmetric(vertical: 14),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
          child: Text(
            _isSaving ? 'addMemory.saving'.tr() : 'addMemory.saveMemory'.tr(),
            style: AppTextStyles.mono(fontSize: 13, color: AppColors.white80),
          ),
        ),
      ),
    );
  }
}
