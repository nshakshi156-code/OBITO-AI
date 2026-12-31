import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { RoboticsEnginePanel } from '@/components/labs/RoboticsEnginePanel';
import { RoboticsStationsPanel } from '@/components/labs/RoboticsStationsPanel';
import { THEME } from '@/constants/theme';
import { RoboticsSimulationResult, trainingGroundService } from '@/services/api/trainingGroundService';

export interface RoboticsLabViewProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const ROBOT_PARTS = [
  '2WD Chassis',
  'Left & Right DC Motors',
  'Ultrasonic Distance Sensor',
  'IR Line-Following Array',
  '2-DOF Servo Arm',
  'Virtual Arduino UNO Controller',
];

export function RoboticsLabView({
  onSaveReport,
  onUpdateAiContext,
}: RoboticsLabViewProps) {
  const [installedParts, setInstalledParts] = useState<string[]>(ROBOT_PARTS);
  const [leftSpeed, setLeftSpeed] = useState(70);
  const [rightSpeed, setRightSpeed] = useState(70);
  const [servoAngle, setServoAngle] = useState(90);
  const [obstacleDist, setObstacleDist] = useState(20);
  const [lineFollow, setLineFollow] = useState(true);
  const [avoidObstacle, setAvoidObstacle] = useState(true);

  // Microcontroller GPIO virtual pins
  const [pin13Led, setPin13Led] = useState(true);
  const [pin2Button, setPin2Button] = useState(false);
  const [analogA0, setAnalogA0] = useState(512);

  const [simResult, setSimResult] = useState<RoboticsSimulationResult | null>(null);
  const [running, setRunning] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const togglePart = (part: string) => {
    setInstalledParts((prev) =>
      prev.includes(part) ? prev.filter((p) => p !== part) : [...prev, part]
    );
  };

  const handleRun = async () => {
    setRunning(true);
    setErrorText(null);
    try {
      const res = await trainingGroundService.simulateRobotics({
        leftMotorSpeed: leftSpeed,
        rightMotorSpeed: rightSpeed,
        servoAngle,
        obstacleDistanceCm: obstacleDist,
        lineFollowMode: lineFollow,
        avoidObstacleMode: avoidObstacle,
      });
      setSimResult(res);
      onUpdateAiContext(
        'Robotics & Microcontroller Lab',
        `Parts=${installedParts.length}, Motors=(${leftSpeed}%,${rightSpeed}%), Actions=${res.actionsTaken.join(' ')}`
      );
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Robotics simulation failed.');
    } finally {
      setRunning(false);
    }
  };

  const pathPoints = simResult
    ? simResult.trajectory.map((pt) => `${pt.x},${pt.y}`).join(' ')
    : '30,110 150,110';
  const lastPt = simResult?.trajectory[simResult.trajectory.length - 1] ?? {
    x: 30,
    y: 110,
    headingDeg: 0,
  };

  return (
    <View style={styles.container}>
      <RoboticsEnginePanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <RoboticsStationsPanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>ROBOT ASSEMBLY & BEHAVIOR PROGRAMMING</Text>
        <View style={styles.wrapRow}>
          {ROBOT_PARTS.map((part) => {
            const active = installedParts.includes(part);
            return (
              <Pressable
                key={part}
                onPress={() => togglePart(part)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={styles.chipText}>{active ? '✓ ' : '+ '}{part}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.rowBetween}>
          <Text style={styles.paramText}>Left Motor: {leftSpeed}% | Right Motor: {rightSpeed}%</Text>
          <View style={styles.ctrlRow}>
            <Pressable onPress={() => setLeftSpeed((v) => Math.max(-100, v - 20))} style={styles.miniBtn}>
              <Text style={styles.miniText}>L-</Text>
            </Pressable>
            <Pressable onPress={() => setLeftSpeed((v) => Math.min(100, v + 20))} style={styles.miniBtn}>
              <Text style={styles.miniText}>L+</Text>
            </Pressable>
            <Pressable onPress={() => setRightSpeed((v) => Math.max(-100, v - 20))} style={styles.miniBtn}>
              <Text style={styles.miniText}>R-</Text>
            </Pressable>
            <Pressable onPress={() => setRightSpeed((v) => Math.min(100, v + 20))} style={styles.miniBtn}>
              <Text style={styles.miniText}>R+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.rowBetween}>
          <Text style={styles.paramText}>
            Servo Arm: {servoAngle}° | Obstacle: {obstacleDist} cm
          </Text>
          <View style={styles.ctrlRow}>
            <Pressable onPress={() => setServoAngle((a) => (a + 30) % 181)} style={styles.miniBtn}>
              <Text style={styles.miniText}>Servo +30°</Text>
            </Pressable>
            <Pressable onPress={() => setObstacleDist((d) => (d === 20 ? 80 : 20))} style={styles.miniBtn}>
              <Text style={styles.miniText}>Toggle Obstacle</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.wrapRow}>
          <Pressable
            onPress={() => setLineFollow((v) => !v)}
            style={[styles.chip, lineFollow && styles.chipActive]}
          >
            <Text style={styles.chipText}>Line-Following: {lineFollow ? 'ON' : 'OFF'}</Text>
          </Pressable>
          <Pressable
            onPress={() => setAvoidObstacle((v) => !v)}
            style={[styles.chip, avoidObstacle && styles.chipActive]}
          >
            <Text style={styles.chipText}>Obstacle Avoidance: {avoidObstacle ? 'ON' : 'OFF'}</Text>
          </Pressable>
        </View>

        {errorText ? <ErrorMessage message={errorText} /> : null}
        <PrimaryButton
          title={running ? 'Running Kinematics...' : 'Run Robot Simulation'}
          onPress={() => void handleRun()}
        />
      </GlassCard>

      {/* 2D Robot Testing Arena */}
      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>2D ROBOTICS TESTING ARENA</Text>
        <View style={styles.arena}>
          <Svg width="100%" height={180} viewBox="0 0 300 200">
            <Line x1={20} y1={110} x2={280} y2={110} stroke={THEME.colors.borderStrong} strokeDasharray="5 5" strokeWidth={2} />
            {obstacleDist < 30 ? (
              <Rect x={145} y={88} width={22} height={44} rx={4} fill={THEME.colors.crimsonMuted} stroke={THEME.colors.crimsonGlow} strokeWidth={1.5} />
            ) : null}
            <Polyline points={pathPoints} fill="none" stroke={THEME.colors.purpleGlow} strokeWidth={2.5} />
            <Circle cx={lastPt.x} cy={lastPt.y} r={11} fill={THEME.colors.crimson} stroke={THEME.colors.gold} strokeWidth={2} />
            <SvgText x={lastPt.x} y={lastPt.y - 16} textAnchor="middle" fill={THEME.colors.textPrimary} fontSize={9}>
              {Math.round(lastPt.headingDeg)}°
            </SvgText>
          </Svg>
        </View>
        {simResult ? (
          <View style={{ gap: 4 }}>
            <Text style={styles.paramText}>
              Sensor: Ultrasonic {simResult.sensorReadings.ultrasonicCm} cm • Line {simResult.sensorReadings.lineSensor} • Servo {simResult.sensorReadings.servoDeg}°
            </Text>
            {simResult.actionsTaken.map((a) => (
              <Text key={a} style={styles.actionLine}>• {a}</Text>
            ))}
          </View>
        ) : null}
      </GlassCard>

      {/* Virtual Microcontroller GPIO Simulator */}
      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>ARDUINO-STYLE VIRTUAL MICROCONTROLLER (GPIO SIMULATOR)</Text>
        <Text style={styles.noteText}>
          Educational virtual GPIO simulation (no physical USB hardware required).
        </Text>
        <View style={styles.wrapRow}>
          <Pressable
            onPress={() => setPin13Led((v) => !v)}
            style={[styles.chip, pin13Led && styles.chipCrimson]}
          >
            <Text style={styles.chipText}>D13 LED: {pin13Led ? 'HIGH (5V)' : 'LOW (0V)'}</Text>
          </Pressable>
          <Pressable
            onPress={() => setPin2Button((v) => !v)}
            style={[styles.chip, pin2Button && styles.chipActive]}
          >
            <Text style={styles.chipText}>D2 Switch: {pin2Button ? 'PRESSED' : 'RELEASED'}</Text>
          </Pressable>
          <Pressable
            onPress={() => setAnalogA0((v) => (v + 256) % 1024)}
            style={styles.chip}
          >
            <Text style={styles.chipText}>
              A0 Analog: {analogA0} ({((analogA0 / 1023) * 5).toFixed(2)}V)
            </Text>
          </Pressable>
        </View>
        <SecondaryButton
          title="Save Robot Design to My Lab Projects"
          onPress={() =>
            onSaveReport(
              'robotics-bot',
              `Robotics: ${lineFollow ? 'Line Follower' : 'Manual Bot'}`,
              { installedParts, leftSpeed, rightSpeed, servoAngle, pin13Led, analogA0 },
              (simResult ?? {}) as Record<string, unknown>,
              `Robot with ${installedParts.length} components, Servo ${servoAngle}°, A0=${analogA0}.`
            )
          }
        />
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 0.8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  chipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  chipCrimson: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: 11 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  paramText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  ctrlRow: { flexDirection: 'row', gap: 4 },
  miniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  arena: {
    borderRadius: 14,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 4,
  },
  actionLine: { color: THEME.colors.gold, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  noteText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
});
