import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

export interface GlassCardProps extends Omit<ViewProps, 'style'> {
  children: React.ReactNode;
  animated?: boolean;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

/**
 * Premium dark glassmorphism card with holographic border and subtle inner highlight.
 * Respects reduced-motion accessibility preferences.
 */
export function GlassCard({
  children,
  animated = true,
  delay = 0,
  style,
  className,
  ...rest
}: GlassCardProps) {
  const { shouldAnimate } = useMotionPreferences();
  const useEnterAnim = animated && shouldAnimate;
  const Container = useEnterAnim ? Animated.View : View;
  const enteringProp = useEnterAnim
    ? FadeInDown.duration(THEME.animations.duration.normal).delay(delay)
    : undefined;

  return (
    <Container
      entering={enteringProp}
      className={className}
      style={[styles.outer, THEME.shadows.card, style]}
      {...rest}
    >
      <LinearGradient
        colors={['rgba(248, 248, 252, 0.09)', 'rgba(16, 16, 29, 0.02)', 'rgba(7, 7, 12, 0.12)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.inner}>{children}</View>
    </Container>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: 'rgba(16, 16, 29, 0.80)',
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(248, 248, 252, 0.14)',
    overflow: 'hidden',
  },
  inner: {
    padding: THEME.spacing.md,
  },
});
