import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards';
import {
  TWENTY_GAME_FORMATS,
  type GameFormatStatus,
} from '@/components/game-forge/gameCatalog20';
import { FONT_FAMILIES, KAMUI_NIGHTFALL } from '@/constants/theme';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

type FilterKey = 'ALL' | GameFormatStatus;

const STATUS_META: Record<GameFormatStatus, { label: string; color: string }> = {
  LIVE_PLAYABLE: { label: 'LIVE PLAYABLE', color: '#34D399' },
  IN_MODULE: { label: 'IN MODULE', color: '#60A5FA' },
  ROADMAP: { label: 'ROADMAP', color: '#FBBF24' },
};

export function GameCatalogStrip() {
  const accent = useActiveAccentPreset();
  const [filter, setFilter] = useState<FilterKey>('ALL');

  const items = useMemo(
    () => (filter === 'ALL' ? TWENTY_GAME_FORMATS : TWENTY_GAME_FORMATS.filter((g) => g.status === filter)),
    [filter]
  );

  const liveCount = TWENTY_GAME_FORMATS.filter((g) => g.status === 'LIVE_PLAYABLE').length;
  const inModuleCount = TWENTY_GAME_FORMATS.filter((g) => g.status === 'IN_MODULE').length;
  const roadmapCount = TWENTY_GAME_FORMATS.filter((g) => g.status === 'ROADMAP').length;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="game-controller" size={16} color={accent.primary} />
          <Text style={styles.title}>20 Learning Game Formats (Honest Status)</Text>
        </View>
        <Text style={styles.counts}>
          {liveCount} Live • {inModuleCount} Module • {roadmapCount} Roadmap
        </Text>
      </View>

      <View style={styles.filterRow}>
        {(
          [
            { key: 'ALL', label: `All (${TWENTY_GAME_FORMATS.length})` },
            { key: 'LIVE_PLAYABLE', label: `Live (${liveCount})` },
            { key: 'IN_MODULE', label: `In Module (${inModuleCount})` },
            { key: 'ROADMAP', label: `Roadmap (${roadmapCount})` },
          ] as { key: FilterKey; label: string }[]
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setFilter(tab.key)}
              style={[
                styles.filterPill,
                active && { backgroundColor: accent.muted, borderColor: accent.primary },
              ]}
            >
              <Text style={[styles.filterText, active && styles.filterActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.grid}>
        {items.map((game) => {
          const meta = STATUS_META[game.status];
          return (
            <View key={game.id} style={styles.itemCard}>
              <View style={styles.itemTop}>
                <Text style={styles.num}>{String(game.number).padStart(2, '0')}</Text>
                <Text style={[styles.badge, { color: meta.color }]}>{meta.label}</Text>
              </View>
              <Text style={styles.name}>{game.name}</Text>
              <Text style={styles.sub}>{game.subtitle}</Text>
              <Text style={styles.where}>{game.where}</Text>
            </View>
          );
        })}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, marginBottom: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontFamily: FONT_FAMILIES.nav, fontSize: 15, color: KAMUI_NIGHTFALL.colors.textPrimary },
  counts: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 11, color: KAMUI_NIGHTFALL.colors.textMuted },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
    backgroundColor: 'rgba(11,11,20,0.72)',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: KAMUI_NIGHTFALL.colors.textSecondary },
  filterActive: { color: KAMUI_NIGHTFALL.colors.textPrimary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  itemCard: {
    minWidth: 148,
    flex: 1,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
    backgroundColor: 'rgba(11,11,20,0.72)',
    gap: 3,
  },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  num: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 11, color: KAMUI_NIGHTFALL.colors.lavender },
  badge: { fontFamily: FONT_FAMILIES.nav, fontSize: 9.5, letterSpacing: 0.6 },
  name: { fontFamily: FONT_FAMILIES.nav, fontSize: 13, color: KAMUI_NIGHTFALL.colors.textPrimary },
  sub: { fontFamily: FONT_FAMILIES.body, fontSize: 11, color: KAMUI_NIGHTFALL.colors.textSecondary, lineHeight: 15 },
  where: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 10, color: KAMUI_NIGHTFALL.colors.textMuted, marginTop: 2 },
});
