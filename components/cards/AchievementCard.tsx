import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { THEME } from '@/constants/theme';

export interface AchievementCardProps {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentColor?: string;
}

/**
 * Compact achievement badge card for recent unlocks.
 */
export function AchievementCard({
  title,
  subtitle,
  icon,
  accentColor = THEME.colors.goldGlow,
}: AchievementCardProps) {
  return (
    <View style={[styles.card, { borderColor: accentColor }]}>
      <View style={[styles.iconWrap, { borderColor: accentColor }]}>
        <Ionicons name={icon} size={20} color={accentColor} />
      </View>
      <Text numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      <Text numberOfLines={1} style={styles.subtitle}>
        {subtitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: THEME.colors.glassSurface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    padding: THEME.spacing.sm,
    alignItems: 'center',
    gap: 4,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    backgroundColor: THEME.colors.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
    textAlign: 'center',
  },
  subtitle: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 10,
    textAlign: 'center',
  },
});
