import React from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';

export type IconButtonVariant = 'default' | 'crimson' | 'purple' | 'glass';

export interface IconButtonProps extends Omit<PressableProps, 'style'> {
  icon: keyof typeof Ionicons.glyphMap;
  size?: number;
  variant?: IconButtonVariant;
  rounded?: boolean;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Accessible icon button with Reanimated spring press animation and theme variants.
 */
export function IconButton({
  icon,
  size = 20,
  variant = 'default',
  rounded = false,
  disabled = false,
  accessibilityLabel,
  style,
  onPressIn,
  onPressOut,
  ...rest
}: IconButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const iconColor =
    variant === 'crimson'
      ? THEME.colors.crimsonGlow
      : variant === 'purple'
        ? THEME.colors.purpleGlow
        : THEME.colors.textPrimary;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPressIn={(e) => {
        if (!disabled) {
          scale.set(withSpring(0.92, THEME.animations.spring.press));
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, THEME.animations.spring.press));
        onPressOut?.(e);
      }}
      style={[
        styles.base,
        rounded && styles.rounded,
        variant === 'crimson' && styles.crimson,
        variant === 'purple' && styles.purple,
        variant === 'glass' && styles.glass,
        disabled && styles.disabled,
        animatedStyle,
        style,
      ]}
      {...rest}
    >
      <Ionicons name={icon} size={size} color={iconColor} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: 44,
    height: 44,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rounded: {
    borderRadius: THEME.radius.full,
  },
  crimson: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonBorder,
  },
  purple: {
    backgroundColor: THEME.colors.purpleMuted,
    borderColor: THEME.colors.purpleBorder,
  },
  glass: {
    backgroundColor: THEME.colors.glassSurface,
    borderColor: THEME.colors.holographicBorder,
  },
  disabled: {
    opacity: 0.45,
  },
});
