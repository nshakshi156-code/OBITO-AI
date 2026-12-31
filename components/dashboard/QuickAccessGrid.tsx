import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards';
import { THEME } from '@/constants/theme';

const QUICK_ITEMS = [
  { label: 'Sharingan AI', route: '/modules/sharingan-ai', icon: 'eye-outline' as const, color: THEME.colors.crimsonGlow },
  { label: 'Obito Socrates', route: '/modules/obito-socrates', icon: 'bulb-outline' as const, color: THEME.colors.purpleGlow },
  { label: 'Kamui Library', route: '/modules/kamui-library', icon: 'library-outline' as const, color: THEME.colors.cyan },
  { label: 'Scrolls of Knowledge', route: '/modules/scrolls', icon: 'document-text-outline' as const, color: THEME.colors.orangeGlow },
  { label: 'Shinobi Missions', route: '/modules/shinobi-missions', icon: 'flag-outline' as const, color: THEME.colors.purpleGlow },
  { label: 'Training Ground', route: '/modules/training-ground', icon: 'flask-outline' as const, color: THEME.colors.magentaGlow },
  { label: 'Shinobi Arcade', route: '/modules/shinobi-arcade', icon: 'game-controller-outline' as const, color: THEME.colors.purple },
  { label: 'Rank System', route: '/modules/power-evolution', icon: 'trophy-outline' as const, color: THEME.colors.goldGlow },
];

export interface QuickAccessGridProps {
  onNavigate: (route: string) => void;
  onExploreAll: () => void;
}

/**
 * 8-tile Quick Access launcher matching the central bento card in the reference.
 */
export function QuickAccessGrid({ onNavigate, onExploreAll }: QuickAccessGridProps) {
  return (
    <GlassCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="flash" size={15} color={THEME.colors.purpleGlow} />
          <Text style={styles.title}>Quick Access</Text>
        </View>
        <Pressable onPress={onExploreAll} style={styles.exploreBtn}>
          <Text style={styles.exploreText}>Explore All</Text>
          <Ionicons name="arrow-forward" size={13} color={THEME.colors.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {QUICK_ITEMS.map((item) => (
          <Pressable
            key={item.route}
            onPress={() => onNavigate(item.route)}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
          >
            <View style={[styles.iconBox, { borderColor: `${item.color}55` }]}>
              <Ionicons name={item.icon} size={18} color={item.color} />
            </View>
            <Text numberOfLines={2} style={styles.tileLabel}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </GlassCard>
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
  title: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  exploreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  exploreText: {
    fontFamily: 'Exo2_500Medium',
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    width: '23%',
    minWidth: 68,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(14, 10, 24, 0.78)',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  tilePressed: {
    opacity: 0.8,
    transform: [{ scale: 0.97 }],
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(24, 18, 38, 0.9)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    textAlign: 'center',
    fontFamily: 'Exo2_500Medium',
    fontSize: 10.5,
    color: THEME.colors.textSecondary,
    lineHeight: 13,
  },
});
