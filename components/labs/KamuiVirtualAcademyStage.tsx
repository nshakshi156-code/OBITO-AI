import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { FONT_FAMILIES, THEME } from '@/constants/theme';
import type { LabType } from '@/services/api/trainingGroundService';

interface DimensionNode {
  id: LabType;
  label: string;
  shortTitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  description: string;
  modules: string[];
  cx: number;
  cy: number;
}

const DIMENSIONS: DimensionNode[] = [
  {
    id: 'physics',
    label: 'Physics Lab',
    shortTitle: 'PHYSICS',
    icon: 'planet-outline',
    accent: '#EF4444',
    description: 'Mechanics, optics, electricity, magnetism & wave propagation with live math models.',
    modules: ['Simple Pendulum', 'Projectile Motion', 'Ohm’s Law', 'Optics & Waves'],
    cx: 95,
    cy: 74,
  },
  {
    id: 'chemistry',
    label: 'Chemistry Lab',
    shortTitle: 'CHEMISTRY',
    icon: 'flask-outline',
    accent: '#A855F7',
    description: 'Molecular structures, periodic table, balanced equations, dilution & pH concepts.',
    modules: ['Periodic Table', 'Molecular Explorer', 'Balanced Reactions', 'pH & Dilution'],
    cx: 245,
    cy: 74,
  },
  {
    id: 'biology',
    label: 'Biology Lab',
    shortTitle: 'BIOLOGY',
    icon: 'leaf-outline',
    accent: '#10B981',
    description: 'Cell organelles, human anatomy, microscopy, DNA genetics & ecosystem chains.',
    modules: ['Animal & Plant Cell', 'Anatomy Explorer', 'DNA & Genetics', 'Microscopy'],
    cx: 68,
    cy: 158,
  },
  {
    id: 'electronics',
    label: 'Electronics Lab',
    shortTitle: 'ELECTRONICS',
    icon: 'hardware-chip-outline',
    accent: '#F59E0B',
    description: 'Interactive circuit builder with resistors, LEDs, capacitors, voltmeter & ammeter.',
    modules: ['Series & Parallel', 'Ohm’s Law Bench', 'RC Circuits', 'Virtual Meters'],
    cx: 272,
    cy: 158,
  },
  {
    id: 'robotics',
    label: 'Robotics Lab',
    shortTitle: 'ROBOTICS',
    icon: 'construct-outline',
    accent: '#38BDF8',
    description: 'Robot assembly, joint controls, obstacle avoidance & visual block programming.',
    modules: ['Chassis Builder', 'Joint Kinematics', 'Sensor Missions', 'Block Coding'],
    cx: 108,
    cy: 232,
  },
  {
    id: 'coding',
    label: 'Coding Lab',
    shortTitle: 'CODING',
    icon: 'code-slash-outline',
    accent: '#EC4899',
    description: 'Sandboxed HTML/CSS/JS live preview editor, coding challenges & algorithm practice.',
    modules: ['Live Sandbox Preview', 'JS & Web Missions', 'Debugging Drills', 'AI Code Tutor'],
    cx: 232,
    cy: 232,
  },
];

export function KamuiVirtualAcademyStage({
  onEnterLab,
  onOpenAiAssistant,
}: {
  onEnterLab: (lab: LabType) => void;
  onOpenAiAssistant: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState<LabType>('physics');
  const [zoom, setZoom] = useState(1);

  const ringRot = useSharedValue(0);
  const pulse = useSharedValue(0.7);

  useEffect(() => {
    if (reducedMotion) return;
    ringRot.value = withRepeat(
      withTiming(360, { duration: 22000, easing: Easing.linear }),
      -1,
      false
    );
    pulse.value = withRepeat(
      withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [pulse, reducedMotion, ringRot]);

  const portalStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ringRot.value}deg` }],
  }));

  const selected = DIMENSIONS.find((d) => d.id === selectedId) ?? DIMENSIONS[0];

  return (
    <View style={styles.root}>
      {/* Central Interactive Virtual Chamber */}
      <View style={styles.viewportCard}>
        <View style={styles.viewportHeader}>
          <View>
            <Text style={styles.eyebrow}>KAMUI DIMENSION · RESEARCH FACILITY</Text>
            <Text style={styles.viewportTitle}>Interactive Virtual Academy</Text>
          </View>
          <View style={styles.cameraRow}>
            <Pressable
              accessibilityLabel="Zoom out academy view"
              style={styles.camBtn}
              onPress={() => setZoom((z) => Math.max(0.85, Number((z - 0.1).toFixed(2))))}
            >
              <Ionicons name="remove-outline" size={18} color="#F9FAFB" />
            </Pressable>
            <Pressable
              accessibilityLabel="Reset academy camera"
              style={styles.camBtn}
              onPress={() => setZoom(1)}
            >
              <Ionicons name="refresh-outline" size={16} color="#F9FAFB" />
            </Pressable>
            <Pressable
              accessibilityLabel="Zoom in academy view"
              style={styles.camBtn}
              onPress={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
            >
              <Ionicons name="add-outline" size={18} color="#F9FAFB" />
            </Pressable>
          </View>
        </View>

        <View style={styles.stageBox}>
          {/* Architectural perspective chamber SVG */}
          <View style={{ transform: [{ scale: zoom }], width: 340, height: 290, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={340} height={290} viewBox="0 0 340 290">
              <Defs>
                <LinearGradient id="roomBg" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#120B1F" />
                  <Stop offset="55%" stopColor="#090611" />
                  <Stop offset="100%" stopColor="#1A0A1B" />
                </LinearGradient>
                <RadialGradient id="coreGlow" cx="50%" cy="52%" r="48%">
                  <Stop offset="0%" stopColor={selected.accent} stopOpacity="0.45" />
                  <Stop offset="60%" stopColor="#7C3AED" stopOpacity="0.16" />
                  <Stop offset="100%" stopColor="#08070D" stopOpacity="0" />
                </RadialGradient>
              </Defs>

              <Rect x="0" y="0" width="340" height="290" rx="16" fill="url(#roomBg)" />
              <Circle cx="170" cy="150" r="130" fill="url(#coreGlow)" />

              {/* Perspective research-lab floor grid */}
              {[190, 212, 236, 262].map((y) => (
                <Line key={y} x1="16" y1={y} x2="324" y2={y} stroke="#4C1D95" strokeOpacity="0.35" strokeWidth="1" />
              ))}
              {[40, 105, 170, 235, 300].map((x) => (
                <Line key={x} x1="170" y1="150" x2={x} y2="286" stroke="#EF4444" strokeOpacity="0.22" strokeWidth="1" />
              ))}

              {/* Connecting holographic energy conduits */}
              {DIMENSIONS.map((d) => (
                <Line
                  key={d.id}
                  x1="170"
                  y1="150"
                  x2={d.cx}
                  y2={d.cy}
                  stroke={d.id === selected.id ? d.accent : '#4B5563'}
                  strokeOpacity={d.id === selected.id ? 0.9 : 0.35}
                  strokeWidth={d.id === selected.id ? 2.4 : 1.2}
                />
              ))}
            </Svg>

            {/* Rotating central holographic Kamui core */}
            <Animated.View pointerEvents="none" style={[styles.coreRing, portalStyle]}>
              <Svg width={92} height={92} viewBox="0 0 100 100">
                <Path
                  d="M50 10 A40 40 0 0 1 88 60"
                  stroke={selected.accent}
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />
                <Path
                  d="M50 90 A40 40 0 0 1 12 40"
                  stroke="#A855F7"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </Svg>
            </Animated.View>

            {/* Interactive Lab Dimension Nodes */}
            {DIMENSIONS.map((d) => {
              const active = d.id === selected.id;
              return (
                <Pressable
                  key={d.id}
                  onPress={() => setSelectedId(d.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${d.label}`}
                  style={[
                    styles.nodeBtn,
                    {
                      left: d.cx - 42,
                      top: d.cy - 28,
                      borderColor: active ? d.accent : 'rgba(255,255,255,0.16)',
                      backgroundColor: active ? 'rgba(22,12,34,0.96)' : 'rgba(12,9,20,0.86)',
                    },
                  ]}
                >
                  <Ionicons name={d.icon} size={18} color={active ? d.accent : '#D1D5DB'} />
                  <Text style={[styles.nodeText, active && { color: d.accent }]}>{d.shortTitle}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Text style={styles.techHint}>
          Interactive 2.5D spatial viewport (SVG + Reanimated for Web & Android compatibility; Three.js/GLTF not bundled).
        </Text>
      </View>

      {/* Contextual Control & Experiment Panel */}
      <View style={[styles.contextCard, { borderColor: selected.accent }]}>
        <View style={styles.contextTop}>
          <View style={styles.iconCircle}>
            <Ionicons name={selected.icon} size={22} color={selected.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.contextTitle}>{selected.label}</Text>
            <Text style={styles.contextSub}>{selected.description}</Text>
          </View>
        </View>

        <View style={styles.chipRow}>
          {selected.modules.map((m) => (
            <View key={m} style={styles.moduleChip}>
              <Text style={styles.moduleChipText}>{m}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actionRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Enter ${selected.label}`}
            style={[styles.enterBtn, { backgroundColor: selected.accent }]}
            onPress={() => onEnterLab(selected.id)}
          >
            <Text style={styles.enterBtnText}>Enter {selected.label} →</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ask AI Lab Assistant"
            style={styles.aiBtn}
            onPress={onOpenAiAssistant}
          >
            <Ionicons name="sparkles-outline" size={16} color="#E9D5FF" />
            <Text style={styles.aiBtnText}>AI Tutor</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14 },
  viewportCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#3B1D4A',
    backgroundColor: 'rgba(10, 7, 18, 0.9)',
    padding: 14,
  },
  viewportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  eyebrow: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 10,
    color: '#EF4444',
    letterSpacing: 1.4,
  },
  viewportTitle: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 18,
    color: THEME.colors.textPrimary,
  },
  cameraRow: { flexDirection: 'row', gap: 6 },
  camBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#1E142D',
    borderWidth: 1,
    borderColor: '#4C1D95',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageBox: {
    width: '100%',
    minHeight: 290,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 14,
  },
  coreRing: {
    position: 'absolute',
    left: 124,
    top: 104,
  },
  nodeBtn: {
    position: 'absolute',
    width: 84,
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    gap: 3,
  },
  nodeText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 9,
    color: '#F3F4F6',
    letterSpacing: 0.6,
  },
  techHint: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 11,
    color: THEME.colors.textMuted,
    marginTop: 8,
    textAlign: 'center',
  },
  contextCard: {
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: 'rgba(18, 12, 28, 0.9)',
    padding: 14,
    gap: 12,
  },
  contextTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextTitle: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 17,
    color: THEME.colors.textPrimary,
  },
  contextSub: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moduleChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  moduleChipText: {
    fontFamily: FONT_FAMILIES.bodyMedium,
    fontSize: 11,
    color: '#E5E7EB',
  },
  actionRow: { flexDirection: 'row', gap: 10 },
  enterBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enterBtnText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  aiBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#2E1065',
    borderWidth: 1,
    borderColor: '#A855F7',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aiBtnText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    color: '#E9D5FF',
    fontWeight: '700',
  },
});
