import React from 'react';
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
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';

export interface SecondaryButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Secondary dimensional purple outlined button with Reanimated spring press feedback.
 */
export function SecondaryButton({
  title,
  loading = false,
  disabled = false,
  icon,
  style,
  className,
  accessibilityLabel,
  onPressIn,
  onPressOut,
  ...rest
}: SecondaryButtonProps) {
  const isDisabled = disabled || loading;
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      className={className}
      onPressIn={(e) => {
        if (!isDisabled) {
          scale.set(withSpring(0.97, THEME.animations.spring.press));
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, THEME.animations.spring.press));
        onPressOut?.(e);
      }}
      style={[
        styles.button,
        isDisabled && styles.disabled,
        animatedStyle,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={THEME.colors.purpleGlow} size="small" />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text style={styles.label}>{title}</Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: THEME.colors.purpleMuted,
    borderRadius: THEME.radius.md,
    paddingVertical: 14,
    paddingHorizontal: 22,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: THEME.spacing.sm,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.md,
    letterSpacing: 0.8,
  },
});
