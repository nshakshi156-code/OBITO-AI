import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';

export interface ModuleCardProps {
  title: string;
  description: string;
  tag: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentColor: string;
  gradientColors: readonly [string, string];
  delay?: number;
  onPress: () => void;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Individually styled interactive module card with unique gradient tint,
 * entrance animation, and spring press feedback.
 */
export function ModuleCard({
  title,
  description,
  tag,
  icon,
  accentColor,
  gradientColors,
  delay = 0,
  onPress,
}: ModuleCardProps) {
  const scale = useSharedValue(1);

  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View entering={FadeInDown.duration(340).delay(delay)}>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${description}`}
        onPress={onPress}
        onPressIn={() => {
          scale.set(withSpring(0.97, THEME.animations.spring.press));
        }}
        onPressOut={() => {
          scale.set(withSpring(1, THEME.animations.spring.press));
        }}
        style={[
          styles.card,
          { borderColor: accentColor },
          THEME.shadows.card,
          pressStyle,
        ]}
      >
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        <View style={styles.topRow}>
          <View style={[styles.iconBox, { borderColor: accentColor }]}>
            <Ionicons name={icon} size={22} color={accentColor} />
          </View>
          <View style={[styles.tagPill, { borderColor: accentColor }]}>
            <Text style={[styles.tagText, { color: accentColor }]}>{tag}</Text>
          </View>
        </View>

        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text numberOfLines={2} style={styles.description}>
          {description}
        </Text>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    padding: THEME.spacing.md,
    gap: 8,
    overflow: 'hidden',
    backgroundColor: THEME.colors.charcoal,
    minHeight: 136,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1.2,
    backgroundColor: 'rgba(8, 7, 13, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    backgroundColor: 'rgba(8, 7, 13, 0.65)',
  },
  tagText: {
    fontFamily: THEME.fonts.nav,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 14,
    letterSpacing: 0.6,
  },
  description: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
    lineHeight: 17,
  },
});
