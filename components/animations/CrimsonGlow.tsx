import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

export interface CrimsonGlowProps {
  children: React.ReactNode;
  color?: string;
  intensity?: 'subtle' | 'medium' | 'strong';
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

const INTENSITY_OPACITY = {
  subtle: { min: 0.14, max: 0.3 },
  medium: { min: 0.25, max: 0.55 },
  strong: { min: 0.4, max: 0.8 },
} as const;

/**
 * Reusable pulsing crimson/purple energy aura wrapper.
 */
export function CrimsonGlow({
  children,
  color = THEME.colors.crimsonGlow,
  intensity = 'medium',
  paused = false,
  style,
}: CrimsonGlowProps) {
  const { shouldAnimate } = useMotionPreferences(paused);
  const range = INTENSITY_OPACITY[intensity];
  const glowOpacity = useSharedValue<number>(range.min);

  useEffect(() => {
    if (!shouldAnimate) {
      cancelAnimation(glowOpacity);
      glowOpacity.value = range.min;
      return;
    }
    glowOpacity.value = withRepeat(
      withTiming(range.max, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    return () => cancelAnimation(glowOpacity);
  }, [glowOpacity, range.max, range.min, shouldAnimate]);

  const auraStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={[styles.wrapper, style]}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.aura,
          { backgroundColor: color },
          auraStyle,
        ]}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  aura: {
    borderRadius: THEME.radius.lg,
  },
});
