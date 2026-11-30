// lib/widgets/create_mood_form.dart
// Ported from CreateMoodForm.tsx — emoji + name + color inputs, cancel/save.
// Shared between AddMemoryModal and MemoryView's edit flow (once that's
// built), same as the web app consolidated it into one component used by
// both instead of duplicating the inline form.

import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';

class MoodFormData {
  final String label;
  final String emoji;
  final String color; // hex string, e.g. '#6bc577'
  const MoodFormData({required this.label, required this.emoji, required this.color});
}

class CreateMoodForm extends StatefulWidget {
  final MoodFormData? initial;
  final void Function(MoodFormData) onSave;
  final VoidCallback onCancel;

  const CreateMoodForm({super.key, this.initial, required this.onSave, required this.onCancel});

  @override
  State<CreateMoodForm> createState() => _CreateMoodFormState();
}

class _CreateMoodFormState extends State<CreateMoodForm> {
  late final TextEditingController _labelController;
  late final TextEditingController _emojiController;
  late Color _color;

  @override
  void initState() {
    super.initState();
    _labelController = TextEditingController(text: widget.initial?.label ?? '');
    _emojiController = TextEditingController(text: widget.initial?.emoji ?? '😌');
    _color = AppColors.fromHex(widget.initial?.color ?? '#6bc577');
  }

  @override
  void dispose() {
    _labelController.dispose();
    _emojiController.dispose();
    super.dispose();
  }

  void _handleSave() {
    final label = _labelController.text.trim();
    if (label.isEmpty) return;
    final emoji = _emojiController.text.trim();
    // toRadixString doesn't zero-pad — without padLeft, a color with a
    // leading zero byte (e.g. 0xFF05C577) would produce a 7-char string and
    // silently shift every digit in the substring(2) below.
    final argbHex = _color.value.toRadixString(16).padLeft(8, '0');
    final colorHex = '#${argbHex.substring(2)}';
    widget.onSave(MoodFormData(label: label, emoji: emoji.isEmpty ? '😌' : emoji, color: colorHex));
  }

  Future<void> _pickColor() async {
    // Same fixed swatch set as a typical <input type="color"> quick-pick —
    // full custom color wheel isn't worth the extra dependency here.
    const swatches = [
      '#4a6fa5', '#6bc577', '#d4a53c', '#9999bb', '#c57bb5',
      '#e05d5d', '#5dc9e0', '#e0a15d', '#8f5de0', '#5de0a1',
    ];
    final picked = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: AppColors.surface,
      builder: (context) => Padding(
        padding: const EdgeInsets.all(20),
        child: Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            for (final hex in swatches)
              GestureDetector(
                onTap: () => Navigator.pop(context, hex),
                child: Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: AppColors.fromHex(hex), shape: BoxShape.circle),
                ),
              ),
          ],
        ),
      ),
    );
    if (picked != null) {
      setState(() => _color = AppColors.fromHex(picked));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.white05,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.white10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              SizedBox(
                width: 40,
                height: 40,
                child: TextField(
                  controller: _emojiController,
                  textAlign: TextAlign.center,
                  maxLength: 4,
                  decoration: InputDecoration(
                    counterText: '',
                    filled: true,
                    fillColor: AppColors.white05,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: BorderSide(color: AppColors.white10)),
                  ),
                  style: const TextStyle(fontSize: 18),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _labelController,
                  autofocus: true,
                  decoration: InputDecoration(
                    hintText: 'Mood name',
                    hintStyle: AppTextStyles.mono(fontSize: 13, color: AppColors.white20),
                    filled: true,
                    fillColor: AppColors.white05,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: BorderSide(color: AppColors.white10)),
                  ),
                  style: AppTextStyles.mono(fontSize: 13, color: AppColors.white80),
                ),
              ),
              const SizedBox(width: 8),
              GestureDetector(
                onTap: _pickColor,
                child: Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: _color, borderRadius: BorderRadius.circular(8)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton(
                onPressed: widget.onCancel,
                child: Text('Cancel', style: AppTextStyles.mono(fontSize: 10, color: AppColors.white40)),
              ),
              TextButton(
                onPressed: _handleSave,
                style: TextButton.styleFrom(backgroundColor: AppColors.white10),
                child: Text('Save', style: AppTextStyles.mono(fontSize: 10, color: AppColors.white80)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
