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
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { KAMUI_NIGHTFALL, THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

export interface PrimaryButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  loading?: boolean;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Pill-shaped KAMUI NIGHTFALL primary action button with active accent preset,
 * specular highlight line, and reduced-motion-safe spring press feedback.
 */
export function PrimaryButton({
  title,
  loading = false,
  disabled = false,
  icon,
  rightIcon,
  style,
  className,
  accessibilityLabel,
  onPressIn,
  onPressOut,
  ...rest
}: PrimaryButtonProps) {
  const isDisabled = disabled || loading;
  const accent = useActiveAccentPreset();
  const { shouldAnimate } = useMotionPreferences();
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
        if (!isDisabled && shouldAnimate) {
          scale.set(withSpring(0.97, KAMUI_NIGHTFALL.motion.spring.press));
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (shouldAnimate) {
          scale.set(withSpring(1, KAMUI_NIGHTFALL.motion.spring.press));
        }
        onPressOut?.(e);
      }}
      style={[
        styles.wrapper,
        KAMUI_NIGHTFALL.elevation.crimsonAura,
        { borderColor: accent.border },
        isDisabled && styles.disabled,
        animatedStyle,
        style,
      ]}
      {...rest}
    >
      <LinearGradient
        colors={accent.buttonGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <View pointerEvents="none" style={styles.specularTop} />
        {loading ? (
          <ActivityIndicator color={KAMUI_NIGHTFALL.colors.textPrimary} size="small" />
        ) : (
          <View style={styles.content}>
            {icon}
            <Text style={styles.label}>{title}</Text>
            {rightIcon}
          </View>
        )}
      </LinearGradient>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: KAMUI_NIGHTFALL.radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 50,
  },
  gradient: {
    flex: 1,
    minHeight: 50,
    paddingVertical: 13,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specularTop: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    backgroundColor: 'rgba(248, 248, 252, 0.35)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: THEME.spacing.sm,
  },
  disabled: {
    opacity: 0.52,
  },
  label: {
    color: KAMUI_NIGHTFALL.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.md,
    letterSpacing: 1.1,
  },
});
