import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { MindMapNode, ScrollMindMap, scrollsService } from '@/services/api/scrollsService';

export interface MindMapViewProps {
  mindmaps: ScrollMindMap[];
  defaultGrade: string;
  onMindMapSaved: (map: ScrollMindMap) => void;
  onMindMapDeleted: (id: string) => void;
}

const DEFAULT_NODES: MindMapNode[] = [
  { id: 'root', label: 'Central Topic', parentId: null, x: 150, y: 120 },
  { id: 'b1', label: 'Key Concept A', parentId: 'root', x: 40, y: 40 },
  { id: 'b2', label: 'Key Concept B', parentId: 'root', x: 250, y: 40 },
  { id: 'b3', label: 'Formulas & Rules', parentId: 'root', x: 150, y: 215 },
];

export function MindMapView({
  mindmaps,
  defaultGrade,
  onMindMapSaved,
  onMindMapDeleted,
}: MindMapViewProps) {
  const counterRef = useRef(1);
  const [editingId, setEditingId] = useState<string | null>(mindmaps[0]?.id ?? null);
  const [title, setTitle] = useState(mindmaps[0]?.title ?? 'Shinobi Concept Map');
  const [nodes, setNodes] = useState<MindMapNode[]>(mindmaps[0]?.nodes ?? DEFAULT_NODES);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('root');
  const [newBranchText, setNewBranchText] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const dragOriginRef = useRef<{ id: string; startX: number; startY: number; pageX: number; pageY: number } | null>(null);

  const loadMap = (map: ScrollMindMap | null) => {
    if (map) {
      setEditingId(map.id);
      setTitle(map.title);
      setNodes(map.nodes);
      setSelectedNodeId(map.nodes[0]?.id ?? 'root');
    } else {
      setEditingId(null);
      setTitle('New Concept Map');
      setNodes(DEFAULT_NODES);
      setSelectedNodeId('root');
    }
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setErrorText(null);
  };

  const hiddenIds = useMemo(() => {
    const collapsedParents = new Set(nodes.filter((n) => n.collapsed).map((n) => n.id));
    const hidden = new Set<string>();
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of nodes) {
        if (n.parentId && (collapsedParents.has(n.parentId) || hidden.has(n.parentId))) {
          if (!hidden.has(n.id)) {
            hidden.add(n.id);
            changed = true;
          }
        }
      }
    }
    return hidden;
  }, [nodes]);

  const visibleNodes = nodes.filter((n) => !hiddenIds.has(n.id));
  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[0];

  const handleAddBranch = () => {
    const label = newBranchText.trim();
    if (!label || !selectedNode) return;
    const id = `node-${counterRef.current++}`;
    const childCount = nodes.filter((n) => n.parentId === selectedNode.id).length;
    const offsetX = childCount % 2 === 0 ? -70 : 70;
    const offsetY = 72 + Math.floor(childCount / 2) * 38;
    setNodes((prev) => [
      ...prev,
      {
        id,
        label,
        parentId: selectedNode.id,
        x: Math.max(20, Math.min(300, selectedNode.x + offsetX)),
        y: Math.max(20, Math.min(270, selectedNode.y + offsetY)),
      },
    ]);
    setNewBranchText('');
  };

  const handleToggleCollapse = (id: string) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, collapsed: !n.collapsed } : n)));
  };

  const handleMoveSelected = (dx: number, dy: number) => {
    if (!selectedNode) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNode.id
          ? { ...n, x: Math.max(10, Math.min(320, n.x + dx)), y: Math.max(10, Math.min(280, n.y + dy)) }
          : n
      )
    );
  };

  const handleSave = async () => {
    if (!title.trim() || nodes.length === 0) {
      setErrorText('Provide a map title and at least one node.');
      return;
    }
    setSaving(true);
    setErrorText(null);
    try {
      const root = nodes.find((n) => n.parentId === null) ?? nodes[0];
      const res = await scrollsService.saveMindMap({
        id: editingId ?? undefined,
        title: title.trim(),
        centralTopic: root.label,
        nodes,
        grade: defaultGrade,
        subject: 'General',
        chapter: title.trim(),
      });
      setEditingId(res.mindmap.id);
      onMindMapSaved(res.mindmap);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to save mind map.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    const lines = nodes.map((n) => `${n.parentId ? '  • ' : '# '}${n.label}`).join('\n');
    await Share.share({ message: `${title}\n\n${lines}` });
  };

  const handleNodeGrant = (node: MindMapNode, pageX: number, pageY: number) => {
    setSelectedNodeId(node.id);
    dragOriginRef.current = { id: node.id, startX: node.x, startY: node.y, pageX, pageY };
  };

  const handleNodeMove = (nodeId: string, pageX: number, pageY: number) => {
    const origin = dragOriginRef.current;
    if (!origin || origin.id !== nodeId) return;
    const nextX = Math.max(10, Math.min(320, origin.startX + (pageX - origin.pageX) / zoom));
    const nextY = Math.max(10, Math.min(280, origin.startY + (pageY - origin.pageY) / zoom));
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, x: nextX, y: nextY } : n)));
  };

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        <Pressable onPress={() => loadMap(null)} style={styles.newMapBtn}>
          <Ionicons name="add" size={16} color={THEME.colors.textPrimary} />
          <Text style={styles.newMapText}>New Map</Text>
        </Pressable>
        {mindmaps.map((m) => (
          <Pressable
            key={m.id}
            onPress={() => loadMap(m)}
            style={[styles.mapChip, editingId === m.id && styles.mapChipActive]}
          >
            <Text numberOfLines={1} style={styles.mapChipText}>
              {m.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <GlassCard style={styles.card}>
        <View style={styles.topRow}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Mind Map Title"
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.titleInput}
          />
          <Pressable onPress={() => void handleExport()} style={styles.iconBtn}>
            <Ionicons name="share-outline" size={18} color={THEME.colors.textPrimary} />
          </Pressable>
          {editingId ? (
            <Pressable
              onPress={() => {
                void scrollsService.deleteMindMap(editingId).then(() => {
                  onMindMapDeleted(editingId);
                  loadMap(null);
                });
              }}
              style={styles.iconBtn}
            >
              <Ionicons name="trash-outline" size={18} color={THEME.colors.error} />
            </Pressable>
          ) : null}
        </View>

        {errorText ? <ErrorMessage message={errorText} /> : null}

        {/* Zoom & Pan Controls */}
        <View style={styles.canvasControls}>
          <Pressable onPress={() => setZoom((z) => Math.max(0.7, z - 0.15))} style={styles.ctrlBtn}>
            <Ionicons name="remove" size={16} color={THEME.colors.textPrimary} />
          </Pressable>
          <Text style={styles.zoomText}>{Math.round(zoom * 100)}%</Text>
          <Pressable onPress={() => setZoom((z) => Math.min(1.5, z + 0.15))} style={styles.ctrlBtn}>
            <Ionicons name="add" size={16} color={THEME.colors.textPrimary} />
          </Pressable>
          <Pressable onPress={() => setPan((p) => ({ ...p, x: p.x - 20 }))} style={styles.ctrlBtn}>
            <Ionicons name="arrow-back" size={14} color={THEME.colors.textPrimary} />
          </Pressable>
          <Pressable onPress={() => setPan((p) => ({ ...p, x: p.x + 20 }))} style={styles.ctrlBtn}>
            <Ionicons name="arrow-forward" size={14} color={THEME.colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            style={styles.ctrlBtn}
          >
            <Text style={styles.resetText}>Reset</Text>
          </Pressable>
        </View>

        {/* Interactive SVG + Draggable Nodes Canvas */}
        <View style={styles.canvas}>
          <View
            style={[
              styles.canvasInner,
              { transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: zoom }] },
            ]}
          >
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
              {visibleNodes.map((node) => {
                if (!node.parentId) return null;
                const parent = visibleNodes.find((p) => p.id === node.parentId);
                if (!parent) return null;
                return (
                  <Line
                    key={`edge-${node.id}`}
                    x1={parent.x + 48}
                    y1={parent.y + 18}
                    x2={node.x + 48}
                    y2={node.y + 18}
                    stroke={THEME.colors.purpleGlow}
                    strokeWidth={2}
                    strokeOpacity={0.7}
                  />
                );
              })}
            </Svg>

            {visibleNodes.map((node) => {
              const isRoot = node.parentId === null;
              const isSelected = node.id === selectedNodeId;
              const hasChildren = nodes.some((n) => n.parentId === node.id);
              return (
                <View
                  key={node.id}
                  onStartShouldSetResponder={() => true}
                  onResponderGrant={(e) =>
                    handleNodeGrant(node, e.nativeEvent.pageX, e.nativeEvent.pageY)
                  }
                  onResponderMove={(e) =>
                    handleNodeMove(node.id, e.nativeEvent.pageX, e.nativeEvent.pageY)
                  }
                  style={[
                    styles.nodeBox,
                    { left: node.x, top: node.y },
                    isRoot && styles.nodeRoot,
                    isSelected && styles.nodeSelected,
                  ]}
                >
                  <Text numberOfLines={2} style={styles.nodeLabel}>
                    {node.label}
                  </Text>
                  {hasChildren ? (
                    <Pressable
                      onPress={() => handleToggleCollapse(node.id)}
                      style={styles.collapseDot}
                    >
                      <Text style={styles.collapseText}>{node.collapsed ? '+' : '−'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>

        {/* Selected Node Editor & Repositioning */}
        {selectedNode ? (
          <View style={styles.branchPanel}>
            <Text style={styles.selectedLabel}>Selected: {selectedNode.label}</Text>
            <View style={styles.addRow}>
              <TextInput
                value={newBranchText}
                onChangeText={setNewBranchText}
                placeholder="Add child subtopic..."
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.branchInput}
              />
              <Pressable onPress={handleAddBranch} style={styles.addBranchBtn}>
                <Text style={styles.addBranchText}>+ Branch</Text>
              </Pressable>
            </View>
            <View style={styles.nudgeRow}>
              <Pressable onPress={() => handleMoveSelected(-16, 0)} style={styles.ctrlBtn}>
                <Ionicons name="chevron-back" size={14} color={THEME.colors.textPrimary} />
              </Pressable>
              <Pressable onPress={() => handleMoveSelected(0, -16)} style={styles.ctrlBtn}>
                <Ionicons name="chevron-up" size={14} color={THEME.colors.textPrimary} />
              </Pressable>
              <Pressable onPress={() => handleMoveSelected(0, 16)} style={styles.ctrlBtn}>
                <Ionicons name="chevron-down" size={14} color={THEME.colors.textPrimary} />
              </Pressable>
              <Pressable onPress={() => handleMoveSelected(16, 0)} style={styles.ctrlBtn}>
                <Ionicons name="chevron-forward" size={14} color={THEME.colors.textPrimary} />
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/modules/sharingan-ai',
                    params: {
                      prompt: `Explain the mind map branch "${selectedNode.label}" from "${title}".`,
                    },
                  })
                }
                style={styles.explainBtn}
              >
                <Ionicons name="sparkles" size={14} color={THEME.colors.crimsonGlow} />
                <Text style={styles.explainText}>Explain Branch</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <PrimaryButton
          title={saving ? 'Saving Mind Map...' : 'Save Mind Map'}
          onPress={() => void handleSave()}
        />
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  strip: { maxHeight: 42 },
  newMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.colors.crimson,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginRight: 8,
  },
  newMapText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  mapChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
    maxWidth: 180,
  },
  mapChipActive: {
    borderColor: THEME.colors.purpleGlow,
    backgroundColor: THEME.colors.purpleMuted,
  },
  mapChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  card: { padding: 14, gap: 10 },
  topRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  titleInput: {
    flex: 1,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.sm,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  canvasControls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ctrlBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  zoomText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  resetText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  canvas: {
    height: 300,
    borderRadius: 14,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    overflow: 'hidden',
  },
  canvasInner: { width: '100%', height: '100%' },
  nodeBox: {
    position: 'absolute',
    width: 104,
    minHeight: 36,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nodeRoot: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  nodeSelected: {
    borderWidth: 2,
    borderColor: THEME.colors.gold,
  },
  nodeLabel: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: 11,
    textAlign: 'center',
  },
  collapseDot: {
    position: 'absolute',
    right: -6,
    top: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: THEME.colors.purple,
    justifyContent: 'center',
    alignItems: 'center',
  },
  collapseText: { color: THEME.colors.textPrimary, fontSize: 11, fontWeight: '700' },
  branchPanel: { gap: 8, paddingTop: 4 },
  selectedLabel: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  addRow: { flexDirection: 'row', gap: 8 },
  branchInput: {
    flex: 1,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  addBranchBtn: {
    backgroundColor: THEME.colors.purple,
    paddingHorizontal: 12,
    borderRadius: 10,
    justifyContent: 'center',
  },
  addBranchText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  nudgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  explainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.crimsonMuted,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
  },
  explainText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
});
