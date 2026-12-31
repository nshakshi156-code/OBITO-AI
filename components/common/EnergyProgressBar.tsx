import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

export interface EnergyProgressBarProps {
  progress: number; // 0..1
  label?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Animated crimson-to-purple energy progress bar with reduced-motion static fallback.
 */
export function EnergyProgressBar({
  progress,
  label,
  height = 10,
  style,
}: EnergyProgressBarProps) {
  const { shouldAnimate } = useMotionPreferences();
  const clamped = Math.max(0, Math.min(1, progress));
  const animatedProgress = useSharedValue(clamped);

  useEffect(() => {
    animatedProgress.value = shouldAnimate
      ? withTiming(clamped, { duration: THEME.animations.duration.normal })
      : clamped;
  }, [animatedProgress, clamped, shouldAnimate]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(animatedProgress.value * 100)}%`,
  }));

  return (
    <View
      style={[styles.container, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      accessibilityLabel={label ?? `Progress ${Math.round(clamped * 100)} percent`}
    >
      {label ? (
        <View style={styles.labelRow}>
          <Text style={styles.labelText}>{label}</Text>
          <Text style={styles.percentText}>{Math.round(clamped * 100)}%</Text>
        </View>
      ) : null}
      <View style={[styles.track, { height, borderRadius: height / 2 }]}>
        <Animated.View style={[styles.fillWrap, { height, borderRadius: height / 2 }, fillStyle]}>
          <LinearGradient
            colors={[THEME.colors.crimsonGlow, THEME.colors.purpleGlow]}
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
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  labelText: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: THEME.fontSizes.xs,
  },
  percentText: {
    color: THEME.colors.gold,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
  },
  track: {
    width: '100%',
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    overflow: 'hidden',
  },
  fillWrap: {
    overflow: 'hidden',
  },
});
