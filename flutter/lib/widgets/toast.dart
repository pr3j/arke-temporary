// lib/widgets/toast.dart
// Ported from App.tsx's ToastBar + toast() callback: bottom-center pill
// stack, 3s auto-dismiss, tap to dismiss early, ok (white) vs err (red).

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';

const _uuid = Uuid();

enum ToastType { ok, err }

class ToastMessage {
  final String id;
  final String message;
  final ToastType type;
  const ToastMessage({required this.id, required this.message, required this.type});
}

class ToastNotifier extends StateNotifier<List<ToastMessage>> {
  ToastNotifier() : super(const []);

  void show(String message, [ToastType type = ToastType.ok]) {
    final toast = ToastMessage(id: _uuid.v4(), message: message, type: type);
    state = [...state, toast];
    Timer(const Duration(seconds: 3), () => remove(toast.id));
  }

  void remove(String id) {
    state = state.where((t) => t.id != id).toList();
  }
}

final toastProvider = StateNotifierProvider<ToastNotifier, List<ToastMessage>>((ref) {
  return ToastNotifier();
});

/// Sits at the root of the app shell, above everything else, and renders
/// whatever's currently in toastProvider — same "fixed bottom-6 z-[200]"
/// positioning as web.
class ToastOverlay extends ConsumerWidget {
  const ToastOverlay({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final toasts = ref.watch(toastProvider);
    return Positioned(
      left: 0,
      right: 0,
      bottom: 24,
      child: IgnorePointer(
        ignoring: toasts.isEmpty,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final t in toasts)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: _ToastPill(toast: t),
              ),
          ],
        ),
      ),
    );
  }
}

class _ToastPill extends ConsumerWidget {
  final ToastMessage toast;
  const _ToastPill({required this.toast});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isErr = toast.type == ToastType.err;
    return GestureDetector(
      onTap: () => ref.read(toastProvider.notifier).remove(toast.id),
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        duration: const Duration(milliseconds: 200),
        builder: (context, value, child) => Opacity(
          opacity: value,
          child: Transform.translate(offset: Offset(0, (1 - value) * 20), child: child),
        ),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
          decoration: BoxDecoration(
            color: isErr ? const Color(0x667F1D1D) : AppColors.white10,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: isErr ? const Color(0x4DEF4444) : AppColors.white20),
          ),
          child: Text(
            toast.message,
            style: AppTextStyles.mono(
              fontSize: 12,
              color: isErr ? const Color(0xFFFCA5A5) : AppColors.white80,
              letterSpacing: 0.5,
            ),
          ),
        ),
      ),
    );
  }
}
