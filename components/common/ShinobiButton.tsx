import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

export type ShinobiButtonVariant = 'crimson' | 'purple' | 'ghost';

export interface ShinobiButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  variant?: ShinobiButtonVariant;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * 3D-styled interactive button with spring press depth, web hover highlight,
 * and 48px minimum accessible touch target.
 */
export function ShinobiButton({
  title,
  variant = 'crimson',
  loading = false,
  disabled = false,
  icon,
  style,
  accessibilityLabel,
  onPressIn,
  onPressOut,
  ...rest
}: ShinobiButtonProps) {
  const { shouldAnimate } = useMotionPreferences();
  const [hovered, setHovered] = useState(false);
  const scale = useSharedValue(1);
  const isDisabled = disabled || loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const gradientColors =
    variant === 'crimson'
      ? THEME.gradients.crimsonOrange
      : variant === 'purple'
        ? ([THEME.colors.purpleGlow, THEME.colors.crimson] as const)
        : (['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.02)'] as const);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPressIn={(e) => {
        if (!isDisabled && shouldAnimate) {
          scale.set(withSpring(0.96, THEME.animations.spring.press));
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (shouldAnimate) {
          scale.set(withSpring(1, THEME.animations.spring.press));
        }
        onPressOut?.(e);
      }}
      style={[
        styles.base,
        variant === 'crimson' && THEME.shadows.crimsonGlow,
        variant === 'purple' && THEME.shadows.purpleGlow,
        hovered && !isDisabled && styles.hovered,
        isDisabled && styles.disabled,
        animatedStyle,
        style,
      ]}
      {...rest}
    >
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        {loading ? (
          <ActivityIndicator color={THEME.colors.textPrimary} size="small" />
        ) : (
          <View style={styles.content}>
            {icon}
            <Text style={styles.label}>{title}</Text>
          </View>
        )}
      </LinearGradient>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: THEME.radius.full,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  hovered: {
    borderColor: THEME.colors.crimsonGlow,
  },
  disabled: {
    opacity: 0.55,
  },
  gradient: {
    minHeight: 48,
    paddingHorizontal: THEME.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.sm,
    letterSpacing: 0.6,
  },
});
