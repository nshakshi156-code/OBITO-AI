import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';

export type RoboticsStationId = 'builder' | 'control' | 'program' | 'missions' | 'learn';

export interface RoboticsStationsPanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const PARTS_CATALOG = [
  { id: 'chassis', name: 'Aluminum Chassis', massG: 350, powerW: 0, desc: 'Rigid base frame holding motors, battery, and controller.' },
  { id: 'wheels', name: 'Differential Drive Wheels', massG: 180, powerW: 4.5, desc: 'Dual DC gearmotors allowing forward, reverse, and pivot turns.' },
  { id: 'arm', name: '2-DOF Servo Arm', massG: 220, powerW: 3.2, desc: 'Articulated gripper arm for object sorting missions.' },
  { id: 'ultrasonic', name: 'Ultrasonic Sensor', massG: 25, powerW: 0.1, desc: 'Measures obstacle distance using sound-wave echo time.' },
  { id: 'ir', name: 'IR Line Sensor', massG: 20, powerW: 0.1, desc: 'Detects light vs. dark floor contrast for line following.' },
];

type BlockType = 'FORWARD' | 'LEFT' | 'RIGHT' | 'AVOID_OBSTACLE' | 'SORT_OBJECT';

const OBSTACLE_POS = { x: 2, y: 2 };
const GOAL_POS = { x: 4, y: 1 };

export function RoboticsStationsPanel({
  onSaveReport,
  onUpdateAiContext,
}: RoboticsStationsPanelProps) {
  const [station, setStation] = useState<RoboticsStationId>('builder');
  const [equipped, setEquipped] = useState<string[]>(['chassis', 'wheels', 'ultrasonic', 'arm']);

  // Grid robot state (5x5 arena: 0..4)
  const [rx, setRx] = useState(0);
  const [ry, setRy] = useState(4);
  const [dir, setDir] = useState<0 | 1 | 2 | 3>(1); // 0=N, 1=E, 2=S, 3=W
  const [speed, setSpeed] = useState(1);
  const [sortedCount, setSortedCount] = useState(0);

  // Visual Block Program
  const [blocks, setBlocks] = useState<BlockType[]>(['FORWARD', 'FORWARD', 'LEFT', 'FORWARD']);
  const [log, setLog] = useState('Ready. Build blocks or use manual controls.');

  const totalMass = PARTS_CATALOG.filter((p) => equipped.includes(p.id)).reduce((a, b) => a + b.massG, 0);
  const totalPower = PARTS_CATALOG.filter((p) => equipped.includes(p.id)).reduce((a, b) => a + b.powerW, 0);

  const distToObstacleCm = Math.round(
    Math.hypot(rx - OBSTACLE_POS.x, ry - OBSTACLE_POS.y) * 20
  );
  const atGoal = rx === GOAL_POS.x && ry === GOAL_POS.y;
  const dirs = ['N', 'E', 'S', 'W'] as const;

  const stepForward = (cx: number, cy: number, cd: number) => {
    const nx = cd === 1 ? Math.min(4, cx + 1) : cd === 3 ? Math.max(0, cx - 1) : cx;
    const ny = cd === 0 ? Math.max(0, cy - 1) : cd === 2 ? Math.min(4, cy + 1) : cy;
    if (nx === OBSTACLE_POS.x && ny === OBSTACLE_POS.y) {
      return { x: cx, y: cy, hit: true };
    }
    return { x: nx, y: ny, hit: false };
  };

  const handleManualMove = (action: 'fwd' | 'left' | 'right' | 'reset') => {
    if (action === 'reset') {
      setRx(0);
      setRy(4);
      setDir(1);
      setSortedCount(0);
      setLog('Robot reset to start tile (0,4).');
      return;
    }
    if (action === 'left') {
      setDir((d) => (((d + 3) % 4) as 0 | 1 | 2 | 3));
      setLog('Turned left 90°.');
      return;
    }
    if (action === 'right') {
      setDir((d) => (((d + 1) % 4) as 0 | 1 | 2 | 3));
      setLog('Turned right 90°.');
      return;
    }
    const moved = stepForward(rx, ry, dir);
    setRx(moved.x);
    setRy(moved.y);
    setLog(moved.hit ? 'Obstacle detected! Stopped safely.' : `Moved forward to (${moved.x},${moved.y}).`);
  };

  const handleRunProgram = () => {
    let cx = rx;
    let cy = ry;
    let cd: number = dir;
    let sorted = sortedCount;
    let hits = 0;

    for (const blk of blocks) {
      if (blk === 'LEFT') cd = (cd + 3) % 4;
      else if (blk === 'RIGHT') cd = (cd + 1) % 4;
      else if (blk === 'SORT_OBJECT' && equipped.includes('arm')) sorted += 1;
      else if (blk === 'AVOID_OBSTACLE' && equipped.includes('ultrasonic')) {
        const probe = stepForward(cx, cy, cd);
        if (probe.hit) cd = (cd + 3) % 4;
        else {
          cx = probe.x;
          cy = probe.y;
        }
      } else if (blk === 'FORWARD') {
        const mv = stepForward(cx, cy, cd);
        cx = mv.x;
        cy = mv.y;
        if (mv.hit) hits += 1;
      }
    }
    setRx(cx);
    setRy(cy);
    setDir(cd as 0 | 1 | 2 | 3);
    setSortedCount(sorted);
    setLog(`Executed ${blocks.length} block(s) → (${cx},${cy}) facing ${dirs[cd]}. Collisions prevented: ${hits}. Sorted: ${sorted}.`);
  };

  const togglePart = (id: string) => {
    setEquipped((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const summary = `Robot: ${equipped.length}/5 parts (${totalMass}g, ${totalPower.toFixed(1)}W) • Pos (${rx},${ry}) facing ${dirs[dir]} • Ultrasonic: ${distToObstacleCm} cm • Sorted: ${sortedCount}.`;

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(
          [
            { id: 'builder', label: '3D Builder', icon: 'construct-outline' },
            { id: 'control', label: 'Control Arena', icon: 'game-controller-outline' },
            { id: 'program', label: 'Block Code', icon: 'code-working-outline' },
            { id: 'missions', label: 'Missions', icon: 'flag-outline' },
            { id: 'learn', label: 'Learn Mode', icon: 'school-outline' },
          ] as const
        ).map((s) => (
          <Pressable
            key={s.id}
            onPress={() => setStation(s.id)}
            style={[styles.stationChip, station === s.id && styles.stationChipActive]}
            accessibilityRole="button"
          >
            <Ionicons name={s.icon} size={14} color={THEME.colors.textPrimary} />
            <Text style={styles.stationText}>{s.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>KAMUI DIMENSION • ROBOTICS ASSEMBLY WORKSHOP</Text>

        {station === 'builder' ? (
          <View style={styles.section}>
            <Text style={styles.highlightText}>
              Mass: {totalMass} g • Est. Power: {totalPower.toFixed(1)} W • Parts: {equipped.length}/5
            </Text>
            {PARTS_CATALOG.map((p) => {
              const active = equipped.includes(p.id);
              return (
                <Pressable
                  key={p.id}
                  onPress={() => togglePart(p.id)}
                  style={[styles.infoBox, active && styles.activeBox]}
                >
                  <Text style={styles.highlightText}>
                    {active ? '✓ ' : '+ '} {p.name} ({p.massG}g • {p.powerW}W)
                  </Text>
                  <Text style={styles.bodyText}>{p.desc}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {(station === 'control' || station === 'program') ? (
          <View style={styles.section}>
            <View style={styles.arenaBox}>
              <Svg width="100%" height={160} viewBox="0 0 260 160">
                {[0, 1, 2, 3, 4].map((x) => (
                  <Line key={`v-${x}`} x1={30 + x * 44} y1={14} x2={30 + x * 44} y2={146} stroke={THEME.colors.border} />
                ))}
                {[0, 1, 2, 3, 4].map((y) => (
                  <Line key={`h-${y}`} x1={30} y1={14 + y * 30} x2={206} y2={14 + y * 30} stroke={THEME.colors.border} />
                ))}
                {/* Obstacle */}
                <Rect x={18 + OBSTACLE_POS.x * 44} y={2 + OBSTACLE_POS.y * 30} width={24} height={24} rx={4} fill={THEME.colors.crimsonMuted} stroke={THEME.colors.crimsonGlow} strokeWidth={1.5} />
                <SvgText x={22 + OBSTACLE_POS.x * 44} y={18 + OBSTACLE_POS.y * 30} fill={THEME.colors.crimsonGlow} fontSize={8}>OBS</SvgText>
                {/* Goal */}
                <Circle cx={30 + GOAL_POS.x * 44} cy={14 + GOAL_POS.y * 30} r={10} fill={THEME.colors.successMuted} stroke={THEME.colors.success} strokeWidth={1.5} />
                <SvgText x={22 + GOAL_POS.x * 44} y={17 + GOAL_POS.y * 30} fill={THEME.colors.success} fontSize={8}>GOAL</SvgText>
                {/* Robot */}
                <Circle cx={30 + rx * 44} cy={14 + ry * 30} r={11} fill={THEME.colors.purpleMuted} stroke={THEME.colors.goldGlow} strokeWidth={2} />
                <SvgText x={26 + rx * 44} y={18 + ry * 30} fill={THEME.colors.textPrimary} fontSize={9}>{dirs[dir]}</SvgText>
              </Svg>
            </View>
            <Text style={styles.bodyText}>
              Ultrasonic Distance: {equipped.includes('ultrasonic') ? `${distToObstacleCm} cm` : 'Sensor Not Equipped'} • Speed: {speed}×
            </Text>
          </View>
        ) : null}

        {station === 'control' ? (
          <View style={styles.section}>
            <View style={styles.btnRow}>
              <SecondaryButton title="Left" onPress={() => handleManualMove('left')} style={{ flex: 1 }} />
              <PrimaryButton title="Forward" onPress={() => handleManualMove('fwd')} style={{ flex: 1 }} />
              <SecondaryButton title="Right" onPress={() => handleManualMove('right')} style={{ flex: 1 }} />
            </View>
            <View style={styles.btnRow}>
              <SecondaryButton title={`Speed: ${speed}×`} onPress={() => setSpeed((s) => (s >= 3 ? 1 : s + 1))} style={{ flex: 1 }} />
              <SecondaryButton title="Reset Arena" onPress={() => handleManualMove('reset')} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}

        {station === 'program' ? (
          <View style={styles.section}>
            <View style={styles.wrapRow}>
              {(['FORWARD', 'LEFT', 'RIGHT', 'AVOID_OBSTACLE', 'SORT_OBJECT'] as BlockType[]).map((b) => (
                <Pressable key={b} onPress={() => setBlocks((prev) => [...prev, b])} style={styles.miniChip}>
                  <Text style={styles.miniChipText}>+ {b}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.infoBox}>
              <Text style={styles.bodyText}>Program ({blocks.length}): {blocks.join(' → ') || 'Empty'}</Text>
            </View>
            <View style={styles.btnRow}>
              <PrimaryButton title="Run Program" onPress={handleRunProgram} style={{ flex: 1 }} />
              <SecondaryButton title="Clear" onPress={() => setBlocks([])} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}

        {station === 'missions' ? (
          <View style={styles.section}>
            <View style={styles.infoBox}>
              <Text style={styles.highlightText}>1. Goal Navigation (4,1) — {atGoal ? 'COMPLETED ✓' : 'IN PROGRESS'}</Text>
              <Text style={styles.bodyText}>Drive or program the robot to reach tile (4,1) without colliding with obstacle (2,2).</Text>
            </View>
            <View style={styles.infoBox}>
              <Text style={styles.highlightText}>2. Object Sorting — {sortedCount >= 1 ? `SORTED (${sortedCount}) ✓` : 'PENDING'}</Text>
              <Text style={styles.bodyText}>Equip the 2-DOF Servo Arm and execute a SORT_OBJECT block.</Text>
            </View>
            <View style={styles.infoBox}>
              <Text style={styles.highlightText}>3. Obstacle Avoidance — {equipped.includes('ultrasonic') ? 'SENSOR READY ✓' : 'EQUIP SENSOR'}</Text>
              <Text style={styles.bodyText}>Equip the Ultrasonic Sensor and run AVOID_OBSTACLE.</Text>
            </View>
          </View>
        ) : null}

        {station === 'learn' ? (
          <View style={styles.section}>
            <View style={styles.infoBox}>
              <Text style={styles.highlightText}>Closed-Loop Control Systems</Text>
              <Text style={styles.bodyText}>Sensors measure distance or line position → Controller compares against goal → Motors adjust speed and heading continuously.</Text>
            </View>
            <View style={styles.infoBox}>
              <Text style={styles.highlightText}>How Ultrasonic Sensors Work</Text>
              <Text style={styles.bodyText}>Emit a 40 kHz pulse and measure echo return time t. Distance = (speed of sound × t) / 2.</Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.highlightText}>{log}</Text>

        <View style={styles.btnRow}>
          <SecondaryButton
            title="Ask SHARINGAN AI"
            onPress={() => onUpdateAiContext(`Robotics: ${station}`, summary)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title="Save Robot"
            onPress={() =>
              onSaveReport(
                `robo-station-${station}`,
                'Robotics Assembly & Control',
                { equipped, rx, ry, dir, blocks },
                { totalMass, totalPower, distToObstacleCm, sortedCount },
                `${summary} ${log}`
              )
            }
            style={{ flex: 1 }}
          />
        </View>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  strip: { maxHeight: 40 },
  stationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  stationChipActive: { backgroundColor: THEME.colors.orangeMuted, borderColor: THEME.colors.orangeGlow },
  stationText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.orangeGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  section: { gap: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  arenaBox: {
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 4,
  },
  infoBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 4,
  },
  activeBox: {
    borderColor: THEME.colors.orangeGlow,
    backgroundColor: THEME.colors.orangeMuted,
  },
  bodyText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  highlightText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  btnRow: { flexDirection: 'row', gap: 8 },
});
