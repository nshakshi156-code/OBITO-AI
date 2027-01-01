import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { FONT_FAMILIES } from '@/constants/theme';

export interface ActivationSequenceProps {
  reducedMotion: boolean;
  onComplete: () => void;
}

/**
 * Short 2.2s cinematic companion activation overlay with instant Skip.
 */
export function ActivationSequence({ reducedMotion, onComplete }: ActivationSequenceProps) {
  const opacity = useSharedValue(1);
  const ringScale = useSharedValue(reducedMotion ? 1 : 0.35);

  useEffect(() => {
    const hold = reducedMotion ? 220 : 1900;
    const fade = reducedMotion ? 120 : 320;
    if (!reducedMotion) {
      ringScale.value = withDelay(
        180,
        withTiming(1.1, { duration: 1100, easing: Easing.out(Easing.cubic) })
      );
    }
    const timer = setTimeout(() => {
      opacity.value = withTiming(0, { duration: fade });
      setTimeout(onComplete, fade + 20);
    }, hold);
    return () => clearTimeout(timer);
  }, [onComplete, opacity, reducedMotion, ringScale]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: ringScale.value }] }));

  return (
    <Animated.View style={[styles.root, fadeStyle]}>
      <Animated.View style={[styles.ring, ringStyle]}>
        <View style={styles.core} />
      </Animated.View>
      <Text style={styles.label}>
        OBITO <Text style={{ color: '#EC153B' }}>LIVE</Text>
      </Text>
      <Text style={styles.sub}>INITIALIZING HOLOGRAPHIC LINK</Text>
      <Pressable onPress={onComplete} style={styles.skipBtn} accessibilityRole="button">
        <Text style={styles.skipText}>SKIP →</Text>
      </Pressable>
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
    zIndex: 60,
    backgroundColor: '#05050A',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  ring: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: '#EC153B',
    backgroundColor: 'rgba(236,21,59,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  core: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FF304F',
  },
  label: { fontFamily: FONT_FAMILIES.display, fontSize: 28, color: '#F5F5FA', letterSpacing: 3 },
  sub: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: '#ADB5C5', letterSpacing: 2 },
  skipBtn: {
    position: 'absolute',
    right: 20,
    bottom: 34,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(248,250,252,0.24)',
    backgroundColor: 'rgba(16,18,27,0.8)',
  },
  skipText: { fontFamily: FONT_FAMILIES.nav, fontSize: 11.5, color: '#C2C2D2', letterSpacing: 1.2 },
});
