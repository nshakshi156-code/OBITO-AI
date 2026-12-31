import React, { useEffect, useState } from 'react';
import {
  AppState,
  type AppStateStatus,
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';

const LIVE_GIF = require('@/assets/images/obito-ai-live.gif');
const STATIC_FALLBACK = require('@/assets/icon.png');

/** Exact aspect ratio of assets/images/obito-ai-live.gif (400x398). */
const GIF_ASPECT_RATIO = 400 / 398;

export interface ObitoAnimatedLogoProps {
  /** Base width of the official animated GIF emblem in dp. */
  size?: number;
  /** Show typography block below the emblem. */
  showWordmark?: boolean;
  /** Optional subtitle below OBITO AI. */
  subtitle?: string;
  /** Optional tagline below subtitle. */
  tagline?: string;
  /** Pause decorative glow/GIF playback when off-screen or inactive. */
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reusable official OBITO AI animated logo component.
 * Renders the exact `obito-ai-live.gif` preserving its 400:398 aspect ratio without cropping,
 * adds subtle ambient crimson/purple aura around the frame, pauses when backgrounded/hidden,
 * and falls back to the static frame when reduced motion is enabled.
 */
export function ObitoAnimatedLogo({
  size = 140,
  showWordmark = false,
  subtitle,
  tagline,
  paused = false,
  style,
}: ObitoAnimatedLogoProps) {
  const reducedMotion = useReducedMotion();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setAppActive(nextState === 'active');
    });
    return () => sub.remove();
  }, []);

  const shouldAnimate = !reducedMotion && !paused && appActive;
  const auraPulse = useSharedValue(0.35);

  useEffect(() => {
    if (!shouldAnimate) {
      cancelAnimation(auraPulse);
      auraPulse.value = 0.35;
      return;
    }
    auraPulse.value = withRepeat(
      withTiming(0.8, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => cancelAnimation(auraPulse);
  }, [auraPulse, shouldAnimate]);

  const auraStyle = useAnimatedStyle(() => ({
    opacity: auraPulse.value,
  }));

  const height = Math.round(size / GIF_ASPECT_RATIO);
  const borderRadius = Math.round(size * 0.22);

  return (
    <View style={[styles.root, style]} accessibilityLabel="OBITO AI Official Animated Logo">
      <View
        style={[
          styles.auraContainer,
          {
            width: size + 16,
            height: height + 16,
            borderRadius: borderRadius + 6,
          },
        ]}
      >
        {/* Subtle ambient red & purple atmospheric glow around the GIF */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ambientGlow,
            { borderRadius: borderRadius + 6 },
            auraStyle,
          ]}
        />

        {/* Exact Official OBITO AI GIF (uncropped, original aspect ratio) */}
        <View style={[styles.mediaFrame, { width: size, height, borderRadius }]}>
          <Image
            source={shouldAnimate ? LIVE_GIF : STATIC_FALLBACK}
            style={{ width: size, height }}
            resizeMode="contain"
          />
        </View>
      </View>

      {showWordmark ? (
        <View style={styles.wordmarkWrap}>
          <View style={styles.wordmarkRow}>
            <Text style={styles.wordmarkMain}>OBITO </Text>
            <Text style={styles.wordmarkAccent}>AI</Text>
          </View>
          {subtitle ? <Text style={styles.wordmarkSub}>{subtitle}</Text> : null}
          {tagline ? <Text style={styles.wordmarkTagline}>{tagline}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
  },
  auraContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.55)',
    backgroundColor: 'rgba(181, 9, 50, 0.14)',
  },
  mediaFrame: {
    overflow: 'hidden',
    backgroundColor: '#08070D',
  },
  wordmarkWrap: {
    alignItems: 'center',
    marginTop: 18,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmarkMain: {
    fontFamily: THEME.typography.display.fontFamily,
    fontSize: 28,
    color: THEME.colors.textPrimary,
    letterSpacing: 4,
  },
  wordmarkAccent: {
    fontFamily: THEME.typography.display.fontFamily,
    fontSize: 28,
    color: THEME.colors.crimsonGlow,
    letterSpacing: 4,
  },
  wordmarkSub: {
    marginTop: 6,
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 13,
    color: THEME.colors.purpleGlow,
    letterSpacing: 3.4,
    textTransform: 'uppercase',
  },
  wordmarkTagline: {
    marginTop: 8,
    fontFamily: 'Rajdhani_600SemiBold',
    fontSize: 12,
    color: THEME.colors.textSecondary,
    letterSpacing: 2.6,
  },
});
