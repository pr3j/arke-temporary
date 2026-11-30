// src/components/LifeReviewScene.tsx
//
// The landing screen's background scene — Skia port of
// arke_flutter/lib/widgets/life_review_scene.dart. Read that file's header
// first: it explains what this actually is (an original ambient scene
// built from a cinematic "life review" brief the user wrote, re-staged as
// an endless bloom → constellation → collapse loop) and why it exists
// instead of a literal 3D black hole port. Everything below is a
// number-for-number port of that file's phase math (see
// ../utils/lifeReviewMath.ts) and mote generation (../utils/lifeReviewMotes.ts)
// — the two mobile apps' landing scenes should look and feel like
// siblings, not just cousins that happen to share a concept.
//
// Rendering technique differs from Flutter's CustomPainter necessarily
// (Skia's React API is declarative, not an imperative paint() callback),
// but the visual approach is the same: a soft outer glow layer (via
// Skia's BlurMask, instead of Flutter's radial-gradient shader — a cheaper
// way to get the same "volumetric warm light" look at this particle
// count) plus a small crisp core circle on top, per mote.
//
// One genuine simplification over Flutter, not a missing feature: Flutter
// needed an explicit `active` prop to pause its AnimationControllers when
// this screen wasn't the visible one, because its `IndexedStack` keeps
// every stage mounted simultaneously (see that file's header and
// ARCHITECTURE.md's now-resolved "Known follow-up" note). This app's
// React Navigation native-stack fully unmounts LandingScreen when
// navigating away (`navigation.replace('Constellation')`), which tears
// down this Canvas and every Reanimated animation on it automatically —
// there's no background-ticking scene to explicitly pause here.

import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Canvas, Circle, Group, BlurMask } from '@shopify/react-native-skia';
import { Easing, SharedValue, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { colorWithOpacityWorklet, opacityFactor, pullBack, radiusFactor } from '../utils/lifeReviewMath';
import { generateMotes, generateStarfield, Mote, moteCountFor, Star } from '../utils/lifeReviewMotes';

interface LifeReviewSceneProps {
  /** Mood colors actually used in the person's own archive — see
   * lifeReviewMotes.ts's header for why these are blended in sparingly. */
  personalAccents?: string[];
  memoryCount?: number;
}

export function LifeReviewScene({ personalAccents = [], memoryCount = 0 }: LifeReviewSceneProps) {
  const { width, height } = useWindowDimensions();

  // The full bloom → constellation → collapse breathing cycle. ~17s is
  // slow enough to read as contemplative (this plays behind a screen
  // people may sit on for a moment, not a few-frame transition) without
  // ever feeling static — same duration as Flutter's version.
  const cycle = useSharedValue(0);
  // The central point's own faster, independent breathing pulse.
  const pulse = useSharedValue(0);

  useEffect(() => {
    cycle.value = withRepeat(withTiming(1, { duration: 17000, easing: Easing.linear }), -1, false);
    pulse.value = withRepeat(withTiming(1, { duration: 3200, easing: Easing.linear }), -1, true);
  }, [cycle, pulse]);

  const moteCount = useMemo(() => moteCountFor(memoryCount), [memoryCount]);
  const motes = useMemo(() => generateMotes(moteCount, personalAccents), [moteCount, personalAccents]);
  const starfield = useMemo(() => generateStarfield(140), []);

  const center = useMemo(() => ({ x: width / 2, y: height * 0.42 }), [width, height]);
  const baseExtent = useMemo(() => Math.min(width, height) * 0.62, [width, height]);

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      {starfield.map((s, i) => (
        <StarDot key={i} star={s} width={width} height={height} />
      ))}
      {motes.map((m, i) => (
        <MoteView key={i} mote={m} cycle={cycle} centerX={center.x} centerY={center.y} baseExtent={baseExtent} />
      ))}
      <CentralPoint pulse={pulse} centerX={center.x} centerY={center.y} />
    </Canvas>
  );
}

function StarDot({ star, width, height }: { star: Star; width: number; height: number }) {
  return <Circle cx={star.xFrac * width} cy={star.yFrac * height} r={0.7} color={`rgba(255,255,255,${star.opacity})`} />;
}

function MoteView({
  mote,
  cycle,
  centerX,
  centerY,
  baseExtent,
}: {
  mote: Mote;
  cycle: SharedValue<number>;
  centerX: number;
  centerY: number;
  baseExtent: number;
}) {
  const rFactor = useDerivedValue(() => radiusFactor(mote.phaseOffset, mote.ageBias, cycle.value));
  const opacity = useDerivedValue(() => opacityFactor(rFactor.value));

  const cx = useDerivedValue(() => {
    const pb = pullBack(cycle.value);
    const drift = mote.angle + mote.driftSpeed * cycle.value * 2 * Math.PI;
    const dist = baseExtent * pb * mote.orbitRadius * rFactor.value;
    return centerX + Math.cos(drift) * dist;
  });
  const cy = useDerivedValue(() => {
    const pb = pullBack(cycle.value);
    const drift = mote.angle + mote.driftSpeed * cycle.value * 2 * Math.PI;
    const dist = baseExtent * pb * mote.orbitRadius * rFactor.value;
    return centerY + Math.sin(drift) * dist * 0.72;
  });

  const glowR = useDerivedValue(() => mote.size * (2.6 + rFactor.value * 1.4));
  const glowBlur = useDerivedValue(() => glowR.value * 0.5);
  const glowColor = useDerivedValue(() => colorWithOpacityWorklet(mote.color, 0.55 * opacity.value));
  const coreColor = useDerivedValue(() => colorWithOpacityWorklet(mote.color, 0.85 * opacity.value));
  const coreR = mote.size * 0.55; // static — only the color's alpha animates

  return (
    <Group>
      <Circle cx={cx} cy={cy} r={glowR} color={glowColor}>
        <BlurMask blur={glowBlur} style="normal" />
      </Circle>
      <Circle cx={cx} cy={cy} r={coreR} color={coreColor} />
    </Group>
  );
}

function CentralPoint({ pulse, centerX, centerY }: { pulse: SharedValue<number>; centerX: number; centerY: number }) {
  // Always present — the one constant across the whole loop. Breathes
  // gently via the independent, faster pulse value.
  const breath = useDerivedValue(() => 0.85 + pulse.value * 0.3);
  const coreRadius = useDerivedValue(() => 3.2 * breath.value);

  const outerGlowR = useDerivedValue(() => coreRadius.value * 9);
  const outerGlowBlur = useDerivedValue(() => outerGlowR.value * 0.4);
  const outerGlowColor = useDerivedValue(() => colorWithOpacityWorklet('#FDF0D8', 0.3 * breath.value));

  const midGlowR = useDerivedValue(() => coreRadius.value * 3.2);
  const midGlowBlur = useDerivedValue(() => midGlowR.value * 0.4);
  const midGlowColor = useDerivedValue(() => colorWithOpacityWorklet('#FFF7E6', 0.75 * breath.value));

  const coreColor = useDerivedValue(() => `rgba(255,255,255,0.9)`);

  return (
    <Group>
      <Circle cx={centerX} cy={centerY} r={outerGlowR} color={outerGlowColor}>
        <BlurMask blur={outerGlowBlur} style="normal" />
      </Circle>
      <Circle cx={centerX} cy={centerY} r={midGlowR} color={midGlowColor}>
        <BlurMask blur={midGlowBlur} style="normal" />
      </Circle>
      <Circle cx={centerX} cy={centerY} r={coreRadius} color={coreColor} />
    </Group>
  );
}
