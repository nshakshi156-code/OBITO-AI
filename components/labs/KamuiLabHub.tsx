import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';

import { KamuiPortal } from '@/components/animations/KamuiPortal';
import { GlassCard } from '@/components/cards';
import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';
import type { LabType, TrainingGroundWorkspace } from '@/services/api/trainingGroundService';
import { useAppStore } from '@/stores/useAppStore';

const SHINOBI_AVATAR = require('@/assets/images/shinobi-avatar.jpg');

interface LabEntranceDef {
  id: LabType;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  accentMuted: string;
  status: string;
}

const LAB_ENTRANCES: LabEntranceDef[] = [
  {
    id: 'physics',
    title: 'PHYSICS LAB',
    subtitle: 'Mechanics • Optics • Circuits',
    description: 'Simulate projectile motion, optical refraction, and physical laws in real time.',
    accent: THEME.colors.crimsonGlow,
    accentMuted: THEME.colors.crimsonMuted,
    status: 'SIM ONLINE',
  },
  {
    id: 'chemistry',
    title: 'CHEMISTRY LAB',
    subtitle: 'Reactions • Balancing • pH',
    description: 'Balance chemical equations, classify reactions, and analyze stoichiometry safely.',
    accent: THEME.colors.success,
    accentMuted: THEME.colors.successMuted,
    status: 'REACTOR READY',
  },
  {
    id: 'biology',
    title: 'BIOLOGY LAB',
    subtitle: 'Anatomy • Cells • Genetics',
    description: 'Explore cellular structures, physiological systems, and guided bioscience models.',
    accent: THEME.colors.cyan,
    accentMuted: THEME.colors.cyanMuted,
    status: 'SPECIMEN LIVE',
  },
  {
    id: 'electronics',
    title: 'ELECTRONICS LAB',
    subtitle: 'Circuits • Ohms Law • Logic',
    description: 'Solve series/parallel circuits and detect open, short, or overloaded states.',
    accent: THEME.colors.goldGlow,
    accentMuted: THEME.colors.goldMuted,
    status: 'POWER NOMINAL',
  },
  {
    id: 'robotics',
    title: 'ROBOTICS LAB',
    subtitle: 'Kinematics • Sensors • AI',
    description: 'Test autonomous sensor logic, ultrasonic navigation, and servo kinematics.',
    accent: THEME.colors.orangeGlow,
    accentMuted: THEME.colors.orangeMuted,
    status: 'ARM CALIBRATED',
  },
  {
    id: 'coding',
    title: 'CODING LAB',
    subtitle: 'Python • JS • Algorithms',
    description: 'Write, run, and debug sandboxed code directly inside the Kamui terminal.',
    accent: THEME.colors.purpleGlow,
    accentMuted: THEME.colors.purpleMuted,
    status: 'SANDBOX READY',
  },
];

function LabHologram({ labId, color }: { labId: LabType; color: string }) {
  return (
    <Svg width={56} height={56} viewBox="0 0 56 56">
      <Circle cx={28} cy={28} r={24} stroke={color} strokeWidth={1.2} opacity={0.35} fill="none" />
      <Circle cx={28} cy={28} r={18} stroke={color} strokeWidth={0.8} opacity={0.25} fill="none" />
      {labId === 'physics' ? (
        <>
          <Path d="M12 28 C18 14, 38 14, 44 28 C38 42, 18 42, 12 28 Z" stroke={color} strokeWidth={1.6} fill="none" />
          <Path d="M28 12 C42 18, 42 38, 28 44 C14 38, 14 18, 28 12 Z" stroke={color} strokeWidth={1.2} opacity={0.7} fill="none" />
          <Circle cx={28} cy={28} r={4} fill={color} />
        </>
      ) : null}
      {labId === 'chemistry' ? (
        <>
          <Path d="M23 13 L33 13 L33 21 L42 39 L14 39 L23 21 Z" stroke={color} strokeWidth={1.7} fill="none" />
          <Path d="M18 33 L38 33 L41 38 L15 38 Z" fill={color} opacity={0.55} />
          <Circle cx={25} cy={29} r={2} fill={color} />
          <Circle cx={31} cy={26} r={1.6} fill={color} />
        </>
      ) : null}
      {labId === 'biology' ? (
        <>
          <Path d="M18 12 C28 18, 28 24, 38 28 C28 32, 28 38, 18 44" stroke={color} strokeWidth={1.7} fill="none" />
          <Path d="M38 12 C28 18, 28 24, 18 28 C28 32, 28 38, 38 44" stroke={color} strokeWidth={1.7} opacity={0.75} fill="none" />
          <Line x1={21} y1={18} x2={35} y2={18} stroke={color} strokeWidth={1.2} />
          <Line x1={21} y1={38} x2={35} y2={38} stroke={color} strokeWidth={1.2} />
        </>
      ) : null}
      {labId === 'electronics' ? (
        <>
          <Rect x={19} y={19} width={18} height={18} rx={3} stroke={color} strokeWidth={1.7} fill="none" />
          <Rect x={24} y={24} width={8} height={8} rx={1.5} fill={color} opacity={0.7} />
          <Line x1={23} y1={19} x2={23} y2={12} stroke={color} strokeWidth={1.4} />
          <Line x1={33} y1={19} x2={33} y2={12} stroke={color} strokeWidth={1.4} />
          <Line x1={23} y1={37} x2={23} y2={44} stroke={color} strokeWidth={1.4} />
          <Line x1={33} y1={37} x2={33} y2={44} stroke={color} strokeWidth={1.4} />
          <Line x1={19} y1={28} x2={12} y2={28} stroke={color} strokeWidth={1.4} />
          <Line x1={37} y1={28} x2={44} y2={28} stroke={color} strokeWidth={1.4} />
        </>
      ) : null}
      {labId === 'robotics' ? (
        <>
          <Polygon points="28,12 41,20 41,36 28,44 15,36 15,20" stroke={color} strokeWidth={1.6} fill="none" />
          <Circle cx={28} cy={28} r={6} stroke={color} strokeWidth={1.5} fill="none" />
          <Circle cx={28} cy={28} r={2.5} fill={color} />
          <Line x1={28} y1={12} x2={28} y2={22} stroke={color} strokeWidth={1.2} />
        </>
      ) : null}
      {labId === 'coding' ? (
        <>
          <Path d="M22 20 L14 28 L22 36" stroke={color} strokeWidth={2} fill="none" />
          <Path d="M34 20 L42 28 L34 36" stroke={color} strokeWidth={2} fill="none" />
          <Line x1={30} y1={17} x2={26} y2={39} stroke={color} strokeWidth={1.8} />
        </>
      ) : null}
    </Svg>
  );
}

function PerspectiveLabFloor({ width }: { width: number }) {
  const safeW = Math.max(280, Math.min(width, 960));
  const horizonY = 26;
  const h = 110;
  const cx = safeW / 2;

  return (
    <Svg width="100%" height={h} viewBox={`0 0 ${safeW} ${h}`} style={styles.floorSvg}>
      <Line x1={0} y1={horizonY} x2={safeW} y2={horizonY} stroke={THEME.colors.purpleGlow} strokeWidth={1} opacity={0.45} />
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => (
        <Line
          key={`v-${i}`}
          x1={cx + i * 24}
          y1={horizonY}
          x2={cx + i * (safeW / 4)}
          y2={h}
          stroke={i === 0 ? THEME.colors.crimsonGlow : THEME.colors.purpleGlow}
          strokeWidth={i === 0 ? 1.3 : 0.8}
          opacity={i === 0 ? 0.55 : 0.25}
        />
      ))}
      {[42, 60, 82, 106].map((y) => (
        <Line
          key={`h-${y}`}
          x1={0}
          y1={y}
          x2={safeW}
          y2={y}
          stroke={THEME.colors.crimsonGlow}
          strokeWidth={0.7}
          opacity={0.22}
        />
      ))}
    </Svg>
  );
}

export interface KamuiLabHubProps {
  workspace: TrainingGroundWorkspace | null;
  onEnterLab: (lab: LabType) => void;
  onOpenProjects: () => void;
  onOpenAiAssistant: () => void;
}

export function KamuiLabHub({
  workspace,
  onEnterLab,
  onOpenProjects,
  onOpenAiAssistant,
}: KamuiLabHubProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 700;
  const student = useAppStore((s) => s.student);
  const { shouldAnimate } = useMotionPreferences();

  const [lowPowerMode, setLowPowerMode] = useState(false);
  const [ambientMuted, setAmbientMuted] = useState(true);
  const [selectedLab, setSelectedLab] = useState<LabType>('physics');
  const [cameraPan, setCameraPan] = useState(0); // -1 left, 0 center, 1 right
  const [cameraZoom, setCameraZoom] = useState(1);
  const [cameraTilt, setCameraTilt] = useState(0); // degrees

  const animate3D = shouldAnimate && !lowPowerMode;

  const panX = useSharedValue(0);
  const zoomVal = useSharedValue(1);
  const tiltDeg = useSharedValue(0);

  useEffect(() => {
    if (animate3D) {
      panX.value = withSpring(cameraPan * 18, THEME.animations.spring.press);
      zoomVal.value = withTiming(cameraZoom, { duration: 240 });
      tiltDeg.value = withSpring(cameraTilt, THEME.animations.spring.press);
    } else {
      panX.value = 0;
      zoomVal.value = 1;
      tiltDeg.value = 0;
    }
  }, [animate3D, cameraPan, cameraTilt, cameraZoom, panX, tiltDeg, zoomVal]);

  const stageStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { translateX: panX.value },
      { rotateY: `${tiltDeg.value}deg` },
      { scale: zoomVal.value },
    ],
  }));

  const recentExperiments = workspace?.history.slice(0, 3) ?? [];

  return (
    <View style={styles.container}>
      {/* Futuristic Student HUD */}
      <GlassCard animated={animate3D} style={styles.hudCard}>
        <View style={styles.hudRow}>
          <Image
            source={student.photoURL ? { uri: student.photoURL } : SHINOBI_AVATAR}
            style={styles.hudAvatar}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.hudEyebrow}>KAMUI DIMENSION • RESEARCH FACILITY</Text>
            <Text style={styles.hudTitle}>
              Welcome, {student.displayName || student.fullName || 'Shinobi'}
            </Text>
            <Text style={styles.hudMeta}>
              Level {student.level} • {student.xp} XP • 6/6 Labs Online
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/dashboard')}
            accessibilityRole="button"
            accessibilityLabel="Return to Dashboard"
            style={styles.hudIconBtn}
          >
            <Ionicons name="home-outline" size={18} color={THEME.colors.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.hudStatsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{workspace?.history.length ?? 0}</Text>
            <Text style={styles.statLbl}>Experiments</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{workspace?.projects.length ?? 0}</Text>
            <Text style={styles.statLbl}>Saved Projects</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>ACTIVE</Text>
            <Text style={styles.statLbl}>Lab Access</Text>
          </View>
        </View>

        {/* Controls Bar: Audio (initially muted), Low-Power Fallback, Quick Links */}
        <View style={styles.controlBar}>
          <Pressable
            onPress={() => setAmbientMuted((m) => !m)}
            accessibilityRole="button"
            accessibilityLabel={ambientMuted ? 'Unmute ambient sound' : 'Mute ambient sound'}
            style={[styles.ctrlChip, !ambientMuted && styles.ctrlChipActive]}
          >
            <Ionicons
              name={ambientMuted ? 'volume-mute-outline' : 'volume-high-outline'}
              size={14}
              color={THEME.colors.textPrimary}
            />
            <Text style={styles.ctrlText}>
              {ambientMuted ? 'Sound: Muted' : 'Sound: On (Visual)'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setLowPowerMode((p) => !p)}
            accessibilityRole="button"
            accessibilityLabel="Toggle low performance fallback mode"
            style={[styles.ctrlChip, lowPowerMode && styles.ctrlChipActive]}
          >
            <Ionicons name="speedometer-outline" size={14} color={THEME.colors.textPrimary} />
            <Text style={styles.ctrlText}>{lowPowerMode ? 'Mode: Lite' : 'Mode: 3D'}</Text>
          </Pressable>

          <Pressable onPress={onOpenProjects} style={styles.ctrlChip} accessibilityRole="button">
            <Ionicons name="folder-open-outline" size={14} color={THEME.colors.textPrimary} />
            <Text style={styles.ctrlText}>Projects</Text>
          </Pressable>

          <Pressable onPress={onOpenAiAssistant} style={styles.ctrlChip} accessibilityRole="button">
            <Ionicons name="sparkles-outline" size={14} color={THEME.colors.textPrimary} />
            <Text style={styles.ctrlText}>AI Lab</Text>
          </Pressable>
        </View>
      </GlassCard>

      {/* Interactive 3D Chamber Viewport */}
      <View style={styles.viewportWrap}>
        <LinearGradient
          colors={['#0A0612', '#1D091D', '#0B0B14']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {!lowPowerMode ? (
          <View style={styles.portalBackdrop} pointerEvents="none">
            <KamuiPortal size={210} paused={!animate3D} />
          </View>
        ) : null}

        <PerspectiveLabFloor width={width - 32} />

        {/* Camera Controls */}
        <View style={styles.cameraBar}>
          <Text style={styles.cameraLabel}>
            CAMERA • {cameraPan === -1 ? 'LEFT' : cameraPan === 1 ? 'RIGHT' : 'CENTER'} • {Math.round(cameraZoom * 100)}%
          </Text>
          <View style={styles.cameraBtns}>
            <Pressable
              onPress={() => {
                setCameraPan((p) => Math.max(-1, p - 1));
                setCameraTilt((t) => Math.max(-6, t - 3));
              }}
              style={styles.camBtn}
              accessibilityLabel="Pan camera left"
            >
              <Ionicons name="chevron-back" size={16} color={THEME.colors.textPrimary} />
            </Pressable>
            <Pressable
              onPress={() => {
                setCameraPan(0);
                setCameraZoom(1);
                setCameraTilt(0);
              }}
              style={styles.camBtn}
              accessibilityLabel="Reset camera"
            >
              <Ionicons name="locate-outline" size={15} color={THEME.colors.crimsonGlow} />
            </Pressable>
            <Pressable
              onPress={() => {
                setCameraPan((p) => Math.min(1, p + 1));
                setCameraTilt((t) => Math.min(6, t + 3));
              }}
              style={styles.camBtn}
              accessibilityLabel="Pan camera right"
            >
              <Ionicons name="chevron-forward" size={16} color={THEME.colors.textPrimary} />
            </Pressable>
            <Pressable
              onPress={() => setCameraZoom((z) => (z >= 1.08 ? 0.96 : Number((z + 0.06).toFixed(2))))}
              style={styles.camBtn}
              accessibilityLabel="Toggle zoom"
            >
              <Ionicons name="search-outline" size={15} color={THEME.colors.textPrimary} />
            </Pressable>
          </View>
        </View>

        {/* 6 Distinct 3D Laboratory Entrances */}
        <Animated.View style={[styles.entranceGrid, isWide && styles.entranceGridWide, stageStyle]}>
          {LAB_ENTRANCES.map((lab, idx) => {
            const isSelected = selectedLab === lab.id;
            return (
              <Animated.View
                key={lab.id}
                entering={animate3D ? FadeInDown.duration(260).delay(idx * 55) : undefined}
                style={[styles.entranceOuter, isWide && styles.entranceOuterWide]}
              >
                <View
                  style={[
                    styles.entranceCard,
                    { borderColor: isSelected ? lab.accent : THEME.colors.borderStrong },
                  ]}
                >
                  <LinearGradient
                    colors={[lab.accentMuted, 'rgba(12, 9, 20, 0.92)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.entranceTop}>
                    <Pressable
                      onPress={() => setSelectedLab(lab.id)}
                      style={styles.holoTouch}
                      accessibilityLabel={`Focus ${lab.title}`}
                    >
                      <LabHologram labId={lab.id} color={lab.accent} />
                    </Pressable>
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={styles.statusPill}>
                        <View style={[styles.statusDot, { backgroundColor: lab.accent }]} />
                        <Text style={[styles.statusText, { color: lab.accent }]}>{lab.status}</Text>
                      </View>
                      <Text style={styles.labTitle}>{lab.title}</Text>
                      <Text style={styles.labSubtitle}>{lab.subtitle}</Text>
                    </View>
                  </View>

                  <Text style={styles.labDesc}>{lab.description}</Text>

                  <Pressable
                    onPress={() => onEnterLab(lab.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Enter ${lab.title}`}
                    style={[styles.enterBtn, { borderColor: lab.accent, backgroundColor: lab.accentMuted }]}
                  >
                    <Text style={styles.enterBtnText}>Enter {lab.title}</Text>
                    <Ionicons name="arrow-forward" size={16} color={THEME.colors.textPrimary} />
                  </Pressable>
                </View>
              </Animated.View>
            );
          })}
        </Animated.View>
      </View>

      {/* Recent Experiments */}
      <GlassCard animated={animate3D} style={styles.recentCard}>
        <Text style={styles.hudEyebrow}>RECENT EXPERIMENTS</Text>
        {recentExperiments.length === 0 ? (
          <Text style={styles.emptyText}>
            No experiments recorded yet. Enter any lab above to run your first real simulation.
          </Text>
        ) : (
          recentExperiments.map((item) => (
            <View key={item.id} style={styles.recentRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.recentTitle}>{item.experimentId}</Text>
                <Text style={styles.recentMeta}>
                  {item.labType.toUpperCase()} • {item.ranAt.slice(0, 10)}
                </Text>
              </View>
              <Pressable
                onPress={() => onEnterLab(item.labType)}
                style={styles.reopenBtn}
                accessibilityRole="button"
              >
                <Text style={styles.reopenText}>Open</Text>
              </Pressable>
            </View>
          ))
        )}
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  hudCard: { padding: 14, gap: 12 },
  hudRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hudAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: THEME.colors.crimsonGlow,
  },
  hudEyebrow: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 10,
    letterSpacing: 1,
  },
  hudTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.md,
  },
  hudMeta: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  hudIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudStatsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
  },
  statVal: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.sm,
  },
  statLbl: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 10,
  },
  controlBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ctrlChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  ctrlChipActive: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: THEME.colors.crimsonMuted,
  },
  ctrlText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 10,
  },
  viewportWrap: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 12,
    gap: 12,
  },
  portalBackdrop: {
    position: 'absolute',
    top: -10,
    alignSelf: 'center',
    opacity: 0.34,
  },
  floorSvg: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  cameraBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  cameraLabel: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.nav,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  cameraBtns: { flexDirection: 'row', gap: 6 },
  camBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(18, 14, 28, 0.85)',
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entranceGrid: { gap: 12, zIndex: 2 },
  entranceGridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  entranceOuter: { width: '100%' },
  entranceOuterWide: { width: '48.8%' },
  entranceCard: {
    borderRadius: 16,
    borderWidth: 1.2,
    padding: 14,
    gap: 10,
    overflow: 'hidden',
  },
  entranceTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  holoTouch: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.8 },
  labTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.md,
  },
  labSubtitle: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  labDesc: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
    lineHeight: 17,
  },
  enterBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  enterBtnText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
    letterSpacing: 0.6,
  },
  recentCard: { padding: 14, gap: 8 },
  emptyText: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
  },
  recentTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.xs,
  },
  recentMeta: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 10,
  },
  reopenBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleGlow,
  },
  reopenText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
});
