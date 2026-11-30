// lib/widgets/life_review_scene.dart
//
// The landing screen's background scene. Replaces web's literal black-hole
// Three.js render with an original Flutter-native equivalent — a
// CustomPainter particle field — built from a cinematic brief the user
// provided: a "life review," the phenomenon near-death accounts describe
// as an entire lifetime of memory replaying at once, reimagined poetically
// (not as a supernatural claim) as thousands of small luminous fragments
// that bloom outward from a single point, hang together as a vast
// constellation, then quietly collapse back into that one point of light.
//
// That's a genuinely perfect fit for ARK-E's own premise — an archive of
// memories orbiting a person — so rather than treat the brief as a
// one-shot video to render, it's re-staged here as this screen's ambient,
// endlessly-looping identity: point → bloom → constellation → collapse →
// point → bloom again. Nothing about a person's archive ever really
// vanishes; it keeps quietly reassembling, the same way this loop does.
// This is also why there's no drag-to-orbit interaction here (unlike web's
// OrbitControls-driven camera): the brief describes the viewer as a
// witness, not a participant, and a passive ambient scene is both truer to
// that and avoids reimplementing 3D camera controls on a 2D canvas.
//
// See ARCHITECTURE.md's "Not decided yet" section for why this is a
// CustomPainter approximation (option (c) there) rather than a ported 3D
// engine or a raw fragment shader: no Three.js/WebGL equivalent ships with
// Flutter, and a hand-authored Canvas particle field is the lowest-risk,
// fastest-to-verify-without-a-real-device option of the three — while
// still chasing the brief's own direction (volumetric warm light,
// photographic/tactile rather than holographic, no literal floating
// rectangles, no sci-fi UI chrome).

import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

class _Mote {
  final double angle; // radians, fixed orbital position
  final double orbitRadius; // fraction of the field's half-extent, 0..1
  final double size; // base glow radius in logical px
  final Color color;
  final double phaseOffset; // 0..1, staggers this mote's bloom/collapse timing
  final double driftSpeed; // slow independent rotation, gives parallax
  final double ageBias; // -1..1, nudges collapse-start earlier (older) or later

  const _Mote({
    required this.angle,
    required this.orbitRadius,
    required this.size,
    required this.color,
    required this.phaseOffset,
    required this.driftSpeed,
    required this.ageBias,
  });
}

/// Warm-dominant palette, same weighting web's own starfield uses in
/// addStarfield() (~70% white/warm-white, ~20% warm amber/gold, ~10% cool
/// blue-violet) — keeps this screen visually of a piece with the rest of
/// the app's star/constellation imagery, and matches the brief's own
/// "warm sunlight, soft amber... early memories" → "warm-white and golden
/// fragments" color direction.
const _kWarmPalette = [
  Color(0xFFFDF6E3), // near-white warm
  Color(0xFFF3D9A4), // soft amber
  Color(0xFFE8B968), // gold
  Color(0xFFD98E4A), // warm ember
];
const _kCoolPalette = [
  Color(0xFF8FA8D9), // cool blue, echoes 'lonely machine' mood
  Color(0xFFB98FD9), // soft violet
];

List<_Mote> _generateMotes(int count, List<Color> personalAccents, Random rng) {
  return List.generate(count, (i) {
    final useCool = rng.nextDouble() < 0.08;
    final usePersonal = !useCool && personalAccents.isNotEmpty && rng.nextDouble() < 0.22;
    final color = useCool
        ? _kCoolPalette[rng.nextInt(_kCoolPalette.length)]
        : usePersonal
            ? personalAccents[rng.nextInt(personalAccents.length)]
            : _kWarmPalette[rng.nextInt(_kWarmPalette.length)];
    // Denser toward mid-radius, a handful reaching further out for
    // "cosmic scale" depth — mirrors the brief's near→far constellation.
    final radiusT = pow(rng.nextDouble(), 0.6).toDouble();
    return _Mote(
      angle: rng.nextDouble() * pi * 2,
      orbitRadius: 0.22 + radiusT * 0.85,
      size: 1.4 + pow(rng.nextDouble(), 2.2).toDouble() * 3.4,
      color: color,
      phaseOffset: rng.nextDouble() * 0.05,
      driftSpeed: (rng.nextDouble() - 0.5) * 0.06,
      ageBias: (rng.nextDouble() - 0.5) * 2,
    );
  });
}

class LifeReviewScene extends StatefulWidget {
  /// Extra accent colors drawn from the person's own archive (mood colors
  /// actually in use), blended sparingly into the palette so a returning
  /// user's entry scene is quietly, subtly theirs — never enough to look
  /// like literal data visualization, just a warmer sense of "this is my
  /// archive," matching the brief's insistence that ordinary, personal
  /// fragments matter as much as dramatic ones.
  final List<Color> personalAccents;
  final int memoryCount;
  final bool active;

  const LifeReviewScene({super.key, this.personalAccents = const [], this.memoryCount = 0, this.active = true});

  @override
  State<LifeReviewScene> createState() => _LifeReviewSceneState();
}

class _LifeReviewSceneState extends State<LifeReviewScene> with TickerProviderStateMixin {
  // The full bloom → constellation → collapse breathing cycle. ~17s is
  // slow enough to read as contemplative (this plays behind a screen
  // people may sit on for a moment, not a few-frame transition) without
  // ever feeling static.
  late final AnimationController _cycle = AnimationController(vsync: this, duration: const Duration(milliseconds: 17000))..repeat();

  // The central point's own faster breathing pulse — independent of the
  // big cycle, it's the one thing on screen that's always present, echoing
  // the brief's closing image: everything else may bloom and fade, but a
  // single point of light persists.
  late final AnimationController _pulse = AnimationController(vsync: this, duration: const Duration(milliseconds: 3200))..repeat(reverse: true);

  late List<_Mote> _motes;
  late List<Offset> _starfield; // fixed, unrelated to the mote cycle — distant background stars
  late List<double> _starOpacity;
  int _moteCount = 0;

  @override
  void initState() {
    super.initState();
    _regenerate();
  }

  @override
  void didUpdateWidget(covariant LifeReviewScene oldWidget) {
    super.didUpdateWidget(oldWidget);
    final desiredCount = _countFor(widget.memoryCount);
    if (desiredCount != _moteCount) _regenerate();
    if (widget.active != oldWidget.active) {
      if (widget.active) {
        _cycle.repeat();
        _pulse.repeat(reverse: true);
      } else {
        _cycle.stop();
        _pulse.stop();
      }
    }
  }

  // More of the person's own memories on record → a slightly richer
  // field, capped well short of anywhere near a real per-frame cost
  // problem. Purely cosmetic (nothing here reads real memory content),
  // but it means the archive visibly "grows" the way the app's whole
  // premise promises — someone with a thousand memories sees a fuller sky
  // than someone who just opened the app for the first time.
  int _countFor(int memoryCount) => (90 + memoryCount * 2).clamp(90, 260);

  void _regenerate() {
    final rng = Random();
    _moteCount = _countFor(widget.memoryCount);
    _motes = _generateMotes(_moteCount, widget.personalAccents, rng);
    _starfield = List.generate(140, (_) => Offset(rng.nextDouble(), rng.nextDouble()));
    _starOpacity = List.generate(140, (_) => 0.08 + rng.nextDouble() * 0.35);
  }

  @override
  void dispose() {
    _cycle.dispose();
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: AnimatedBuilder(
        animation: Listenable.merge([_cycle, _pulse]),
        builder: (context, _) {
          return CustomPaint(
            painter: _LifeReviewPainter(
              t: _cycle.value,
              pulse: _pulse.value,
              motes: _motes,
              starfield: _starfield,
              starOpacity: _starOpacity,
            ),
            size: Size.infinite,
          );
        },
      ),
    );
  }
}

class _LifeReviewPainter extends CustomPainter {
  final double t;
  final double pulse;
  final List<_Mote> motes;
  final List<Offset> starfield;
  final List<double> starOpacity;

  _LifeReviewPainter({
    required this.t,
    required this.pulse,
    required this.motes,
    required this.starfield,
    required this.starOpacity,
  });

  // Per-mote local progress through bloom(0.06–0.40) → hold(0.40–0.60) →
  // collapse(0.60–0.94) → dark(0.94–1.06, wraps), each mote nudged by its
  // own phaseOffset/ageBias so fragments emerge and fade a little
  // unevenly — "some are only a few seconds, some last longer" — while
  // still reading as one unfolding wave, not scattered noise.
  double _radiusFactor(_Mote m, double globalT) {
    final collapseShift = m.ageBias * 0.035;
    final lt = (globalT + m.phaseOffset) % 1.0;
    if (lt < 0.06) return 0.0;
    if (lt < 0.40) {
      final p = (lt - 0.06) / 0.34;
      return Curves.easeOutCubic.transform(p.clamp(0.0, 1.0));
    }
    if (lt < 0.60 + collapseShift) return 1.0;
    if (lt < 0.94 + collapseShift) {
      final span = 0.34;
      final p = (lt - (0.60 + collapseShift)) / span;
      return 1.0 - Curves.easeInCubic.transform(p.clamp(0.0, 1.0));
    }
    return 0.0;
  }

  double _opacityFactor(double radiusFactor, double globalLt) {
    // Fades in/out slightly ahead of the radius animation so nothing pops
    // sharply into existence — matches "the point expands... the memory
    // suddenly dissolves" softness from the brief.
    return Curves.easeInOut.transform(radiusFactor.clamp(0.0, 1.0));
  }

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height * 0.42);
    final baseExtent = min(size.width, size.height) * 0.62;

    // Global "camera pulls backward" — the whole field breathes slightly
    // outward/inward across the cycle, intimate at bloom's start, most
    // spread-out (cosmic) at full hold, drawing back in as it collapses.
    final pullBack = 0.86 + 0.30 * Curves.easeInOut.transform((sin((t * 2 * pi) - pi / 2) + 1) / 2);

    _paintStarfield(canvas, size);
    _paintMotes(canvas, center, baseExtent * pullBack);
    _paintCentralPoint(canvas, center);
  }

  void _paintStarfield(Canvas canvas, Size size) {
    final paint = Paint()..style = PaintingStyle.fill;
    for (var i = 0; i < starfield.length; i++) {
      final o = starfield[i];
      paint.color = Colors.white.withOpacity(starOpacity[i]);
      canvas.drawCircle(Offset(o.dx * size.width, o.dy * size.height), 0.7, paint);
    }
  }

  void _paintMotes(Canvas canvas, Offset center, double extent) {
    for (final m in motes) {
      final r = _radiusFactor(m, t);
      if (r <= 0.001) continue;
      final opacity = _opacityFactor(r, t);
      final drift = m.angle + m.driftSpeed * t * 2 * pi;
      final dist = extent * m.orbitRadius * r;
      final pos = center + Offset(cos(drift) * dist, sin(drift) * dist * 0.72);

      // Soft outer glow via radial shader (cheaper at this particle count
      // than a Gaussian MaskFilter blur per circle), then a small bright
      // core on top — reads as "photographic, tactile" warm light rather
      // than a flat dot or a holographic ring.
      final glowRadius = m.size * (2.6 + r * 1.4);
      final glowPaint = Paint()
        ..shader = ui.Gradient.radial(pos, glowRadius, [
          m.color.withOpacity(0.55 * opacity),
          m.color.withOpacity(0.0),
        ]);
      canvas.drawCircle(pos, glowRadius, glowPaint);

      final corePaint = Paint()..color = m.color.withOpacity(0.85 * opacity);
      canvas.drawCircle(pos, m.size * 0.55, corePaint);
    }
  }

  void _paintCentralPoint(Canvas canvas, Offset center) {
    // Always present — the one constant across the whole loop. Breathes
    // gently via the independent, faster _pulse controller.
    final breath = 0.85 + pulse * 0.3;
    final coreRadius = 3.2 * breath;

    final outerGlow = Paint()
      ..shader = ui.Gradient.radial(center, coreRadius * 9, [
        const Color(0xFFFDF0D8).withOpacity(0.30 * breath),
        const Color(0xFFFDF0D8).withOpacity(0.0),
      ]);
    canvas.drawCircle(center, coreRadius * 9, outerGlow);

    final midGlow = Paint()
      ..shader = ui.Gradient.radial(center, coreRadius * 3.2, [
        const Color(0xFFFFF7E6).withOpacity(0.75 * breath),
        const Color(0xFFFFF7E6).withOpacity(0.0),
      ]);
    canvas.drawCircle(center, coreRadius * 3.2, midGlow);

    final core = Paint()..color = Colors.white.withOpacity(0.9);
    canvas.drawCircle(center, coreRadius, core);
  }

  @override
  bool shouldRepaint(covariant _LifeReviewPainter oldDelegate) => true;
}
