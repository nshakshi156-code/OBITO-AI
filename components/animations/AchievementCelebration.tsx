import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { THEME } from '@/constants/theme';

export interface AchievementCelebrationProps {
  title: string;
  subtitle?: string;
  xpAwarded?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Animated achievement celebration banner with reduced-motion fallback.
 */
export function AchievementCelebration({
  title,
  subtitle,
  xpAwarded,
  style,
}: AchievementCelebrationProps) {
  const reducedMotion = useReducedMotion();
  const Container = reducedMotion ? View : Animated.View;

  return (
    <Container
      {...(reducedMotion ? {} : { entering: FadeInUp.duration(320) })}
      style={[styles.wrap, style]}
      accessibilityRole="alert"
    >
      <LinearGradient
        colors={['rgba(255, 23, 79, 0.25)', 'rgba(129, 43, 219, 0.28)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.iconWrap}>
        <Ionicons name="trophy" size={22} color={THEME.colors.goldGlow} />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {typeof xpAwarded === 'number' && xpAwarded > 0 ? (
        <View style={styles.xpBadge}>
          <Text style={styles.xpText}>+{xpAwarded} XP</Text>
        </View>
      ) : null}
    </Container>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.magentaBorder,
    overflow: 'hidden',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  subtitle: {
    fontFamily: 'Exo2_400Regular',
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  xpBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 23, 79, 0.25)',
    borderWidth: 1,
    borderColor: THEME.colors.crimsonGlow,
  },
  xpText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 12,
    color: '#FFFFFF',
  },
});
