import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';

export type ProgressAccent = 'crimson' | 'purple' | 'dimensional';

export interface ProgressBarProps {
  progress: number; // 0 to 100
  label?: string;
  showPercentage?: boolean;
  accent?: ProgressAccent;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smooth Reanimated linear progress bar with gradient fill and accessible value reporting.
 */
export function ProgressBar({
  progress,
  label,
  showPercentage = true,
  accent = 'dimensional',
  height = 10,
  style,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, progress));
  const animatedWidth = useSharedValue(clamped);

  useEffect(() => {
    animatedWidth.value = withTiming(clamped, {
      duration: THEME.animations.duration.slow,
      easing: Easing.out(Easing.cubic),
    });
  }, [animatedWidth, clamped]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${animatedWidth.value}%`,
  }));

  const gradientColors =
    accent === 'crimson'
      ? THEME.gradients.crimson
      : accent === 'purple'
        ? THEME.gradients.purple
        : THEME.gradients.dimensional;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Progress'}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      style={[styles.container, style]}
    >
      {label || showPercentage ? (
        <View style={styles.headerRow}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {showPercentage ? (
            <Text style={styles.percentage}>{Math.round(clamped)}%</Text>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.track, { height, borderRadius: height / 2 }]}>
        <Animated.View style={[styles.fillContainer, { borderRadius: height / 2 }, fillStyle]}>
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: THEME.spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    color: THEME.colors.silver,
    fontSize: THEME.fontSizes.sm,
    fontWeight: THEME.fontWeights.medium,
  },
  percentage: {
    color: THEME.colors.textPrimary,
    fontSize: THEME.fontSizes.sm,
    fontWeight: THEME.fontWeights.bold,
  },
  track: {
    width: '100%',
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: 'hidden',
  },
  fillContainer: {
    height: '100%',
    overflow: 'hidden',
  },
});
