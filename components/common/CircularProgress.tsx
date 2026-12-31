import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { THEME } from '@/constants/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface CircularProgressProps {
  progress: number; // 0 to 100
  size?: number;
  strokeWidth?: number;
  accent?: 'crimson' | 'purple';
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Animated SVG circular progress indicator with centered percentage and optional label.
 */
export function CircularProgress({
  progress,
  size = 104,
  strokeWidth = 8,
  accent = 'crimson',
  label,
  style,
}: CircularProgressProps) {
  const clamped = Math.max(0, Math.min(100, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const animatedProgress = useSharedValue(clamped);

  useEffect(() => {
    animatedProgress.value = withTiming(clamped, {
      duration: THEME.animations.duration.slow,
      easing: Easing.out(Easing.cubic),
    });
  }, [animatedProgress, clamped]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.value / 100),
  }));

  const strokeColor = accent === 'crimson' ? THEME.colors.crimsonGlow : THEME.colors.purpleGlow;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Circular progress'}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      style={[styles.container, { width: size, height: size }, style]}
    >
      <Svg width={size} height={size} style={styles.svg}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={THEME.colors.surfaceElevated}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeLinecap="round"
          fill="none"
          animatedProps={animatedProps}
        />
      </Svg>

      <View style={styles.centerContent}>
        <Text style={styles.valueText}>{Math.round(clamped)}%</Text>
        {label ? (
          <Text numberOfLines={1} style={styles.labelText}>
            {label}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: {
    transform: [{ rotate: '-90deg' }],
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  valueText: {
    color: THEME.colors.textPrimary,
    fontSize: THEME.fontSizes.lg,
    fontWeight: THEME.fontWeights.bold,
  },
  labelText: {
    color: THEME.colors.silverMuted,
    fontSize: THEME.fontSizes.xs,
    fontWeight: THEME.fontWeights.medium,
    marginTop: 2,
  },
});
