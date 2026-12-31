import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { GlowingCard } from '@/components/cards';
import { ProgressBar } from '@/components/common';
import { THEME } from '@/constants/theme';

const PORTAL_ART = require('@/assets/images/kamui-portal.jpg');

export interface NextRankCardProps {
  currentRank: string;
  nextRank: string;
  xp: number;
  xpForNextLevel: number;
  onViewRanks: () => void;
}

/**
 * Bottom-right "Next Rank" progression card with portal silhouette and View Rank Progress CTA.
 */
export function NextRankCard({
  currentRank,
  nextRank,
  xp,
  xpForNextLevel,
  onViewRanks,
}: NextRankCardProps) {
  const remaining = Math.max(0, xpForNextLevel - xp);
  const progress = Math.min(1, xp / Math.max(1, xpForNextLevel));

  return (
    <GlowingCard variant="purple" style={styles.card}>
      <Image source={PORTAL_ART} style={styles.bgArt} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(12, 9, 20, 0.90)', 'rgba(18, 12, 30, 0.72)']}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <Ionicons name="trophy" size={14} color={THEME.colors.goldGlow} />
        <Text style={styles.title}>Next Rank</Text>
      </View>

      <Text style={styles.rankTransition}>
        {currentRank} → <Text style={styles.nextRank}>{nextRank}</Text>
      </Text>

      <ProgressBar progress={progress} height={7} />

      <Text style={styles.remainingText}>
        {remaining.toLocaleString()} XP until your next milestone.
      </Text>

      <Pressable
        onPress={onViewRanks}
        accessibilityRole="button"
        accessibilityLabel="View Rank Progress"
        style={({ pressed }) => [styles.ctaBtn, pressed && styles.ctaPressed]}
      >
        <LinearGradient
          colors={['#B50932', '#7C1D42']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <Text style={styles.ctaText}>View Rank Progress</Text>
        <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
      </Pressable>
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    overflow: 'hidden',
  },
  bgArt: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    opacity: 0.3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  title: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  rankTransition: {
    fontFamily: THEME.fonts.displayBold,
    fontSize: 15,
    color: THEME.colors.textPrimary,
    marginBottom: 10,
  },
  nextRank: {
    color: THEME.colors.purpleGlow,
  },
  remainingText: {
    marginTop: 8,
    marginBottom: 12,
    fontFamily: 'Exo2_400Regular',
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  ctaBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
    overflow: 'hidden',
  },
  ctaPressed: {
    opacity: 0.85,
  },
  ctaText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 12,
    color: '#FFFFFF',
  },
});
