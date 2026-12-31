import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Line, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { LabType } from '@/services/api/trainingGroundService';
import {
  EQUIPMENT_CATALOG,
  type EquipmentDefinition,
  type WorkbenchLab,
} from './equipmentCatalog';
import { EquipmentSvg } from './EquipmentSvg';

const WORKSPACE_STORAGE_KEY = 'obito_virtual_lab_workbench_v2';

interface PlacedEquipment {
  id: string;
  defId: string;
  x: number;
  y: number;
  value: number;
  zIndex: number;
}

function getDef(defId: string): EquipmentDefinition {
  return EQUIPMENT_CATALOG.find((e) => e.id === defId) ?? EQUIPMENT_CATALOG[0];
}

function DraggableBenchItem({
  item,
  selected,
  snapToGrid,
  onSelect,
  onMoveStart,
  onMove,
  benchW,
  benchH,
}: {
  item: PlacedEquipment;
  selected: boolean;
  snapToGrid: boolean;
  onSelect: () => void;
  onMoveStart: () => void;
  onMove: (x: number, y: number) => void;
  benchW: number;
  benchH: number;
}) {
  const def = getDef(item.defId);
  const dragRef = useRef<{ startX: number; startY: number; pageX: number; pageY: number } | null>(null);

  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        onMoveStart();
        dragRef.current = {
          startX: item.x,
          startY: item.y,
          pageX: e.nativeEvent.pageX,
          pageY: e.nativeEvent.pageY,
        };
        onSelect();
      }}
      onResponderMove={(e) => {
        const d = dragRef.current;
        if (!d) return;
        const rawX = d.startX + (e.nativeEvent.pageX - d.pageX);
        const rawY = d.startY + (e.nativeEvent.pageY - d.pageY);
        const snappedX = snapToGrid ? Math.round(rawX / 16) * 16 : rawX;
        const snappedY = snapToGrid ? Math.round(rawY / 16) * 16 : rawY;
        onMove(
          Math.max(8, Math.min(benchW - 98, snappedX)),
          Math.max(8, Math.min(benchH - 82, snappedY))
        );
      }}
      onResponderRelease={() => {
        dragRef.current = null;
      }}
      style={[
        styles.benchItem,
        {
          left: item.x,
          top: item.y,
          zIndex: item.zIndex,
          borderColor: selected ? def.color : THEME.colors.borderStrong,
        },
      ]}
    >
      <EquipmentSvg visualKey={def.visualKey} color={def.color} size={36} />
      <Text style={styles.benchItemName} numberOfLines={1}>{def.name}</Text>
      <Text style={styles.benchItemVal}>
        {item.value} {def.unit}
      </Text>
    </View>
  );
}

export interface VirtualLabWorkbenchProps {
  onSaveReport: (
    labType: LabType,
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
}

export function VirtualLabWorkbench({ onSaveReport }: VirtualLabWorkbenchProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [categoryFilter, setCategoryFilter] = useState<'all' | WorkbenchLab>('physics');
  const [searchQuery, setSearchQuery] = useState('');
  const [inventoryOpen, setInventoryOpen] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [placed, setPlaced] = useState<PlacedEquipment[]>([
    { id: 'init-1', defId: 'phy-pendulum', x: 32, y: 48, value: 2.0, zIndex: 1 },
  ]);
  const [past, setPast] = useState<PlacedEquipment[][]>([]);
  const [future, setFuture] = useState<PlacedEquipment[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('init-1');
  const [zoom, setZoom] = useState(1);
  const [statusMessage, setStatusMessage] = useState(
    'Search or filter the Stockroom, tap items to place, drag on the workbench, or use Undo/Redo.'
  );
  const counterRef = useRef(2);
  const zCounterRef = useRef(2);

  // Restore saved workspace once on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw =
          Platform.OS === 'web'
            ? typeof window !== 'undefined'
              ? window.localStorage.getItem(WORKSPACE_STORAGE_KEY)
              : null
            : await SecureStore.getItemAsync(WORKSPACE_STORAGE_KEY);
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as { placed?: PlacedEquipment[]; category?: 'all' | WorkbenchLab };
        if (Array.isArray(parsed.placed) && parsed.placed.length > 0) {
          setPlaced(parsed.placed);
          setSelectedId(parsed.placed[0].id);
          if (parsed.category) setCategoryFilter(parsed.category);
          setStatusMessage(`Restored ${parsed.placed.length} saved workbench item(s).`);
        }
      } catch {
        // Ignore corrupt/missing cache safely
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const pushHistory = (snapshot: PlacedEquipment[]) => {
    setPast((prev) => [...prev.slice(-14), snapshot]);
    setFuture([]);
  };

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setFuture((f) => [placed, ...f]);
    setPast((p) => p.slice(0, -1));
    setPlaced(previous);
    setConfirmDelete(false);
    setStatusMessage('Undid last workbench action.');
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setPast((p) => [...p, placed]);
    setFuture((f) => f.slice(1));
    setPlaced(next);
    setConfirmDelete(false);
    setStatusMessage('Redid workbench action.');
  };

  const stockItems = EQUIPMENT_CATALOG.filter((item) => {
    const matchCat = categoryFilter === 'all' || item.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const selectedItem = placed.find((p) => p.id === selectedId) ?? null;
  const selectedDef = selectedItem ? getDef(selectedItem.defId) : null;

  const benchW = isWide ? Math.max(360, width - 350) : Math.max(280, width - 48);
  const benchH = 300;

  const placeItem = (def: EquipmentDefinition) => {
    const usedCount = placed.filter((p) => p.defId === def.id).length;
    if (usedCount >= def.availableCount) {
      setStatusMessage(`All ${def.availableCount} ${def.name} unit(s) are already on the workbench.`);
      return;
    }
    pushHistory(placed);
    const id = `eq-${counterRef.current++}`;
    const offset = (placed.length % 5) * 20;
    const next: PlacedEquipment = {
      id,
      defId: def.id,
      x: Math.min(benchW - 104, 24 + offset),
      y: Math.min(benchH - 86, 32 + offset),
      value: def.defaultValue,
      zIndex: zCounterRef.current++,
    };
    setPlaced((prev) => [...prev, next]);
    setSelectedId(id);
    setConfirmDelete(false);
    setStatusMessage(`Placed ${def.name} on the workbench.`);
  };

  const handleDuplicate = () => {
    if (!selectedItem || !selectedDef) return;
    const usedCount = placed.filter((p) => p.defId === selectedDef.id).length;
    if (usedCount >= selectedDef.availableCount) {
      setStatusMessage(`Stock limit reached (${selectedDef.availableCount}) for ${selectedDef.name}.`);
      return;
    }
    pushHistory(placed);
    const id = `eq-${counterRef.current++}`;
    const copy: PlacedEquipment = {
      ...selectedItem,
      id,
      x: Math.min(benchW - 104, selectedItem.x + 24),
      y: Math.min(benchH - 86, selectedItem.y + 24),
      zIndex: zCounterRef.current++,
    };
    setPlaced((prev) => [...prev, copy]);
    setSelectedId(id);
    setStatusMessage(`Duplicated ${selectedDef.name}.`);
  };

  const handleDeleteConfirmed = () => {
    if (!selectedItem || !selectedDef) return;
    pushHistory(placed);
    setPlaced((prev) => prev.filter((p) => p.id !== selectedItem.id));
    setSelectedId(null);
    setConfirmDelete(false);
    setStatusMessage(`Removed ${selectedDef.name} from the workbench.`);
  };

  const handleSaveWorkspace = async () => {
    const payload = JSON.stringify({ placed, category: categoryFilter });
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined') window.localStorage.setItem(WORKSPACE_STORAGE_KEY, payload);
      } else {
        await SecureStore.setItemAsync(WORKSPACE_STORAGE_KEY, payload);
      }
      setStatusMessage(`Saved workbench (${placed.length} item(s)) locally & to My Lab Projects.`);
    } catch {
      setStatusMessage('Saved to My Lab Projects (local cache unavailable).');
    }
    onSaveReport(
      categoryFilter === 'all' ? 'physics' : categoryFilter,
      `workbench-v2-${categoryFilter}`,
      `Virtual Lab Workbench (${placed.length} items)`,
      { placed, category: categoryFilter },
      { itemCount: placed.length },
      statusMessage
    );
  };

  const runExperiment = () => {
    if (placed.length === 0) {
      setStatusMessage('Workbench is empty. Place equipment from the Stockroom first.');
      return;
    }
    const results: string[] = [];
    const pendulum = placed.find((p) => p.defId === 'phy-pendulum');
    if (pendulum) {
      results.push(`Pendulum T = ${(2 * Math.PI * Math.sqrt(pendulum.value / 9.81)).toFixed(2)} s`);
    }
    const spring = placed.find((p) => p.defId === 'phy-spring');
    if (spring) {
      results.push(`Spring (m=1kg) T = ${(2 * Math.PI * Math.sqrt(1 / spring.value)).toFixed(2)} s`);
    }
    const vol = placed
      .filter((p) => getDef(p.defId).unit === 'mL')
      .reduce((acc, p) => acc + p.value, 0);
    if (vol > 0) results.push(`Aqueous Vol = ${vol} mL`);
    const bat = placed.find((p) => p.defId === 'elec-battery');
    const res = placed.find((p) => p.defId === 'elec-resistor');
    if (bat && res) {
      const led = placed.find((p) => p.defId === 'elec-led');
      const effV = Math.max(0, bat.value - (led?.value ?? 0));
      results.push(`Ohm I = ${((effV / res.value) * 1000).toFixed(2)} mA`);
    }
    const mass = placed
      .filter((p) => getDef(p.defId).unit === 'g')
      .reduce((acc, p) => acc + p.value, 0);
    if (mass > 0) results.push(`Chassis Mass = ${mass} g`);
    setStatusMessage(
      results.length > 0
        ? `${results.join(' • ')} (Ideal educational model)`
        : `${placed.length} item(s) active. Pair compatible equipment (e.g., Battery + Resistor) to calculate.`
    );
  };

  return (
    <GlassCard style={styles.shell}>
      {/* Top Toolbar */}
      <View style={styles.topBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
          {(['all', 'physics', 'chemistry', 'biology', 'electronics', 'robotics'] as const).map((cat) => (
            <Pressable
              key={cat}
              onPress={() => setCategoryFilter(cat)}
              style={[styles.menuChip, categoryFilter === cat && styles.menuChipActive]}
              accessibilityRole="button"
            >
              <Text style={styles.menuText}>{cat.toUpperCase()}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.topActions}>
          <Pressable onPress={handleUndo} disabled={past.length === 0} style={[styles.iconBtn, past.length === 0 && styles.disabled]} accessibilityLabel="Undo">
            <Ionicons name="arrow-undo-outline" size={16} color={THEME.colors.textPrimary} />
          </Pressable>
          <Pressable onPress={handleRedo} disabled={future.length === 0} style={[styles.iconBtn, future.length === 0 && styles.disabled]} accessibilityLabel="Redo">
            <Ionicons name="arrow-redo-outline" size={16} color={THEME.colors.textPrimary} />
          </Pressable>
          <Pressable onPress={() => setSnapToGrid((s) => !s)} style={[styles.iconBtn, snapToGrid && styles.iconBtnActive]} accessibilityLabel="Toggle snap to grid">
            <Ionicons name="grid-outline" size={15} color={THEME.colors.textPrimary} />
          </Pressable>
          <Pressable onPress={() => setZoom((z) => (z >= 1.15 ? 0.9 : Number((z + 0.1).toFixed(2))))} style={styles.iconBtn} accessibilityLabel="Toggle zoom">
            <Ionicons name="search-outline" size={15} color={THEME.colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      {!isWide ? (
        <SecondaryButton
          title={inventoryOpen ? 'Hide Stockroom Inventory' : `Show Stockroom (${stockItems.length})`}
          onPress={() => setInventoryOpen((o) => !o)}
        />
      ) : null}

      {/* Split Workspace: Stockroom (Left) + Workbench & Inspector (Right) */}
      <View style={[styles.workspaceRow, !isWide && styles.workspaceCol]}>
        {isWide || inventoryOpen ? (
          <View style={[styles.stockroom, !isWide && { width: '100%' }]}>
            <Text style={styles.panelTitle}>STOCKROOM ({stockItems.length})</Text>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search equipment..."
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.searchInput}
            />
            <ScrollView style={{ maxHeight: isWide ? 360 : 210 }} nestedScrollEnabled>
              <View style={{ gap: 6 }}>
                {stockItems.map((def) => {
                  const used = placed.filter((p) => p.defId === def.id).length;
                  const remaining = Math.max(0, def.availableCount - used);
                  return (
                    <Pressable
                      key={def.id}
                      onPress={() => placeItem(def)}
                      style={[styles.stockItem, remaining === 0 && styles.disabled]}
                      accessibilityRole="button"
                      accessibilityLabel={`Place ${def.name}, ${remaining} available`}
                    >
                      <EquipmentSvg visualKey={def.visualKey} color={def.color} size={34} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stockName}>{def.name}</Text>
                        <Text style={styles.stockDesc} numberOfLines={1}>{def.description}</Text>
                        <Text style={[styles.stockAvail, { color: remaining > 0 ? THEME.colors.success : THEME.colors.crimsonGlow }]}>
                          {remaining}/{def.availableCount} available
                        </Text>
                      </View>
                      <Ionicons name="add-circle" size={18} color={def.color} />
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        ) : null}

        <View style={{ flex: 1, gap: 10 }}>
          {/* Interactive Workbench */}
          <View style={[styles.workbench, { height: benchH }]}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${benchW} ${benchH}`} style={StyleSheet.absoluteFill}>
              {snapToGrid
                ? [1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <Line key={`v-${i}`} x1={(benchW / 9) * i} y1={0} x2={(benchW / 9) * i} y2={benchH} stroke={THEME.colors.border} strokeWidth={0.8} opacity={0.4} />
                  ))
                : null}
              {snapToGrid
                ? [1, 2, 3, 4, 5].map((j) => (
                    <Line key={`h-${j}`} x1={0} y1={(benchH / 6) * j} x2={benchW} y2={(benchH / 6) * j} stroke={THEME.colors.border} strokeWidth={0.8} opacity={0.4} />
                  ))
                : null}
              <SvgText x={10} y={benchH - 10} fill={THEME.colors.textMuted} fontSize={10}>
                ZOOM {Math.round(zoom * 100)}% • {snapToGrid ? 'SNAP ON' : 'FREE MOVE'} • ITEMS {placed.length}
              </SvgText>
            </Svg>

            <View style={{ flex: 1, transform: [{ scale: zoom }] }}>
              {placed.length === 0 ? (
                <View style={styles.emptyBench}>
                  <Text style={styles.emptyText}>Tap any item in the Stockroom to place it on the workbench.</Text>
                </View>
              ) : (
                placed.map((item) => (
                  <DraggableBenchItem
                    key={item.id}
                    item={item}
                    selected={item.id === selectedId}
                    snapToGrid={snapToGrid}
                    onSelect={() => {
                      setSelectedId(item.id);
                      setConfirmDelete(false);
                      setPlaced((prev) =>
                        prev.map((p) => (p.id === item.id ? { ...p, zIndex: zCounterRef.current++ } : p))
                      );
                    }}
                    onMoveStart={() => pushHistory(placed)}
                    onMove={(nx, ny) =>
                      setPlaced((prev) => prev.map((p) => (p.id === item.id ? { ...p, x: nx, y: ny } : p)))
                    }
                    benchW={benchW}
                    benchH={benchH}
                  />
                ))
              )}
            </View>
          </View>

          {/* Object Information & Properties Panel */}
          <View style={styles.inspector}>
            <Text style={styles.panelTitle}>OBJECT PROPERTIES &amp; INSTRUCTIONS</Text>
            {selectedItem && selectedDef ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.stockName}>
                  {selectedDef.name} ({selectedDef.category.toUpperCase()}) • {selectedDef.paramLabel}: {selectedItem.value} {selectedDef.unit}
                </Text>
                <Text style={styles.stockDesc}>{selectedDef.description}</Text>
                <Text style={styles.stockDesc}>Instructions: {selectedDef.instructions}</Text>
                <View style={styles.btnRow}>
                  <SecondaryButton
                    title={`− ${selectedDef.step}`}
                    onPress={() => {
                      pushHistory(placed);
                      setPlaced((prev) =>
                        prev.map((p) =>
                          p.id === selectedItem.id
                            ? { ...p, value: Math.max(selectedDef.min, Number((p.value - selectedDef.step).toFixed(2))) }
                            : p
                        )
                      );
                    }}
                    style={{ flex: 1 }}
                  />
                  <SecondaryButton
                    title={`+ ${selectedDef.step}`}
                    onPress={() => {
                      pushHistory(placed);
                      setPlaced((prev) =>
                        prev.map((p) =>
                          p.id === selectedItem.id
                            ? { ...p, value: Math.min(selectedDef.max, Number((p.value + selectedDef.step).toFixed(2))) }
                            : p
                        )
                      );
                    }}
                    style={{ flex: 1 }}
                  />
                  <SecondaryButton title="Duplicate" onPress={handleDuplicate} style={{ flex: 1 }} />
                </View>
                {confirmDelete ? (
                  <View style={styles.btnRow}>
                    <PrimaryButton title="Confirm Delete" onPress={handleDeleteConfirmed} style={{ flex: 1 }} />
                    <SecondaryButton title="Cancel" onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} />
                  </View>
                ) : (
                  <SecondaryButton title="Remove Selected" onPress={() => setConfirmDelete(true)} />
                )}
              </View>
            ) : (
              <Text style={styles.stockDesc}>Select any placed equipment item to inspect properties, instructions, or remove it.</Text>
            )}
            <Text style={styles.outputText}>{statusMessage}</Text>
          </View>

          {/* Bottom Controls */}
          <View style={styles.btnRow}>
            <PrimaryButton title="Run" onPress={runExperiment} style={{ flex: 1 }} />
            <SecondaryButton
              title="Reset"
              onPress={() => {
                pushHistory(placed);
                setPlaced([]);
                setSelectedId(null);
                setConfirmDelete(false);
                setStatusMessage('Workbench reset.');
              }}
              style={{ flex: 1 }}
            />
            <SecondaryButton title="Save" onPress={() => void handleSaveWorkspace()} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  shell: { padding: 12, gap: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  menuChipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  menuText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  topActions: { flexDirection: 'row', gap: 6 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: { borderColor: THEME.colors.purpleGlow, backgroundColor: THEME.colors.purpleMuted },
  disabled: { opacity: 0.4 },
  workspaceRow: { flexDirection: 'row', gap: 12 },
  workspaceCol: { flexDirection: 'column' },
  stockroom: {
    width: 248,
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  searchInput: {
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 11,
  },
  panelTitle: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  stockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  stockName: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  stockDesc: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  stockAvail: { fontFamily: THEME.fonts.nav, fontSize: 9, marginTop: 2 },
  workbench: {
    borderRadius: 14,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    overflow: 'hidden',
  },
  emptyBench: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  emptyText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  benchItem: {
    position: 'absolute',
    width: 92,
    padding: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(24, 20, 36, 0.94)',
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 2,
  },
  benchItemName: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 9 },
  benchItemVal: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.bodySemiBold, fontSize: 9 },
  inspector: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  outputText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  btnRow: { flexDirection: 'row', gap: 8 },
});
