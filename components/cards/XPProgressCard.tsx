import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlowingCard } from '@/components/cards/GlowingCard';
import { ProgressBar } from '@/components/common/ProgressBar';
import { RankBadge } from '@/components/common/RankBadge';
import { THEME } from '@/constants/theme';

export interface XPProgressCardProps {
  rank: string;
  level: number;
  currentXp: number;
  targetXp: number;
  streakDays: number;
}

/**
 * Student rank, XP progression, and learning streak summary card.
 */
export function XPProgressCard({
  rank,
  level,
  currentXp,
  targetXp,
  streakDays,
}: XPProgressCardProps) {
  const percent = Math.min(100, Math.round((currentXp / Math.max(1, targetXp)) * 100));

  return (
    <GlowingCard variant="purple">
      <View style={styles.topRow}>
        <RankBadge rank={rank} level={level} variant="orange" />
        <View style={styles.streakPill}>
          <Ionicons name="flame" size={14} color={THEME.colors.orangeGlow} />
          <Text style={styles.streakText}>{streakDays}d Streak</Text>
        </View>
      </View>

      <View style={styles.xpRow}>
        <Text style={styles.xpLabel}>Training Progress</Text>
        <Text style={styles.xpValue}>
          {currentXp} / {targetXp} XP
        </Text>
      </View>

      <ProgressBar progress={percent} showPercentage={false} accent="dimensional" height={8} />
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: THEME.spacing.sm,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.orangeMuted,
    borderWidth: 1,
    borderColor: THEME.colors.orangeBorder,
  },
  streakText: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  xpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  xpLabel: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: THEME.fontSizes.xs,
  },
  xpValue: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.sm,
  },
});
