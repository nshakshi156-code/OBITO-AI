import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlowingCard } from '@/components/cards';
import { PrimaryButton } from '@/components/common/PrimaryButton';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

export interface ModuleIdentityBannerProps {
  title: string;
  subtitle: string;
  badge: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent?: 'crimson' | 'purple';
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
}

/**
 * Reusable cinematic module identity header card following OBITO AI's
 * 2-font system, 8px spacing grid, and 48px accessible touch targets.
 */
export function ModuleIdentityBanner({
  title,
  subtitle,
  badge,
  icon,
  accent = 'crimson',
  primaryActionLabel,
  onPrimaryAction,
}: ModuleIdentityBannerProps) {
  const accentColor = accent === 'crimson' ? THEME.colors.crimsonGlow : THEME.colors.purpleGlow;

  return (
    <GlowingCard variant={accent} style={styles.card}>
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { borderColor: accentColor }]}>
          <Ionicons name={icon} size={24} color={accentColor} />
        </View>
        <View style={styles.textWrap}>
          <Text style={[styles.badge, { color: accentColor }]}>{badge}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </View>
      {primaryActionLabel && onPrimaryAction ? (
        <PrimaryButton
          title={primaryActionLabel}
          onPress={onPrimaryAction}
          style={styles.actionBtn}
        />
      ) : null}
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: 'rgba(18, 14, 28, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 4,
  },
  badge: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  title: {
    fontFamily: FONT_FAMILIES.displayBold,
    fontSize: 18,
    color: THEME.colors.textPrimary,
  },
  subtitle: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    color: THEME.colors.textSecondary,
    lineHeight: 19,
  },
  actionBtn: {
    minHeight: 48,
  },
});
