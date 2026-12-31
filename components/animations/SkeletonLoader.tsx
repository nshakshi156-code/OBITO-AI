import React, { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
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

export interface SkeletonLoaderProps {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Glassmorphic shimmer skeleton placeholder respecting reduced-motion accessibility.
 */
export function SkeletonLoader({
  width = '100%',
  height = 20,
  borderRadius = 10,
  style,
}: SkeletonLoaderProps) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0.38);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      opacity.value = 0.45;
      return;
    }
    opacity.value = withRepeat(
      withTiming(0.75, { duration: 1000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => cancelAnimation(opacity);
  }, [opacity, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading content"
      style={[
        styles.skeleton,
        { width, height, borderRadius },
        animStyle,
        style,
      ]}
    />
  );
}

export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <SkeletonLoader width="42%" height={14} />
      <SkeletonLoader width="88%" height={20} />
      <SkeletonLoader width="70%" height={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: 'rgba(164, 92, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(245, 241, 250, 0.08)',
  },
  card: {
    padding: THEME.spacing.md,
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.glassSurface,
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    gap: 10,
  },
});
