// lib/screens/landing_screen.dart
//
// Real implementation, replacing the placeholder. See
// lib/widgets/life_review_scene.dart's header for the full reasoning
// behind what's rendered here and how it relates to web's
// BlackHoleLanding.tsx (mobile variant) — this file is just the overlay
// chrome (title, hint, enter button) laid on top of that ambient scene,
// matching web's header/footer layout almost exactly:
//   - top: "ARKE" wordmark + thin underline
//   - bottom: (if no memories yet) a short prompt, then the enter button,
//     then a small ambient caption
// One intentional swap: web's bottom caption is an interaction hint
// ("touch to rotate") for its drag-to-orbit camera. This scene has no
// camera to orbit — it's ambient, not interactive — so
// `landing.touchToRotate`/`dragHint` don't apply here; `landing.hint`
// ("memories orbiting the event horizon") is used instead, since it's
// already exactly the right kind of ambient, non-interactive caption and
// was sitting unused in every translation file.

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/memories_provider.dart';
import '../providers/mood_provider.dart';
import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';
import '../widgets/life_review_scene.dart';

class LandingScreen extends ConsumerStatefulWidget {
  final bool hasMemories;
  final VoidCallback onEnter;

  /// Whether this stage is the one actually visible right now. app_shell
  /// keeps this widget mounted inside an `IndexedStack` even while showing
  /// a different stage (so e.g. the constellation's scroll position
  /// survives switching away and back — see ARCHITECTURE.md's "Known
  /// follow-up" note, which this resolves for the landing scene
  /// specifically): without this, the ambient particle animation would
  /// keep ticking, and spending GPU/CPU, indefinitely in the background
  /// even while the person is deep in a memory or writing a reply.
  final bool active;

  const LandingScreen({super.key, required this.hasMemories, required this.onEnter, this.active = true});

  @override
  ConsumerState<LandingScreen> createState() => _LandingScreenState();
}

class _LandingScreenState extends ConsumerState<LandingScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _ui = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))..forward();
  bool _entering = false;

  @override
  void dispose() {
    _ui.dispose();
    super.dispose();
  }

  Animation<double> _fade(double startFraction) =>
      CurvedAnimation(parent: _ui, curve: Interval(startFraction, 1.0, curve: Curves.easeOut));

  Future<void> _handleEnter() async {
    if (_entering) return;
    setState(() => _entering = true);
    // Small pause before transitioning, same beat web's mobile landing uses
    // (a 600ms delay after tapping enter) — long enough to register as a
    // deliberate moment, short enough not to feel like a loading wait.
    await Future<void>.delayed(const Duration(milliseconds: 260));
    if (mounted) widget.onEnter();
  }

  @override
  Widget build(BuildContext context) {
    final memories = ref.watch(memoriesProvider).memories;
    final allMoods = ref.watch(moodsProvider);

    final usedMoodHexes = <String>{};
    for (final m in memories) {
      final mood = allMoods.where((mm) => mm.value == m.mood).firstOrNull;
      if (mood != null) usedMoodHexes.add(mood.color);
    }
    final personalAccents = usedMoodHexes.take(6).map(AppColors.fromHex).toList();

    return AnimatedOpacity(
      duration: const Duration(milliseconds: 220),
      opacity: _entering ? 0.0 : 1.0,
      child: Container(
        color: Colors.black,
        child: Stack(
          fit: StackFit.expand,
          children: [
            LifeReviewScene(personalAccents: personalAccents, memoryCount: memories.length, active: widget.active && !_entering),
            SafeArea(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 28),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    FadeTransition(
                      opacity: _fade(0.0),
                      child: Column(
                        children: [
                          Text(
                            'landing.title'.tr(),
                            style: AppTextStyles.mono(fontSize: 30, color: AppColors.white90, letterSpacing: 9),
                          ),
                          const SizedBox(height: 8),
                          Container(
                            width: 32,
                            height: 1,
                            decoration: const BoxDecoration(
                              gradient: LinearGradient(colors: [Colors.transparent, Colors.white38, Colors.transparent]),
                            ),
                          ),
                        ],
                      ),
                    ),
                    FadeTransition(
                      opacity: _fade(0.25),
                      child: Column(
                        children: [
                          if (!widget.hasMemories)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 40),
                                child: Text(
                                  'landing.noMemories'.tr(),
                                  textAlign: TextAlign.center,
                                  style: AppTextStyles.mono(fontSize: 11, color: AppColors.white30, height: 1.5),
                                ),
                              ),
                            ),
                          Material(
                            color: Colors.transparent,
                            child: InkWell(
                              onTap: _handleEnter,
                              borderRadius: BorderRadius.circular(999),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
                                decoration: BoxDecoration(
                                  color: AppColors.white05,
                                  borderRadius: BorderRadius.circular(999),
                                  border: Border.all(color: AppColors.white15),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text('✦', style: AppTextStyles.mono(fontSize: 11, color: AppColors.white70)),
                                    const SizedBox(width: 8),
                                    Text(
                                      'landing.button'.tr(),
                                      style: AppTextStyles.mono(fontSize: 11, color: AppColors.white70, letterSpacing: 1.5),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 14),
                          Text(
                            'landing.hint'.tr(),
                            style: AppTextStyles.mono(fontSize: 8, color: AppColors.white20, letterSpacing: 1.2),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

extension _FirstOrNull<T> on Iterable<T> {
  T? get firstOrNull => isEmpty ? null : first;
}
