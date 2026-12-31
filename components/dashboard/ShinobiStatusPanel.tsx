import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlowingCard } from '@/components/cards';
import { ProgressBar } from '@/components/common';
import { THEME } from '@/constants/theme';

export interface ShinobiStatusPanelProps {
  rankName: string;
  level: number;
  xp: number;
  xpForNextLevel: number;
  missionsCompleted: number;
  streak: number;
  masteryPercent: number;
}

/**
 * Right-hand "Your Shinobi Status" card with rank crest, XP bar, and 4 real metrics.
 */
export function ShinobiStatusPanel({
  rankName,
  level,
  xp,
  xpForNextLevel,
  missionsCompleted,
  streak,
  masteryPercent,
}: ShinobiStatusPanelProps) {
  const progress = Math.min(1, xp / Math.max(1, xpForNextLevel));

  return (
    <GlowingCard variant="purple" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="star" size={14} color={THEME.colors.crimsonGlow} />
          <Text style={styles.headerTitle}>Your Shinobi Status</Text>
        </View>
        <Ionicons name="ribbon-outline" size={16} color={THEME.colors.textMuted} />
      </View>

      <View style={styles.rankRow}>
        <View style={styles.crest}>
          <Ionicons name="shield-half" size={28} color={THEME.colors.goldGlow} />
        </View>
        <View style={styles.rankMeta}>
          <Text style={styles.rankName}>{rankName}</Text>
          <Text style={styles.levelText}>Level {String(level).padStart(2, '0')}</Text>
          <ProgressBar progress={progress} height={7} />
          <Text style={styles.xpRight}>
            {xp.toLocaleString()} / {xpForNextLevel.toLocaleString()} XP
          </Text>
        </View>
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricTile}>
          <Ionicons name="checkmark-done-outline" size={16} color={THEME.colors.purpleGlow} />
          <Text style={styles.metricVal}>{missionsCompleted}</Text>
          <Text style={styles.metricLbl}>Missions</Text>
        </View>
        <View style={styles.metricTile}>
          <Ionicons name="flame" size={16} color={THEME.colors.orangeGlow} />
          <Text style={styles.metricVal}>{streak} Days</Text>
          <Text style={styles.metricLbl}>Streak</Text>
        </View>
        <View style={styles.metricTile}>
          <Ionicons name="trophy" size={16} color={THEME.colors.goldGlow} />
          <Text style={styles.metricVal}>{masteryPercent}%</Text>
          <Text style={styles.metricLbl}>Mastery</Text>
        </View>
        <View style={styles.metricTile}>
          <Ionicons name="star" size={16} color={THEME.colors.gold} />
          <Text style={styles.metricVal}>{xp >= 1000 ? `${(xp / 1000).toFixed(1)}K` : xp}</Text>
          <Text style={styles.metricLbl}>Total XP</Text>
        </View>
      </View>
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  crest: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankMeta: {
    flex: 1,
    gap: 3,
  },
  rankName: {
    fontFamily: THEME.fonts.displayBold,
    fontSize: 17,
    color: THEME.colors.textPrimary,
  },
  levelText: {
    fontFamily: 'Exo2_500Medium',
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginBottom: 2,
  },
  xpRight: {
    alignSelf: 'flex-end',
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 11,
    color: THEME.colors.textSecondary,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  metricTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 10, 24, 0.85)',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 2,
  },
  metricVal: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 13,
    color: THEME.colors.textPrimary,
  },
  metricLbl: {
    fontFamily: 'Exo2_400Regular',
    fontSize: 10,
    color: THEME.colors.textMuted,
  },
});
