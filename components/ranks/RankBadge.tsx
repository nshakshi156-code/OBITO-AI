import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { THEME } from '@/constants/theme';

export interface RankBadgeProps {
  rankName: string;
  icon?: keyof typeof Ionicons.glyphMap;
  unlocked?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
}

/**
 * 3D-styled Shinobi Rank Emblem badge with tier-appropriate crimson/purple/gold glow.
 */
export function RankBadge({
  rankName,
  icon = 'shield-half-outline',
  unlocked = true,
  size = 'md',
  style,
}: RankBadgeProps) {
  const dim = size === 'lg' ? 56 : size === 'sm' ? 32 : 44;
  const iconSize = size === 'lg' ? 26 : size === 'sm' ? 16 : 20;

  return (
    <View
      style={[styles.wrap, style]}
      accessibilityLabel={`${rankName} rank badge${unlocked ? ', unlocked' : ', locked'}`}
    >
      <View
        style={[
          styles.emblem,
          { width: dim, height: dim, borderRadius: Math.round(dim * 0.3) },
          unlocked ? styles.emblemUnlocked : styles.emblemLocked,
        ]}
      >
        <Ionicons
          name={icon}
          size={iconSize}
          color={unlocked ? THEME.colors.gold : THEME.colors.textMuted}
        />
      </View>
      {size !== 'sm' ? (
        <Text numberOfLines={1} style={[styles.label, !unlocked && styles.labelLocked]}>
          {rankName}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 4,
  },
  emblem: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  emblemUnlocked: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.gold,
    ...THEME.shadows.crimsonGlow,
  },
  emblemLocked: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.border,
    opacity: 0.65,
  },
  label: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  labelLocked: {
    color: THEME.colors.textMuted,
  },
});
