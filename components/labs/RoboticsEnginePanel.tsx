import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  calc2DofArm,
  calcDifferentialDrive,
  calcUltrasonicDistance,
  executeRobotBlocks,
  type RoboBlock,
} from '@/services/robotics/roboticsEngine';

type RoboMode = 'drive' | 'arm' | 'blocks';

export interface RoboticsEnginePanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const ALL_BLOCKS: RoboBlock[] = ['FWD', 'LEFT', 'RIGHT', 'IF_OBS_LEFT', 'REPEAT_PREV_2X', 'PICK'];
const DIRS = ['N', 'E', 'S', 'W'] as const;

export function RoboticsEnginePanel({
  onSaveReport,
  onUpdateAiContext,
}: RoboticsEnginePanelProps) {
  const [mode, setMode] = useState<RoboMode>('drive');
  // Drive & ultrasonic
  const [leftPct, setLeftPct] = useState(60);
  const [rightPct, setRightPct] = useState(60);
  const [echoUs, setEchoUs] = useState(1200);
  // 2-DOF arm
  const [shoulderDeg, setShoulderDeg] = useState(40);
  const [elbowDeg, setElbowDeg] = useState(30);
  // Block code
  const [blocks, setBlocks] = useState<RoboBlock[]>(['FWD', 'REPEAT_PREV_2X', 'LEFT', 'FWD', 'PICK']);

  const drive = useMemo(() => calcDifferentialDrive(leftPct, rightPct), [leftPct, rightPct]);
  const ultra = useMemo(() => calcUltrasonicDistance(echoUs), [echoUs]);
  const arm = useMemo(() => calc2DofArm(shoulderDeg, elbowDeg), [shoulderDeg, elbowDeg]);
  const blockExec = useMemo(() => executeRobotBlocks(blocks, { x: 2, y: 2 }, 5), [blocks]);

  const summary = useMemo(() => {
    if (mode === 'drive') {
      const dText = drive.valid
        ? `${drive.motionLabel} • v=${drive.linearVelMs} m/s • ω=${drive.angularVelRadS} rad/s`
        : drive.error;
      const uText = ultra.valid ? `Ultrasonic: ${ultra.distanceCm} cm (${echoUs} µs)` : ultra.error;
      return `${dText} | ${uText}`;
    }
    if (mode === 'arm') {
      return arm.valid
        ? `End Effector: (${arm.xCm} cm, ${arm.yCm} cm) • Elbow: (${arm.elbowXCm}, ${arm.elbowYCm})`
        : arm.error;
    }
    return `Blocks executed (${blockExec.stepsExecuted}) → (${blockExec.x},${blockExec.y}) facing ${DIRS[blockExec.dir]} • Picked: ${blockExec.pickedCount} • Avoided: ${blockExec.avoidedCount}`;
  }, [arm, blockExec, drive, echoUs, mode, ultra]);

  const armBaseX = 80;
  const armBaseY = 104;
  const scale = 3.4;

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 7 • ROBOTICS KINEMATICS & BLOCK ENGINE</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(
          [
            { id: 'drive', label: 'Drive & Ultrasonic' },
            { id: 'arm', label: '2-DOF Robotic Arm' },
            { id: 'blocks', label: 'Block Code Loops' },
          ] as const
        ).map((m) => (
          <Pressable
            key={m.id}
            onPress={() => setMode(m.id)}
            style={[styles.chip, mode === m.id && styles.chipActive]}
            accessibilityRole="button"
          >
            <Text style={styles.chipText}>{m.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {mode === 'drive' ? (
        <View style={styles.section}>
          <View style={styles.vizWrap}>
            <Svg width="100%" height={98} viewBox="0 0 280 98">
              <Rect x={108} y={24} width={64} height={50} rx={8} fill={THEME.colors.purpleMuted} stroke={THEME.colors.orangeGlow} strokeWidth={1.8} />
              <Rect x={96} y={30} width={10} height={38} rx={3} fill={leftPct === 0 ? THEME.colors.textMuted : THEME.colors.goldGlow} />
              <Rect x={174} y={30} width={10} height={38} rx={3} fill={rightPct === 0 ? THEME.colors.textMuted : THEME.colors.goldGlow} />
              <SvgText x={140} y={52} textAnchor="middle" fill="#fff" fontSize={9} fontWeight="bold">
                {drive.valid ? drive.motionLabel : 'ERR'}
              </SvgText>
              <SvgText x={16} y={52} fill={THEME.colors.textSecondary} fontSize={9}>L {leftPct}%</SvgText>
              <SvgText x={264} y={52} textAnchor="end" fill={THEME.colors.textSecondary} fontSize={9}>R {rightPct}%</SvgText>
              <SvgText x={140} y={90} textAnchor="middle" fill={THEME.colors.cyan} fontSize={9}>
                Echo: {echoUs} µs → {ultra.valid ? `${ultra.distanceCm} cm` : '—'}
              </SvgText>
            </Svg>
          </View>
          <View style={styles.row}>
            <SecondaryButton title={`L: ${leftPct}% (+)`} onPress={() => setLeftPct((v) => (v >= 100 ? -60 : v + 40))} style={{ flex: 1 }} />
            <SecondaryButton title={`R: ${rightPct}% (+)`} onPress={() => setRightPct((v) => (v >= 100 ? -60 : v + 40))} style={{ flex: 1 }} />
          </View>
          <View style={styles.row}>
            <SecondaryButton title={`Echo: ${echoUs} µs (−)`} onPress={() => setEchoUs((v) => Math.max(200, v - 400))} style={{ flex: 1 }} />
            <SecondaryButton title={`Echo: ${echoUs} µs (+)`} onPress={() => setEchoUs((v) => Math.min(4000, v + 400))} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      {mode === 'arm' ? (
        <View style={styles.section}>
          <View style={styles.vizWrap}>
            <Svg width="100%" height={124} viewBox="0 0 280 124">
              <Line x1={20} y1={armBaseY} x2={260} y2={armBaseY} stroke={THEME.colors.borderStrong} strokeWidth={1.2} />
              <Circle cx={armBaseX} cy={armBaseY} r={7} fill={THEME.colors.orangeGlow} />
              {arm.valid ? (
                <>
                  <Line
                    x1={armBaseX}
                    y1={armBaseY}
                    x2={armBaseX + arm.elbowXCm * scale}
                    y2={armBaseY - arm.elbowYCm * scale}
                    stroke={THEME.colors.purpleGlow}
                    strokeWidth={4}
                    strokeLinecap="round"
                  />
                  <Line
                    x1={armBaseX + arm.elbowXCm * scale}
                    y1={armBaseY - arm.elbowYCm * scale}
                    x2={armBaseX + arm.xCm * scale}
                    y2={armBaseY - arm.yCm * scale}
                    stroke={THEME.colors.cyan}
                    strokeWidth={3.2}
                    strokeLinecap="round"
                  />
                  <Circle cx={armBaseX + arm.elbowXCm * scale} cy={armBaseY - arm.elbowYCm * scale} r={5} fill={THEME.colors.goldGlow} />
                  <Circle cx={armBaseX + arm.xCm * scale} cy={armBaseY - arm.yCm * scale} r={6} fill={THEME.colors.crimsonGlow} />
                  <SvgText x={265} y={24} textAnchor="end" fill={THEME.colors.textSecondary} fontSize={9}>
                    TCP: ({arm.xCm}, {arm.yCm}) cm
                  </SvgText>
                </>
              ) : null}
            </Svg>
          </View>
          <View style={styles.row}>
            <SecondaryButton title={`Shoulder: ${shoulderDeg}° (+)`} onPress={() => setShoulderDeg((a) => (a >= 120 ? 0 : a + 20))} style={{ flex: 1 }} />
            <SecondaryButton title={`Elbow: ${elbowDeg}° (+)`} onPress={() => setElbowDeg((a) => (a >= 120 ? -30 : a + 30))} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      {mode === 'blocks' ? (
        <View style={styles.section}>
          <View style={styles.wrapRow}>
            {ALL_BLOCKS.map((b) => (
              <Pressable key={b} onPress={() => setBlocks((prev) => [...prev, b])} style={styles.miniChip}>
                <Text style={styles.miniChipText}>+ {b}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.vizWrap}>
            <Svg width="100%" height={134} viewBox="0 0 260 134">
              {[0, 1, 2, 3, 4].map((x) => (
                <Line key={`v-${x}`} x1={42 + x * 42} y1={14} x2={42 + x * 42} y2={118} stroke={THEME.colors.border} />
              ))}
              {[0, 1, 2, 3, 4].map((y) => (
                <Line key={`h-${y}`} x1={42} y1={14 + y * 26} x2={210} y2={14 + y * 26} stroke={THEME.colors.border} />
              ))}
              <Rect x={42 + 2 * 42 - 9} y={14 + 2 * 26 - 9} width={18} height={18} rx={3} fill={THEME.colors.crimsonMuted} stroke={THEME.colors.crimsonGlow} />
              <Circle cx={42 + blockExec.x * 42} cy={14 + blockExec.y * 26} r={9} fill={THEME.colors.purpleMuted} stroke={THEME.colors.goldGlow} strokeWidth={2} />
              <SvgText x={42 + blockExec.x * 42} y={18 + blockExec.y * 26} textAnchor="middle" fill="#fff" fontSize={8}>
                {DIRS[blockExec.dir]}
              </SvgText>
            </Svg>
          </View>
          <Text style={styles.assumpText}>Sequence ({blocks.length}): {blocks.join(' → ') || 'Empty'}</Text>
          <SecondaryButton title="Clear Block Sequence" onPress={() => setBlocks([])} />
        </View>
      ) : null}

      <Text style={styles.resultText}>{summary}</Text>

      <View style={styles.row}>
        <SecondaryButton
          title="Ask SHARINGAN AI"
          onPress={() => onUpdateAiContext(`Robotics Engine: ${mode}`, summary)}
          icon={<Ionicons name="sparkles-outline" size={14} color={THEME.colors.textPrimary} />}
          style={{ flex: 1 }}
        />
        <PrimaryButton
          title="Save Robot"
          onPress={() =>
            onSaveReport(
              `robo-engine-${mode}`,
              `Robotics Engine: ${mode.toUpperCase()}`,
              { mode, leftPct, rightPct, echoUs, shoulderDeg, elbowDeg, blocks },
              { summary },
              summary
            )
          }
          style={{ flex: 1 }}
        />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.orangeGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  strip: { maxHeight: 38 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  chipActive: { backgroundColor: THEME.colors.orangeMuted, borderColor: THEME.colors.orangeGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  section: { gap: 8 },
  vizWrap: {
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 4,
  },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  row: { flexDirection: 'row', gap: 8 },
  resultText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  assumpText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
});
