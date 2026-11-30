// lib/widgets/reply_composer.dart
//
// Ported from web/src/components/memory/MemoryView.tsx's ReplyComposer.
// Used both for the top-level "reply to your past self" box and for
// replying to a reply / editing a reply, same as web reuses one component
// for all three.
//
// One data-model difference from web, consistent with the rest of this
// app (see ARCHITECTURE.md's "Photos: local files, not base64"): attached
// images are compressed and written to the media directory immediately on
// pick, and this widget works with relative file paths, not base64 data
// URLs held in memory until submit.

import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';

import '../models/link_preview.dart';
import '../providers/repository_providers.dart';
import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';
import '../utils/link_utils.dart';

const _uuid = Uuid();

class ReplyComposerInitial {
  final String content; // display text, <br/> already converted to \n by caller
  final List<String> imagePaths;
  final List<LinkPreview> links;
  const ReplyComposerInitial({required this.content, this.imagePaths = const [], this.links = const []});
}

class ReplyComposer extends ConsumerStatefulWidget {
  final void Function(String content, List<String> imagePaths, List<LinkPreview> links) onSubmit;
  final VoidCallback onCancel;
  final ReplyComposerInitial? initial;
  final String? label;

  const ReplyComposer({super.key, required this.onSubmit, required this.onCancel, this.initial, this.label});

  @override
  ConsumerState<ReplyComposer> createState() => _ReplyComposerState();
}

class _ReplyComposerState extends ConsumerState<ReplyComposer> {
  late final TextEditingController _textController =
      TextEditingController(text: widget.initial?.content ?? '');
  late final TextEditingController _linkController = TextEditingController();
  late List<String> _imagePaths = List.of(widget.initial?.imagePaths ?? const []);
  late List<LinkPreview> _links = List.of(widget.initial?.links ?? const []);
  bool _showLinkInput = false;
  bool _isAttaching = false;

  @override
  void dispose() {
    _textController.dispose();
    _linkController.dispose();
    super.dispose();
  }

  void _addLink() {
    final raw = _linkController.text.trim();
    if (raw.isEmpty) return;
    final full = raw.startsWith('http') ? raw : 'https://$raw';
    setState(() {
      _links = [..._links, detectLink(full)];
      _linkController.clear();
      _showLinkInput = false;
    });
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

    setState(() => _isAttaching = true);
    try {
      final media = ref.read(mediaStoreProvider);
      final result = await media.compressAndSave(picked, idPrefix: 'reply_${_uuid.v4()}');
      setState(() => _imagePaths = [..._imagePaths, result.photoPath]);
    } finally {
      if (mounted) setState(() => _isAttaching = false);
    }
  }

  void _removeImage(int index) {
    setState(() => _imagePaths = [for (var i = 0; i < _imagePaths.length; i++) if (i != index) _imagePaths[i]]);
  }

  void _removeLink(int index) {
    setState(() => _links = [for (var i = 0; i < _links.length; i++) if (i != index) _links[i]]);
  }

  void _submit() {
    final text = _textController.text.trim();
    if (text.isEmpty && _imagePaths.isEmpty && _links.isEmpty) return;
    widget.onSubmit(text, _imagePaths, _links);
  }

  @override
  Widget build(BuildContext context) {
    final canSubmit = _textController.text.trim().isNotEmpty || _imagePaths.isNotEmpty || _links.isNotEmpty;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(widget.label ?? 'memoryView.whatWouldYouTell'.tr(), style: AppTextStyles.label),
        const SizedBox(height: 8),
        TextField(
          controller: _textController,
          maxLines: 3,
          autofocus: true,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            hintText: 'memoryView.writeToYourself'.tr(),
            hintStyle: AppTextStyles.mono(fontSize: 12, color: AppColors.white20),
            filled: true,
            fillColor: AppColors.white05,
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: AppColors.white10)),
          ),
          style: AppTextStyles.mono(fontSize: 13, color: AppColors.white80),
        ),
        if (_imagePaths.isNotEmpty) ...[
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (var i = 0; i < _imagePaths.length; i++) _AttachedImage(relativePath: _imagePaths[i], onRemove: () => _removeImage(i)),
            ],
          ),
        ],
        if (_links.isNotEmpty) ...[
          const SizedBox(height: 10),
          Column(
            children: [
              for (var i = 0; i < _links.length; i++)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: _RemovableLinkPreview(link: _links[i], onRemove: () => _removeLink(i)),
                ),
            ],
          ),
        ],
        if (_showLinkInput) ...[
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _linkController,
                  autofocus: true,
                  onSubmitted: (_) => _addLink(),
                  decoration: InputDecoration(
                    hintText: 'memoryView.linkPlaceholder'.tr(),
                    hintStyle: AppTextStyles.mono(fontSize: 11, color: AppColors.white20),
                    filled: true,
                    fillColor: AppColors.white05,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: AppColors.white10)),
                  ),
                  style: AppTextStyles.mono(fontSize: 12, color: AppColors.white70),
                ),
              ),
              TextButton(onPressed: _addLink, child: Text('memoryView.add'.tr(), style: AppTextStyles.mono(fontSize: 11, color: AppColors.white60))),
              IconButton(
                onPressed: () => setState(() => _showLinkInput = false),
                icon: Text('✕', style: AppTextStyles.mono(fontSize: 12, color: AppColors.white30)),
              ),
            ],
          ),
        ],
        const SizedBox(height: 10),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                TextButton(
                  onPressed: _isAttaching ? null : _pickImage,
                  child: Text(
                    _isAttaching ? '…' : 'memoryView.photoButton'.tr(),
                    style: AppTextStyles.mono(fontSize: 11, color: AppColors.white30),
                  ),
                ),
                TextButton(
                  onPressed: () => setState(() => _showLinkInput = !_showLinkInput),
                  child: Text('🔗 ${'memoryView.link'.tr()}', style: AppTextStyles.mono(fontSize: 11, color: AppColors.white30)),
                ),
              ],
            ),
            Row(
              children: [
                TextButton(
                  onPressed: widget.onCancel,
                  child: Text('memoryView.cancel'.tr(), style: AppTextStyles.mono(fontSize: 12, color: AppColors.white30)),
                ),
                const SizedBox(width: 4),
                TextButton(
                  onPressed: canSubmit ? _submit : null,
                  style: TextButton.styleFrom(backgroundColor: canSubmit ? AppColors.white10 : AppColors.white05),
                  child: Text('memoryView.send'.tr(), style: AppTextStyles.mono(fontSize: 12, color: AppColors.white70)),
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }
}

class _AttachedImage extends ConsumerWidget {
  final String relativePath;
  final VoidCallback onRemove;
  const _AttachedImage({required this.relativePath, required this.onRemove});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(10),
          child: FutureBuilder<File>(
            future: ref.read(mediaStoreProvider).fileFor(relativePath),
            builder: (context, snapshot) {
              if (!snapshot.hasData) return const SizedBox(width: 64, height: 64);
              return Image.file(snapshot.data!, width: 64, height: 64, fit: BoxFit.cover);
            },
          ),
        ),
        Positioned(
          top: -6,
          right: -6,
          child: GestureDetector(
            onTap: onRemove,
            child: Container(
              width: 18,
              height: 18,
              decoration: BoxDecoration(color: Colors.black, shape: BoxShape.circle, border: Border.all(color: AppColors.white20)),
              child: Center(child: Text('✕', style: AppTextStyles.mono(fontSize: 9, color: AppColors.white60))),
            ),
          ),
        ),
      ],
    );
  }
}

class _RemovableLinkPreview extends StatelessWidget {
  final LinkPreview link;
  final VoidCallback onRemove;
  const _RemovableLinkPreview({required this.link, required this.onRemove});

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        _StaticLinkChip(link: link),
        Positioned(
          top: 6,
          right: 6,
          child: GestureDetector(
            onTap: onRemove,
            child: Container(
              width: 20,
              height: 20,
              decoration: BoxDecoration(color: Colors.black.withOpacity(0.6), shape: BoxShape.circle, border: Border.all(color: AppColors.white20)),
              child: Center(child: Text('✕', style: AppTextStyles.mono(fontSize: 10, color: AppColors.white50))),
            ),
          ),
        ),
      ],
    );
  }
}

/// A non-interactive summary chip for a link that's about to be attached
/// (composer preview only) — the fully-featured, tappable/fetching version
/// is RichLinkCard, used once the reply is actually posted.
class _StaticLinkChip extends StatelessWidget {
  final LinkPreview link;
  const _StaticLinkChip({required this.link});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.white05,
        border: Border.all(color: AppColors.white10),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          Text(
            switch (link.type) {
              LinkType.youtube => '▶',
              LinkType.vimeo => '▶',
              LinkType.image => '🖼',
              LinkType.video => '🎬',
              LinkType.link => '🔗',
            },
            style: const TextStyle(fontSize: 14),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(link.url, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppTextStyles.mono(fontSize: 11, color: AppColors.white40)),
          ),
        ],
      ),
    );
  }
}
