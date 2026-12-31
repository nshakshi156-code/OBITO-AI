import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { EquipmentSvg } from '@/components/labs/EquipmentSvg';
import {
  filterRegistry,
  getRegistryStats,
  type RegisteredLabAsset,
} from '@/components/labs/masterAssetRegistry';
import type { AssetCategory, LabSubject } from '@/components/labs/masterAssetInventory';
import { THEME } from '@/constants/theme';

const SUBJECT_TABS: { id: LabSubject | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'physics', label: 'Physics' },
  { id: 'chemistry', label: 'Chemistry' },
  { id: 'biology', label: 'Biology' },
  { id: 'electronics', label: 'Electronics' },
  { id: 'robotics', label: 'Robotics' },
  { id: 'coding', label: 'Coding' },
];

const CATEGORY_TABS: { id: AssetCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All Types' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'instrument', label: 'Instrument' },
  { id: 'component', label: 'Component' },
  { id: 'model', label: 'Model' },
  { id: 'material', label: 'Material' },
  { id: 'editor', label: 'Editor' },
];

export function MasterLabInventoryPanel({
  onSelectAsset,
}: {
  onSelectAsset?: (asset: RegisteredLabAsset) => void;
}) {
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState<LabSubject | 'all'>('all');
  const [category, setCategory] = useState<AssetCategory | 'all'>('all');
  const [selected, setSelected] = useState<RegisteredLabAsset | null>(null);
  const [inspectZoom, setInspectZoom] = useState<1 | 1.25 | 1.5>(1);
  const [inspectRotDeg, setInspectRotDeg] = useState(0);

  const stats = useMemo(() => getRegistryStats(), []);
  const assets = useMemo(
    () => filterRegistry(query, subject, category),
    [query, subject, category]
  );
  const active = selected ?? assets[0] ?? null;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.eyebrow}>MASTER ASSET REGISTRY (PART 2)</Text>
        <Text style={styles.badge}>
          {stats.totalAssets} Assets • {stats.bundledGlbCount} GLB
        </Text>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search equipment, experiment, or ID..."
        placeholderTextColor={THEME.colors.textMuted}
        style={styles.searchInput}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {SUBJECT_TABS.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setSubject(t.id)}
            style={[styles.chip, subject === t.id && styles.chipActive]}
          >
            <Text style={styles.chipText}>
              {t.label}
              {t.id !== 'all' ? ` (${stats.bySubject[t.id]})` : ` (${stats.totalAssets})`}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {CATEGORY_TABS.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => setCategory(c.id)}
            style={[styles.chip, category === c.id && styles.catChipActive]}
          >
            <Text style={styles.chipText}>{c.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.assetStrip}>
        {assets.map((item) => {
          const isActive = active?.id === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                setSelected(item);
                onSelectAsset?.(item);
              }}
              style={[styles.assetTile, isActive && styles.assetTileActive]}
            >
              <EquipmentSvg visualKey={item.visualKey} color={item.color} size={34} />
              <Text numberOfLines={1} style={styles.assetName}>{item.name}</Text>
              <Text style={styles.assetSubject}>{item.subject.toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {active ? (
        <View style={styles.inspectBox}>
          <View style={styles.inspectHeader}>
            <View style={{ transform: [{ scale: inspectZoom }, { rotate: `${inspectRotDeg}deg` }] }}>
              <EquipmentSvg visualKey={active.visualKey} color={active.color} size={42} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.inspectTitle}>{active.name}</Text>
              <Text style={styles.metaLine}>
                ID: {active.id} • {active.category.toUpperCase()} • {active.simulationImplemented ? 'Sim Ready' : 'Ref Only'}
              </Text>
              <Text style={styles.metaLine}>License: {active.license}</Text>
            </View>
          </View>
          <View style={styles.ctrlRow}>
            <Pressable
              onPress={() => setInspectZoom((z) => (z === 1 ? 1.25 : z === 1.25 ? 1.5 : 1))}
              style={styles.miniBtn}
            >
              <Text style={styles.chipText}>Zoom: {inspectZoom}×</Text>
            </Pressable>
            <Pressable
              onPress={() => setInspectRotDeg((r) => (r + 30) % 360)}
              style={styles.miniBtn}
            >
              <Text style={styles.chipText}>Rotate: {inspectRotDeg}°</Text>
            </Pressable>
          </View>
          <Text style={styles.desc}>{active.description}</Text>
          <Text style={styles.metaLine}>Source: {active.modelFileRef}</Text>
          <Text style={styles.metaLine}>
            Experiments: {active.compatibleExperiments.join(' • ')}
          </Text>
          <Text style={styles.metaLine}>
            3D GLB Status: Not bundled yet (lightweight SVG fallback active)
          </Text>
        </View>
      ) : (
        <Text style={styles.desc}>No matching assets found.</Text>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  eyebrow: { color: THEME.colors.cyan, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  badge: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  searchInput: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  strip: { maxHeight: 36 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  chipActive: { backgroundColor: THEME.colors.cyanMuted, borderColor: THEME.colors.cyan },
  catChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  ctrlRow: { flexDirection: 'row', gap: 6 },
  miniBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  assetStrip: { maxHeight: 92 },
  assetTile: {
    width: 106,
    padding: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    gap: 4,
    marginRight: 8,
  },
  assetTileActive: { borderColor: THEME.colors.cyan, backgroundColor: THEME.colors.cyanMuted },
  assetName: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  assetSubject: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 8 },
  inspectBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    gap: 5,
  },
  inspectHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  inspectTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  desc: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  metaLine: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
});
