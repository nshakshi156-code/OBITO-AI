import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { FONT_FAMILIES, THEME } from '@/constants/theme';
import {
  SUBJECT_INVENTORY_CATALOG,
  filterSubjectInventory,
  getSubjectInventoryStats,
  type InventorySubject,
  type SubjectInventoryItem,
} from './subjectInventoryCatalog';

const SUBJECTS: Array<{ id: InventorySubject | 'all'; label: string }> = [
  { id: 'all', label: 'All (276)' },
  { id: 'physics', label: 'Physics (58)' },
  { id: 'chemistry', label: 'Chemistry (48)' },
  { id: 'biology', label: 'Biology (50)' },
  { id: 'electronics', label: 'Electronics (50)' },
  { id: 'robotics', label: 'Robotics (40)' },
  { id: 'coding', label: 'Coding (30)' },
];

export function SubjectInventoryBrowser({
  initialSubject = 'physics',
  onOpenLab,
}: {
  initialSubject?: InventorySubject | 'all';
  onOpenLab?: (subject: InventorySubject) => void;
}) {
  const [subject, setSubject] = useState<InventorySubject | 'all'>(initialSubject);
  const [category, setCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'category' | 'availability'>('name');
  const [selected, setSelected] = useState<SubjectInventoryItem | null>(null);
  const [limit, setLimit] = useState(40);

  const stats = useMemo(() => getSubjectInventoryStats(), []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of SUBJECT_INVENTORY_CATALOG) {
      if (subject === 'all' || item.subject === subject) set.add(item.category);
    }
    return ['all', ...Array.from(set)];
  }, [subject]);

  const items = useMemo(
    () => filterSubjectInventory({ subject, category, search, sortBy }),
    [subject, category, search, sortBy]
  );

  const visible = items.slice(0, limit);

  return (
    <View style={styles.root}>
      {/* Summary Header */}
      <View style={styles.headerCard}>
        <Text style={styles.eyebrow}>KAMUI DIMENSION · SUBJECT INVENTORY</Text>
        <Text style={styles.title}>{stats.total} Scientific Equipment Items</Text>
        <Text style={styles.sub}>
          {stats.simulatedCount} simulated · {stats.interactiveCount} interactive models · {stats.referenceCount} reference · {stats.awaiting3dAssets} awaiting GLB 3D assets
        </Text>
      </View>

      {/* Subject Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
        {SUBJECTS.map((s) => (
          <Pressable
            key={s.id}
            style={[styles.chip, subject === s.id && styles.chipActive]}
            onPress={() => {
              setSubject(s.id);
              setCategory('all');
              setLimit(40);
            }}
          >
            <Text style={[styles.chipText, subject === s.id && styles.chipTextActive]}>{s.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Search + Sort */}
      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={18} color="#9CA3AF" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search equipment, concept, or category..."
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.searchInput}
        />
      </View>

      <View style={styles.sortRow}>
        {(['name', 'category', 'availability'] as const).map((key) => (
          <Pressable
            key={key}
            style={[styles.sortBtn, sortBy === key && styles.sortBtnActive]}
            onPress={() => setSortBy(key)}
          >
            <Text style={styles.sortText}>Sort: {key}</Text>
          </Pressable>
        ))}
      </View>

      {/* Category Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
        {categories.map((cat) => (
          <Pressable
            key={cat}
            style={[styles.catChip, category === cat && styles.catChipActive]}
            onPress={() => {
              setCategory(cat);
              setLimit(40);
            }}
          >
            <Text style={styles.catChipText}>{cat === 'all' ? 'All Categories' : cat}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.countText}>Showing {visible.length} of {items.length} item(s)</Text>

      {/* Equipment List */}
      <View style={styles.grid}>
        {visible.map((item) => (
          <Pressable
            key={item.id}
            style={styles.card}
            onPress={() => setSelected(item)}
            accessibilityRole="button"
            accessibilityLabel={`Inspect ${item.name}`}
          >
            <View style={styles.cardTop}>
              <View style={styles.iconBox}>
                <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={18} color="#EF4444" />
              </View>
              <Text style={styles.qtyBadge}>
                {item.availableQty} {item.unit}
              </Text>
            </View>
            <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
            <Text style={styles.itemCat}>{item.category}</Text>
            <Text style={styles.simTag}>
              {item.simulationSupport === 'simulated'
                ? 'SIMULATED'
                : item.simulationSupport === 'interactive_model'
                ? 'INTERACTIVE'
                : 'REFERENCE'}
            </Text>
          </Pressable>
        ))}
      </View>

      {items.length > limit ? (
        <Pressable style={styles.loadMoreBtn} onPress={() => setLimit((l) => l + 40)}>
          <Text style={styles.loadMoreText}>Load More ({items.length - limit} remaining)</Text>
        </Pressable>
      ) : null}

      {/* Detail Modal */}
      <Modal visible={Boolean(selected)} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selected ? (
              <ScrollView>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{selected.name}</Text>
                  <Pressable onPress={() => setSelected(null)} style={styles.closeBtn}>
                    <Ionicons name="close" size={20} color="#F9FAFB" />
                  </Pressable>
                </View>
                <Text style={styles.modalMeta}>
                  {selected.subject.toUpperCase()} · {selected.category} · {selected.subcategory}
                </Text>
                <Text style={styles.modalBody}>{selected.description}</Text>
                <Text style={styles.modalLabel}>Scientific Concept</Text>
                <Text style={styles.modalBody}>{selected.scientificConcept}</Text>
                <Text style={styles.modalLabel}>Instructions</Text>
                <Text style={styles.modalBody}>{selected.instructions}</Text>
                <Text style={styles.modalLabel}>Compatible Experiments</Text>
                <Text style={styles.modalBody}>{selected.compatibleExperiments.join(', ')}</Text>
                <Text style={styles.modalLabel}>3D Asset Status</Text>
                <Text style={styles.modalMeta}>
                  {selected.asset3dRef ? selected.asset3dRef : 'Awaiting bundled GLB/GLTF 3D asset (2D/SVG preview active)'}
                </Text>
                {onOpenLab ? (
                  <Pressable
                    style={styles.openLabBtn}
                    onPress={() => {
                      const target = selected.subject;
                      setSelected(null);
                      onOpenLab(target);
                    }}
                  >
                    <Text style={styles.openLabText}>Open {selected.subject.toUpperCase()} Lab →</Text>
                  </Pressable>
                ) : null}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  headerCard: { borderRadius: 14, borderWidth: 1, borderColor: '#3B1D4A', backgroundColor: 'rgba(18,12,28,0.9)', padding: 14 },
  eyebrow: { fontFamily: FONT_FAMILIES.nav, fontSize: 10, color: '#EF4444', letterSpacing: 1.4 },
  title: { fontFamily: FONT_FAMILIES.display, fontSize: 19, color: THEME.colors.textPrimary, marginTop: 2 },
  sub: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.textSecondary, marginTop: 4 },
  chipScroll: { gap: 8, paddingVertical: 2 },
  chip: { minHeight: 38, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#140E1C', borderWidth: 1, borderColor: '#2E1E3B', justifyContent: 'center' },
  chipActive: { backgroundColor: '#991B1B', borderColor: '#EF4444' },
  chipText: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: '#D1D5DB' },
  chipTextActive: { color: '#FFFFFF' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, borderWidth: 1, borderColor: THEME.colors.border, backgroundColor: 'rgba(8,7,13,0.8)', paddingHorizontal: 12, minHeight: 46 },
  searchInput: { flex: 1, color: THEME.colors.textPrimary, fontFamily: FONT_FAMILIES.body, fontSize: 13 },
  sortRow: { flexDirection: 'row', gap: 8 },
  sortBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#1A1324', borderWidth: 1, borderColor: '#2E1E3B' },
  sortBtnActive: { borderColor: '#A855F7', backgroundColor: '#2E1065' },
  sortText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 11, color: '#E5E7EB' },
  catChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.05)' },
  catChipActive: { backgroundColor: '#4C1D95' },
  catChipText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 11, color: '#E5E7EB' },
  countText: { fontFamily: FONT_FAMILIES.body, fontSize: 11, color: THEME.colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '48%', borderRadius: 12, borderWidth: 1, borderColor: '#2D1A35', backgroundColor: 'rgba(18,12,28,0.88)', padding: 11, gap: 5 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconBox: { width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(239,68,68,0.12)', alignItems: 'center', justifyContent: 'center' },
  qtyBadge: { fontFamily: FONT_FAMILIES.nav, fontSize: 10, color: '#9CA3AF' },
  itemName: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 13, color: '#F9FAFB' },
  itemCat: { fontFamily: FONT_FAMILIES.body, fontSize: 11, color: '#A78BFA' },
  simTag: { fontFamily: FONT_FAMILIES.nav, fontSize: 9, color: '#34D399', letterSpacing: 0.8 },
  loadMoreBtn: { minHeight: 46, borderRadius: 10, backgroundColor: '#1E142D', borderWidth: 1, borderColor: '#4C1D95', alignItems: 'center', justifyContent: 'center' },
  loadMoreText: { fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: '#E9D5FF' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modalCard: { width: '100%', maxWidth: 460, maxHeight: '80%', borderRadius: 16, borderWidth: 1, borderColor: '#EF4444', backgroundColor: '#120C1C', padding: 18 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 },
  modalTitle: { fontFamily: FONT_FAMILIES.display, fontSize: 18, color: '#F9FAFB', flex: 1 },
  closeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  modalMeta: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: '#C4B5FD', marginBottom: 10 },
  modalLabel: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: '#EF4444', marginTop: 10, marginBottom: 2 },
  modalBody: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: '#E5E7EB' },
  openLabBtn: { marginTop: 16, minHeight: 48, borderRadius: 12, backgroundColor: '#991B1B', alignItems: 'center', justifyContent: 'center' },
  openLabText: { fontFamily: FONT_FAMILIES.nav, fontSize: 13, color: '#FFFFFF' },
});
