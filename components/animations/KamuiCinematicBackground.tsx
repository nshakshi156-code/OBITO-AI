import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import {
  ATMOSPHERE_PRESETS,
  KAMUI_NIGHTFALL,
  type KamuiAtmosphere,
} from '@/constants/kamuiNightfall';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

export interface KamuiCinematicBackgroundProps {
  atmosphere?: KamuiAtmosphere;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

interface EmberSpec {
  id: number;
  leftPct: number;
  size: number;
  duration: number;
  delay: number;
  driftX: number;
  isViolet: boolean;
}

const EMBER_SEEDS: EmberSpec[] = [
  { id: 0, leftPct: 8, size: 3.5, duration: 5400, delay: 0, driftX: 14, isViolet: false },
  { id: 1, leftPct: 18, size: 2.5, duration: 6600, delay: 700, driftX: -12, isViolet: true },
  { id: 2, leftPct: 29, size: 4, duration: 5800, delay: 1400, driftX: 18, isViolet: false },
  { id: 3, leftPct: 41, size: 2.5, duration: 7200, delay: 300, driftX: -10, isViolet: true },
  { id: 4, leftPct: 53, size: 3.5, duration: 6100, delay: 1800, driftX: 12, isViolet: false },
  { id: 5, leftPct: 64, size: 3, duration: 6900, delay: 900, driftX: -16, isViolet: false },
  { id: 6, leftPct: 76, size: 4, duration: 5500, delay: 2200, driftX: 10, isViolet: true },
  { id: 7, leftPct: 87, size: 2.5, duration: 7400, delay: 500, driftX: -14, isViolet: false },
  { id: 8, leftPct: 14, size: 3, duration: 6400, delay: 2600, driftX: 11, isViolet: true },
  { id: 9, leftPct: 35, size: 3, duration: 5900, delay: 1100, driftX: -9, isViolet: false },
  { id: 10, leftPct: 59, size: 2.5, duration: 6700, delay: 2000, driftX: 15, isViolet: true },
  { id: 11, leftPct: 92, size: 3.5, duration: 6200, delay: 1600, driftX: -11, isViolet: false },
];

function FloatingEmber({
  spec,
  primaryColor,
  violetColor,
}: {
  spec: EmberSpec;
  primaryColor: string;
  violetColor: string;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      spec.delay,
      withRepeat(withTiming(1, { duration: spec.duration, easing: Easing.linear }), -1, false)
    );
  }, [progress, spec.delay, spec.duration]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = p < 0.15 ? p / 0.15 : p > 0.78 ? (1 - p) / 0.22 : 0.75;
    return {
      opacity: opacity * 0.8,
      transform: [
        { translateY: -p * 260 },
        { translateX: Math.sin(p * Math.PI * 2) * spec.driftX },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.ember,
        {
          left: `${spec.leftPct}%`,
          width: spec.size,
          height: spec.size,
          borderRadius: spec.size / 2,
          backgroundColor: spec.isViolet ? violetColor : primaryColor,
        },
        animStyle,
      ]}
    />
  );
}

/**
 * Layered moonlit KAMUI NIGHTFALL background.
 * - Layer 1: Deep obsidian atmospheric gradient.
 * - Layer 2: Soft radial energy orbs reacting to the active accent preset.
 * - Layer 3: Subtle dimensional portal ring (optional per screen & intensityMode).
 * - Layer 4: Drifting crimson/violet embers (respects visualQuality & reducedMotion).
 * - Layer 5: Content-protection scrim ensuring WCAG-friendly foreground readability.
 */
export function KamuiCinematicBackground({
  atmosphere = 'default',
  paused = false,
  style,
}: KamuiCinematicBackgroundProps) {
  const preset = ATMOSPHERE_PRESETS[atmosphere] ?? ATMOSPHERE_PRESETS.default;
  const accent = useActiveAccentPreset();
  const { shouldAnimate, particleBudget, intensityMode } = useMotionPreferences(paused);

  const isFocus = intensityMode === 'FOCUS';
  const showPortalRing = preset.showPortalRing && !isFocus;
  const visibleEmbers = useMemo(
    () => (preset.showEmbers && !isFocus ? EMBER_SEEDS.slice(0, particleBudget) : []),
    [isFocus, particleBudget, preset.showEmbers]
  );

  const ringRotation = useSharedValue(0);
  const orbPulse = useSharedValue(1);

  useEffect(() => {
    if (!shouldAnimate) return;
    ringRotation.value = withRepeat(
      withTiming(360, { duration: 28000, easing: Easing.linear }),
      -1,
      false
    );
    orbPulse.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 3800, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 3800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [orbPulse, ringRotation, shouldAnimate]);

  const portalStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ringRotation.value}deg` }],
  }));

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbPulse.value }],
  }));

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" accessible={false}>
      {/* Layer 1: Base moonlit obsidian gradient */}
      <LinearGradient
        colors={preset.gradient}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Layer 2: Breathing atmospheric energy orbs */}
      <Animated.View
        style={[
          styles.orbTopRight,
          { backgroundColor: accent.atmosphereOrbTop, opacity: isFocus ? 0.35 : 0.72 },
          shouldAnimate ? orbStyle : undefined,
        ]}
      />
      <Animated.View
        style={[
          styles.orbBottomLeft,
          { backgroundColor: accent.atmosphereOrbBottom, opacity: isFocus ? 0.3 : 0.65 },
          shouldAnimate ? orbStyle : undefined,
        ]}
      />

      {/* Layer 3: Dimensional Kamui portal geometry */}
      {showPortalRing ? (
        <View style={styles.portalAnchor}>
          <Animated.View style={[styles.portalRingWrap, shouldAnimate ? portalStyle : undefined]}>
            <Svg width={360} height={360} viewBox="0 0 360 360">
              <Defs>
                <RadialGradient id="kamuiGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={accent.primary} stopOpacity="0.16" />
                  <Stop offset="62%" stopColor={KAMUI_NIGHTFALL.colors.violet} stopOpacity="0.06" />
                  <Stop offset="100%" stopColor="#07070C" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle cx="180" cy="180" r="170" fill="url(#kamuiGlow)" />
              <Circle
                cx="180"
                cy="180"
                r="138"
                stroke={accent.primary}
                strokeOpacity="0.16"
                strokeWidth="1"
                strokeDasharray="10 14"
                fill="none"
              />
              <Circle
                cx="180"
                cy="180"
                r="98"
                stroke={KAMUI_NIGHTFALL.colors.violet}
                strokeOpacity="0.18"
                strokeWidth="1"
                fill="none"
              />
              <Path
                d="M180 42 A138 138 0 0 1 304 120"
                stroke={accent.glow}
                strokeOpacity="0.32"
                strokeWidth="1.6"
                fill="none"
              />
              <Path
                d="M180 318 A138 138 0 0 1 56 240"
                stroke={KAMUI_NIGHTFALL.colors.violetBright}
                strokeOpacity="0.28"
                strokeWidth="1.4"
                fill="none"
              />
            </Svg>
          </Animated.View>
        </View>
      ) : null}

      {/* Layer 4: Drifting embers */}
      {visibleEmbers.length > 0 ? (
        <View style={styles.emberLayer}>
          {visibleEmbers.map((spec) => (
            <FloatingEmber
              key={spec.id}
              spec={spec}
              primaryColor={accent.primary}
              violetColor={KAMUI_NIGHTFALL.colors.violetBright}
            />
          ))}
        </View>
      ) : null}

      {/* Layer 5: Content-protection scrim for guaranteed readability */}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: `rgba(7, 7, 12, ${isFocus ? Math.min(0.68, preset.scrimOpacity + 0.18) : preset.scrimOpacity})` },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  orbTopRight: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  orbBottomLeft: {
    position: 'absolute',
    bottom: -120,
    left: -100,
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  portalAnchor: {
    position: 'absolute',
    top: -70,
    right: -70,
    width: 360,
    height: 360,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.9,
  },
  portalRingWrap: {
    width: 360,
    height: 360,
  },
  emberLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -10,
    height: 280,
    overflow: 'hidden',
  },
  ember: {
    position: 'absolute',
    bottom: 0,
  },
});
