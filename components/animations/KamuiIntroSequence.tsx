import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { KamuiCinematicBackground } from '@/components/animations/KamuiCinematicBackground';
import { FONT_FAMILIES, KAMUI_NIGHTFALL } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

export interface KamuiIntroSequenceProps {
  /** Called once the 4-stage intro finishes or is skipped. */
  onComplete: () => void;
  /** Optional short intro mode for returning users. */
  short?: boolean;
  /** Show the Skip button (default true). */
  allowSkip?: boolean;
}

/**
 * Reusable 4-stage cinematic OBITO AI intro sequence:
 * Stage 1 (0–400ms): Awakening — crimson point light glows inside void black.
 * Stage 2 (400–1000ms): Dimension Formation — spiral emblem & rings expand.
 * Stage 3 (1000–1600ms): Academy Logo — wordmark & subtitle reveal.
 * Stage 4 (1600–2200ms): Transition — smooth fade out into the destination screen.
 */
export function KamuiIntroSequence({
  onComplete,
  short = false,
  allowSkip = true,
}: KamuiIntroSequenceProps) {
  const { width } = useWindowDimensions();
  const accent = useActiveAccentPreset();
  const { reducedMotion } = useMotionPreferences();

  const containerOpacity = useSharedValue(1);
  const sparkScale = useSharedValue(reducedMotion ? 1 : 0.2);
  const sparkOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const ringOpacity = useSharedValue(reducedMotion ? 0.9 : 0);
  const ringScale = useSharedValue(reducedMotion ? 1 : 0.65);
  const ringSpin = useSharedValue(0);
  const titleOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const titleY = useSharedValue(reducedMotion ? 0 : 12);

  const emblemSize = width >= 768 ? 220 : 176;

  useEffect(() => {
    const finishMs = reducedMotion ? 260 : short ? 900 : 2100;
    const fadeMs = reducedMotion ? 120 : 380;

    if (!reducedMotion) {
      // Stage 1: Awakening (0–400ms)
      sparkOpacity.value = withTiming(1, { duration: 360, easing: Easing.out(Easing.quad) });
      sparkScale.value = withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) });

      // Stage 2: Dimension Formation (400–1000ms)
      ringOpacity.value = withDelay(360, withTiming(0.92, { duration: 480 }));
      ringScale.value = withDelay(
        360,
        withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) })
      );
      ringSpin.value = withRepeat(
        withTiming(360, { duration: 16000, easing: Easing.linear }),
        -1,
        false
      );

      // Stage 3: Academy Logo (1000–1600ms)
      const logoDelay = short ? 220 : 880;
      titleOpacity.value = withDelay(logoDelay, withTiming(1, { duration: 500 }));
      titleY.value = withDelay(
        logoDelay,
        withTiming(0, { duration: 500, easing: Easing.out(Easing.cubic) })
      );
    }

    // Stage 4: Transition
    const timer = setTimeout(() => {
      containerOpacity.value = withTiming(0, { duration: fadeMs, easing: Easing.out(Easing.quad) });
      setTimeout(onComplete, fadeMs + 20);
    }, finishMs);

    return () => clearTimeout(timer);
  }, [
    containerOpacity,
    onComplete,
    reducedMotion,
    ringOpacity,
    ringScale,
    ringSpin,
    short,
    sparkOpacity,
    sparkScale,
    titleOpacity,
    titleY,
  ]);

  const containerStyle = useAnimatedStyle(() => ({ opacity: containerOpacity.value }));
  const sparkStyle = useAnimatedStyle(() => ({
    opacity: sparkOpacity.value,
    transform: [{ scale: sparkScale.value }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }, { rotate: `${ringSpin.value}deg` }],
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleY.value }],
  }));

  return (
    <Animated.View style={[styles.root, containerStyle]}>
      <KamuiCinematicBackground atmosphere="login" />

      <View style={styles.center}>
        <View style={[styles.emblemWrap, { width: emblemSize, height: emblemSize }]}>
          {/* Stage 2: Expanding Kamui Spiral Rings */}
          <Animated.View style={[StyleSheet.absoluteFill, ringStyle]}>
            <Svg width={emblemSize} height={emblemSize} viewBox="0 0 220 220">
              <Defs>
                <RadialGradient id="introAura" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={accent.primary} stopOpacity="0.45" />
                  <Stop offset="55%" stopColor={KAMUI_NIGHTFALL.colors.violet} stopOpacity="0.22" />
                  <Stop offset="100%" stopColor="#07070C" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle cx="110" cy="110" r="106" fill="url(#introAura)" />
              <Circle
                cx="110"
                cy="110"
                r="88"
                stroke={accent.primary}
                strokeOpacity="0.62"
                strokeWidth="1.8"
                strokeDasharray="16 12"
                fill="none"
              />
              <Circle
                cx="110"
                cy="110"
                r="64"
                stroke={KAMUI_NIGHTFALL.colors.violetBright}
                strokeOpacity="0.56"
                strokeWidth="1.4"
                fill="none"
              />
              <Path
                d="M110 26 C154 62, 154 158, 110 194 C66 158, 66 62, 110 26 Z"
                stroke={accent.glow}
                strokeOpacity="0.48"
                strokeWidth="1.4"
                fill="none"
              />
            </Svg>
          </Animated.View>

          {/* Stage 1: Awakening Crimson Core */}
          <Animated.View
            style={[
              styles.coreOrb,
              {
                borderColor: accent.primary,
                backgroundColor: accent.muted,
                shadowColor: accent.primary,
              },
              sparkStyle,
            ]}
          >
            <View style={[styles.coreInner, { backgroundColor: accent.primary }]} />
          </Animated.View>
        </View>

        {/* Stage 3: Academy Wordmark */}
        <Animated.View style={[styles.wordmarkWrap, titleStyle]}>
          <Text style={styles.brand}>
            OBITO <Text style={{ color: accent.primary }}>AI</Text>
          </Text>
          <Text style={styles.subtitle}>THE SHINOBI ACADEMY</Text>
          <Text style={styles.tagline}>LEARN  •  TRAIN  •  EVOLVE</Text>
        </Animated.View>
      </View>

      {allowSkip ? (
        <Pressable
          onPress={onComplete}
          accessibilityRole="button"
          accessibilityLabel="Skip introduction"
          style={styles.skipBtn}
        >
          <Text style={styles.skipText}>SKIP INTRO →</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: KAMUI_NIGHTFALL.colors.voidBlack,
    zIndex: 999,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 20,
  },
  emblemWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  coreOrb: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.75,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
  coreInner: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  wordmarkWrap: {
    alignItems: 'center',
    gap: 6,
  },
  brand: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 32,
    letterSpacing: 3,
    color: KAMUI_NIGHTFALL.colors.textPrimary,
  },
  subtitle: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 13,
    letterSpacing: 3.2,
    color: KAMUI_NIGHTFALL.colors.lavender,
  },
  tagline: {
    fontFamily: FONT_FAMILIES.bodyMedium,
    fontSize: 11,
    letterSpacing: 2.2,
    color: KAMUI_NIGHTFALL.colors.textMuted,
    marginTop: 4,
  },
  skipBtn: {
    position: 'absolute',
    right: 20,
    bottom: 32,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStrokeStrong,
    backgroundColor: KAMUI_NIGHTFALL.colors.glassFill,
  },
  skipText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    letterSpacing: 1.4,
    color: KAMUI_NIGHTFALL.colors.textSecondary,
  },
});
