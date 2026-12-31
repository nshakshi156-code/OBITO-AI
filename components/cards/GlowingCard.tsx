import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';

export type GlowVariant = 'crimson' | 'purple' | 'dimensional';

export interface GlowingCardProps extends Omit<ViewProps, 'style'> {
  children: React.ReactNode;
  variant?: GlowVariant;
  pulse?: boolean;
  animated?: boolean;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

/**
 * Elevated card with a glowing crimson, purple, or dimensional gradient border.
 */
export function GlowingCard({
  children,
  variant = 'crimson',
  pulse = true,
  animated = true,
  delay = 0,
  style,
  className,
  ...rest
}: GlowingCardProps) {
  const reducedMotion = useReducedMotion();
  const glowOpacity = useSharedValue(0.65);

  useEffect(() => {
    if (!pulse || reducedMotion) {
      cancelAnimation(glowOpacity);
      glowOpacity.value = 0.78;
      return;
    }
    glowOpacity.value = withRepeat(
      withTiming(1, { duration: THEME.animations.duration.ambient, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    return () => cancelAnimation(glowOpacity);
  }, [glowOpacity, pulse, reducedMotion]);

  const borderStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  const gradientColors =
    variant === 'crimson'
      ? THEME.gradients.crimson
      : variant === 'purple'
        ? THEME.gradients.purple
        : THEME.gradients.dimensional;

  const glowShadow = variant === 'purple' ? THEME.shadows.purpleGlow : THEME.shadows.crimsonGlow;
  const Container = animated ? Animated.View : View;
  const enteringProp = animated ? FadeInDown.duration(THEME.animations.duration.normal).delay(delay) : undefined;

  return (
    <Container
      entering={enteringProp}
      className={className}
      style={[styles.wrapper, glowShadow, style]}
      {...rest}
    >
      <Animated.View style={[StyleSheet.absoluteFill, borderStyle]} pointerEvents="none">
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <View style={styles.surface}>{children}</View>
    </Container>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: THEME.radius.lg,
    padding: 1.5,
    overflow: 'hidden',
  },
  surface: {
    backgroundColor: THEME.colors.charcoal,
    borderRadius: THEME.radius.lg - 1,
    padding: THEME.spacing.md,
  },
});
