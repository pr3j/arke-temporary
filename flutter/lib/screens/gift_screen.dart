// lib/screens/gift_screen.dart
//
// Ported from web/src/components/gift/TheGift.tsx: a customizable gift-card
// preview (recipient, message, font, colors, background style, image fit)
// rendered from a memory, exported as a shareable image.
//
// Two deliberate mobile adaptations, both simplifications rather than
// feature loses:
// 1. Web generates the card via html2canvas in two steps (a lower-res
//    "preview" pass, then a full-res "download" pass) because the card
//    isn't actually on-screen at full fidelity until captured. Here the
//    card *is* the live on-screen widget, so there's nothing a separate
//    preview step would show that isn't already visible — one
//    RepaintBoundary capture (via a GlobalKey) does the whole job.
// 2. Web triggers a browser download (file-saver). Mobile has no
//    filesystem download folder in the same sense, so this hands the
//    generated PNG to the OS share sheet via share_plus — same package
//    already used for the app's .arke archive export in app_shell.dart —
//    letting the person save it to Photos, share it directly, etc.

import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../models/memory.dart';
import '../providers/repository_providers.dart';
import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';

enum _BgStyle { dark, light, gradient }

enum _ImageFit { cover, contain, none }

const _kSwatches = [
  '#ffffff', '#000000', '#4a6fa5', '#6bc577', '#d4a53c',
  '#9999bb', '#c57bb5', '#e05d5d', '#5dc9e0', '#8f5de0',
];

class _FontOption {
  final String label;
  final List<String> family;
  const _FontOption(this.label, this.family);
}

const _kFonts = [
  _FontOption('Mono', ['SF Mono', 'Menlo', 'Roboto Mono', 'Consolas', 'monospace']),
  _FontOption('Sans', ['Helvetica Neue', 'Roboto', 'Arial', 'sans-serif']),
  _FontOption('Serif', ['Georgia', 'Times New Roman', 'serif']),
  _FontOption('Georgia', ['Georgia', 'serif']),
  _FontOption('Courier New', ['Courier New', 'Courier', 'monospace']),
];

class GiftScreen extends ConsumerStatefulWidget {
  final Memory memory;
  final VoidCallback onClose;

  const GiftScreen({super.key, required this.memory, required this.onClose});

  @override
  ConsumerState<GiftScreen> createState() => _GiftScreenState();
}

class _GiftScreenState extends ConsumerState<GiftScreen> {
  final GlobalKey _cardKey = GlobalKey();

  late final TextEditingController _recipientController = TextEditingController();
  late final TextEditingController _messageController = TextEditingController(text: 'gift.message'.tr());
  _FontOption _font = _kFonts[0];
  Color _textColor = Colors.white;
  Color _accentColor = AppColors.fromHex('#6bc577');
  _BgStyle _bgStyle = _BgStyle.dark;
  _ImageFit _imageFit = _ImageFit.cover;
  bool _isGenerating = false;

  @override
  void dispose() {
    _recipientController.dispose();
    _messageController.dispose();
    super.dispose();
  }

  Future<void> _pickColor(bool forText) async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: AppColors.surface,
      builder: (context) => Padding(
        padding: const EdgeInsets.all(20),
        child: Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            for (final hex in _kSwatches)
              GestureDetector(
                onTap: () => Navigator.pop(context, hex),
                child: Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: AppColors.fromHex(hex), shape: BoxShape.circle, border: Border.all(color: AppColors.white20)),
                ),
              ),
          ],
        ),
      ),
    );
    if (picked == null) return;
    setState(() {
      if (forText) {
        _textColor = AppColors.fromHex(picked);
      } else {
        _accentColor = AppColors.fromHex(picked);
      }
    });
  }

  Future<void> _generateAndShare() async {
    setState(() => _isGenerating = true);
    try {
      final boundary = _cardKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
      if (boundary == null) return;
      // Extra delay lets any pending image frame (network image, file
      // image) finish painting before capture — avoids grabbing a
      // partially-loaded card.
      await Future<void>.delayed(const Duration(milliseconds: 50));
      final ui.Image image = await boundary.toImage(pixelRatio: 3);
      final ByteData? byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      if (byteData == null) return;
      final bytes = byteData.buffer.asUint8List();

      final tempDir = await getTemporaryDirectory();
      final file = File(p.join(tempDir.path, 'ark-e-gift-${DateTime.now().millisecondsSinceEpoch}.png'));
      await file.writeAsBytes(bytes);

      await Share.shareXFiles([XFile(file.path)]);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('gift.generateFailed'.tr())));
      }
    } finally {
      if (mounted) setState(() => _isGenerating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        GestureDetector(
          onTap: widget.onClose,
          child: Container(color: Colors.black.withOpacity(0.9)),
        ),
        SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Container(
                margin: const EdgeInsets.all(16),
                constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.9),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  border: Border.all(color: AppColors.white10),
                  borderRadius: BorderRadius.circular(20),
                ),
                clipBehavior: Clip.antiAlias,
                child: GestureDetector(
                  onTap: () {}, // swallow taps so they don't fall through to the scrim
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Padding(
                        padding: const EdgeInsets.all(16),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text('gift.titleFull'.tr(), style: AppTextStyles.mono(fontSize: 13, color: AppColors.white80)),
                            Material(
                              color: AppColors.white05,
                              shape: const CircleBorder(),
                              child: InkWell(
                                onTap: widget.onClose,
                                customBorder: const CircleBorder(),
                                child: SizedBox(width: 32, height: 32, child: Center(child: Text('✕', style: AppTextStyles.mono(fontSize: 13, color: AppColors.white50)))),
                              ),
                            ),
                          ],
                        ),
                      ),
                      Flexible(
                        child: SingleChildScrollView(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                          child: Column(
                            children: [
                              _buildCard(),
                              const SizedBox(height: 20),
                              _buildControls(),
                              const SizedBox(height: 16),
                              SizedBox(
                                width: double.infinity,
                                child: ElevatedButton.icon(
                                  onPressed: _isGenerating ? null : _generateAndShare,
                                  icon: _isGenerating
                                      ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white70))
                                      : const Icon(Icons.ios_share, size: 16, color: Colors.white70),
                                  label: Text(
                                    _isGenerating ? 'gift.generating'.tr() : 'gift.download'.tr(),
                                    style: AppTextStyles.mono(fontSize: 13, color: AppColors.white80),
                                  ),
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: AppColors.white10,
                                    padding: const EdgeInsets.symmetric(vertical: 14),
                                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildCard() {
    final bgColor = switch (_bgStyle) {
      _BgStyle.dark => Colors.black,
      _BgStyle.light => Colors.white,
      _BgStyle.gradient => const Color(0xFF0A0A0A),
    };
    final overlay = switch (_bgStyle) {
      _BgStyle.dark => Colors.black.withOpacity(0.5),
      _BgStyle.light => Colors.transparent,
      _BgStyle.gradient => Colors.black.withOpacity(0.55),
    };
    final fit = switch (_imageFit) {
      _ImageFit.cover => BoxFit.cover,
      _ImageFit.contain => BoxFit.contain,
      _ImageFit.none => BoxFit.none,
    };
    final media = ref.read(mediaStoreProvider);

    return RepaintBoundary(
      key: _cardKey,
      child: AspectRatio(
        aspectRatio: 4 / 3,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Container(
            color: bgColor,
            child: Stack(
              fit: StackFit.expand,
              children: [
                FutureBuilder<File>(
                  future: media.fileFor(widget.memory.photoPath),
                  builder: (context, snapshot) {
                    if (!snapshot.hasData) return const SizedBox.shrink();
                    return Image.file(snapshot.data!, fit: fit);
                  },
                ),
                Container(color: overlay),
                Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'gift.memoryGift'.tr(),
                            style: TextStyle(fontFamilyFallback: _font.family, fontSize: 11, color: _accentColor),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            widget.memory.story.replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), '\n'),
                            maxLines: 5,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontFamilyFallback: _font.family, fontSize: 15, color: _textColor, height: 1.4),
                          ),
                        ],
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Container(
                            padding: const EdgeInsets.only(top: 10),
                            decoration: BoxDecoration(border: Border(top: BorderSide(color: _accentColor.withOpacity(0.25)))),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text('gift.from'.tr(), style: TextStyle(fontFamilyFallback: _font.family, fontSize: 9, color: _accentColor.withOpacity(0.7))),
                                    Text('gift.you'.tr(), style: TextStyle(fontFamilyFallback: _font.family, fontSize: 12, color: _textColor)),
                                  ],
                                ),
                                if (_recipientController.text.trim().isNotEmpty)
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Text('gift.to'.tr(), style: TextStyle(fontFamilyFallback: _font.family, fontSize: 9, color: _accentColor.withOpacity(0.7))),
                                      Text(_recipientController.text.trim(), style: TextStyle(fontFamilyFallback: _font.family, fontSize: 12, color: _textColor)),
                                    ],
                                  ),
                              ],
                            ),
                          ),
                          if (_messageController.text.trim().isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: Text(
                                '"${_messageController.text.trim()}"',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(fontFamilyFallback: _font.family, fontSize: 11, fontStyle: FontStyle.italic, color: _textColor.withOpacity(0.8)),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildControls() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _labeledField('gift.recipient'.tr(), TextField(
          controller: _recipientController,
          onChanged: (_) => setState(() {}),
          decoration: _fieldDecoration('gift.nameOrBlank'.tr()),
          style: AppTextStyles.mono(fontSize: 13, color: AppColors.white70),
        )),
        const SizedBox(height: 12),
        _labeledField('gift.personalMessage'.tr(), TextField(
          controller: _messageController,
          maxLines: 2,
          onChanged: (_) => setState(() {}),
          decoration: _fieldDecoration(''),
          style: AppTextStyles.mono(fontSize: 13, color: AppColors.white70),
        )),
        const SizedBox(height: 12),
        _labeledField('gift.font'.tr(), Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final f in _kFonts)
              _chip(f.label, selected: f.label == _font.label, onTap: () => setState(() => _font = f)),
          ],
        )),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(child: _labeledField('gift.textColor'.tr(), _colorSwatchButton(_textColor, () => _pickColor(true)))),
            const SizedBox(width: 12),
            Expanded(child: _labeledField('gift.accentColor'.tr(), _colorSwatchButton(_accentColor, () => _pickColor(false)))),
          ],
        ),
        const SizedBox(height: 12),
        _labeledField('gift.backgroundStyle'.tr(), Wrap(
          spacing: 8,
          children: [
            _chip('gift.styleDark'.tr(), selected: _bgStyle == _BgStyle.dark, onTap: () => setState(() => _bgStyle = _BgStyle.dark)),
            _chip('gift.styleLight'.tr(), selected: _bgStyle == _BgStyle.light, onTap: () => setState(() => _bgStyle = _BgStyle.light)),
            _chip('gift.styleGradient'.tr(), selected: _bgStyle == _BgStyle.gradient, onTap: () => setState(() => _bgStyle = _BgStyle.gradient)),
          ],
        )),
        const SizedBox(height: 12),
        _labeledField('gift.imageFit'.tr(), Wrap(
          spacing: 8,
          children: [
            _chip('gift.fitCover'.tr(), selected: _imageFit == _ImageFit.cover, onTap: () => setState(() => _imageFit = _ImageFit.cover)),
            _chip('gift.fitContain'.tr(), selected: _imageFit == _ImageFit.contain, onTap: () => setState(() => _imageFit = _ImageFit.contain)),
            _chip('gift.fitNone'.tr(), selected: _imageFit == _ImageFit.none, onTap: () => setState(() => _imageFit = _ImageFit.none)),
          ],
        )),
      ],
    );
  }

  Widget _labeledField(String label, Widget child) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTextStyles.mono(fontSize: 10, color: AppColors.white40)),
        const SizedBox(height: 6),
        child,
      ],
    );
  }

  InputDecoration _fieldDecoration(String hint) {
    return InputDecoration(
      hintText: hint,
      hintStyle: AppTextStyles.mono(fontSize: 12, color: AppColors.white20),
      filled: true,
      fillColor: AppColors.white05,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: AppColors.white10)),
    );
  }

  Widget _colorSwatchButton(Color color, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 40,
        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(10), border: Border.all(color: AppColors.white10)),
      ),
    );
  }

  Widget _chip(String label, {required bool selected, required VoidCallback onTap}) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          color: selected ? AppColors.white20 : AppColors.white05,
        ),
        child: Text(label, style: AppTextStyles.mono(fontSize: 11, color: selected ? Colors.white : AppColors.white40)),
      ),
    );
  }
}
