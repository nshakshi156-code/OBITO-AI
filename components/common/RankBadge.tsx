import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { THEME } from '@/constants/theme';

export interface RankBadgeProps {
  rank: string;
  level?: number;
  variant?: 'crimson' | 'orange' | 'purple' | 'gold';
  style?: StyleProp<ViewStyle>;
}

/**
 * Shinobi rank badge pill with gradient border and icon.
 */
export function RankBadge({
  rank,
  level,
  variant = 'orange',
  style,
}: RankBadgeProps) {
  const colors =
    variant === 'crimson'
      ? THEME.gradients.crimson
      : variant === 'purple'
        ? THEME.gradients.purple
        : variant === 'gold'
          ? THEME.gradients.gold
          : THEME.gradients.orange;

  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.borderWrap, style]}
    >
      <View style={styles.inner}>
        <Ionicons name="shield-half" size={14} color={THEME.colors.orangeGlow} />
        <Text style={styles.rankText}>{rank}</Text>
        {typeof level === 'number' ? <Text style={styles.levelText}>• Lv.{level}</Text> : null}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  borderWrap: {
    borderRadius: THEME.radius.full,
    padding: 1.2,
    alignSelf: 'flex-start',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.colors.charcoal,
    borderRadius: THEME.radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rankText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  levelText: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
});
