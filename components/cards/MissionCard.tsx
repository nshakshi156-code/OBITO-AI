import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards/GlassCard';
import { ProgressBar } from '@/components/common/ProgressBar';
import { THEME } from '@/constants/theme';

export interface MissionCardProps {
  title: string;
  subtitle: string;
  progress: number;
  current: number;
  target: number;
  xpReward: number;
  onPress?: () => void;
}

/**
 * Interactive mission card with objective progress and XP reward tag.
 */
export function MissionCard({
  title,
  subtitle,
  progress,
  current,
  target,
  xpReward,
  onPress,
}: MissionCardProps) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.pressed]}>
      <GlassCard style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.iconBox}>
            <Ionicons name="flame" size={18} color={THEME.colors.orangeGlow} />
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          <View style={styles.xpPill}>
            <Text style={styles.xpText}>+{xpReward} XP</Text>
          </View>
        </View>

        <View style={styles.progressRow}>
          <View style={styles.barWrap}>
            <ProgressBar progress={progress} showPercentage={false} accent="crimson" height={7} />
          </View>
          <Text style={styles.countText}>
            {current}/{target}
          </Text>
        </View>
      </GlassCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  card: {
    gap: THEME.spacing.sm,
    borderColor: THEME.colors.orangeBorder,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: THEME.colors.orangeMuted,
    borderWidth: 1,
    borderColor: THEME.colors.orangeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.md,
  },
  subtitle: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  xpPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.goldMuted,
    borderWidth: 1,
    borderColor: THEME.colors.gold,
  },
  xpText: {
    color: THEME.colors.goldGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  barWrap: {
    flex: 1,
  },
  countText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
  },
});
