import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { PhysicsEnginePanel } from '@/components/labs/PhysicsEnginePanel';
import { PhysicsStationsPanel } from '@/components/labs/PhysicsStationsPanel';
import { THEME } from '@/constants/theme';
import {
  DifficultyLevel,
  PhysicsExperimentId,
  PhysicsSimulationResult,
  trainingGroundService,
} from '@/services/api/trainingGroundService';

export interface PhysicsLabViewProps {
  levelFilter: DifficultyLevel | 'all';
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (experimentName: string, summary: string) => void;
}

interface ExperimentMeta {
  id: PhysicsExperimentId;
  title: string;
  level: DifficultyLevel;
  prereq: string;
  params: { key: string; label: string; defaultVal: number; step: number; min: number; max: number; unit: string }[];
}

const PHYSICS_EXPERIMENTS: ExperimentMeta[] = [
  {
    id: 'newtons_laws',
    title: "Newton's Laws",
    level: 'beginner',
    prereq: 'Basic kinematics & mass',
    params: [
      { key: 'force', label: 'Net Force', defaultVal: 50, step: 10, min: 0, max: 500, unit: 'N' },
      { key: 'mass', label: 'Mass', defaultVal: 10, step: 2, min: 1, max: 100, unit: 'kg' },
    ],
  },
  {
    id: 'projectile_motion',
    title: 'Projectile Motion',
    level: 'intermediate',
    prereq: 'Trigonometry (sin/cos) & gravity',
    params: [
      { key: 'velocity', label: 'Launch Speed', defaultVal: 30, step: 5, min: 5, max: 100, unit: 'm/s' },
      { key: 'angle', label: 'Launch Angle', defaultVal: 45, step: 5, min: 10, max: 85, unit: '°' },
    ],
  },
  {
    id: 'gravity',
    title: 'Gravity & Free Fall',
    level: 'beginner',
    prereq: 'Basic algebra',
    params: [
      { key: 'height', label: 'Drop Height', defaultVal: 100, step: 20, min: 10, max: 500, unit: 'm' },
      { key: 'gravity', label: 'Gravity (g)', defaultVal: 9.81, step: 1, min: 1.6, max: 25, unit: 'm/s²' },
    ],
  },
  {
    id: 'friction',
    title: 'Friction',
    level: 'beginner',
    prereq: "Newton's 2nd Law",
    params: [
      { key: 'force', label: 'Applied Force', defaultVal: 40, step: 5, min: 0, max: 200, unit: 'N' },
      { key: 'mass', label: 'Mass', defaultVal: 10, step: 2, min: 1, max: 50, unit: 'kg' },
      { key: 'mu', label: 'Friction Coeff (μ)', defaultVal: 0.3, step: 0.1, min: 0, max: 1.2, unit: '' },
    ],
  },
  {
    id: 'work_energy',
    title: 'Work & Energy',
    level: 'beginner',
    prereq: 'Speed & height concepts',
    params: [
      { key: 'mass', label: 'Mass', defaultVal: 5, step: 1, min: 1, max: 50, unit: 'kg' },
      { key: 'velocity', label: 'Velocity', defaultVal: 12, step: 2, min: 0, max: 50, unit: 'm/s' },
      { key: 'height', label: 'Height', defaultVal: 10, step: 2, min: 0, max: 100, unit: 'm' },
    ],
  },
  {
    id: 'simple_machines',
    title: 'Simple Machines (Lever)',
    level: 'beginner',
    prereq: 'Torque / lever arm basics',
    params: [
      { key: 'effortArm', label: 'Effort Arm', defaultVal: 4, step: 0.5, min: 0.5, max: 10, unit: 'm' },
      { key: 'loadArm', label: 'Load Arm', defaultVal: 1, step: 0.5, min: 0.5, max: 5, unit: 'm' },
      { key: 'load', label: 'Load Force', defaultVal: 200, step: 25, min: 25, max: 1000, unit: 'N' },
    ],
  },
  {
    id: 'wave_motion',
    title: 'Wave Motion',
    level: 'intermediate',
    prereq: 'Trigonometric sine waves',
    params: [
      { key: 'amplitude', label: 'Amplitude', defaultVal: 2, step: 0.5, min: 0.5, max: 5, unit: 'm' },
      { key: 'frequency', label: 'Frequency', defaultVal: 2, step: 0.5, min: 0.5, max: 10, unit: 'Hz' },
      { key: 'wavelength', label: 'Wavelength', defaultVal: 4, step: 0.5, min: 1, max: 10, unit: 'm' },
    ],
  },
  {
    id: 'optics_lenses',
    title: 'Optics & Lenses',
    level: 'intermediate',
    prereq: 'Lens formula 1/f = 1/v - 1/u',
    params: [
      { key: 'focalLength', label: 'Focal Length (f)', defaultVal: 15, step: 5, min: 5, max: 50, unit: 'cm' },
      { key: 'objectDistance', label: 'Object Dist (|u|)', defaultVal: 30, step: 5, min: 5, max: 100, unit: 'cm' },
    ],
  },
  {
    id: 'reflection_refraction',
    title: 'Reflection & Refraction',
    level: 'intermediate',
    prereq: "Snell's Law",
    params: [
      { key: 'angle', label: 'Incident Angle', defaultVal: 30, step: 5, min: 5, max: 85, unit: '°' },
      { key: 'n1', label: 'Medium 1 (n1)', defaultVal: 1.0, step: 0.1, min: 1.0, max: 2.5, unit: '' },
      { key: 'n2', label: 'Medium 2 (n2)', defaultVal: 1.5, step: 0.1, min: 1.0, max: 2.5, unit: '' },
    ],
  },
  {
    id: 'electric_circuits',
    title: "Ohm's Law Circuit",
    level: 'beginner',
    prereq: 'Voltage & resistance basics',
    params: [
      { key: 'voltage', label: 'Voltage', defaultVal: 12, step: 3, min: 1, max: 48, unit: 'V' },
      { key: 'resistance', label: 'Resistance', defaultVal: 100, step: 20, min: 10, max: 1000, unit: 'Ω' },
    ],
  },
  {
    id: 'magnetism',
    title: 'Magnetic Field (Wire)',
    level: 'advanced',
    prereq: 'Ampere / Biot-Savart Law',
    params: [
      { key: 'current', label: 'Current', defaultVal: 5, step: 1, min: 1, max: 30, unit: 'A' },
      { key: 'radius', label: 'Distance (r)', defaultVal: 0.05, step: 0.01, min: 0.01, max: 0.2, unit: 'm' },
    ],
  },
  {
    id: 'em_induction',
    title: 'Electromagnetic Induction',
    level: 'advanced',
    prereq: "Faraday's Law of Induction",
    params: [
      { key: 'turns', label: 'Coil Turns (N)', defaultVal: 100, step: 20, min: 10, max: 500, unit: '' },
      { key: 'fluxRate', label: 'Flux Rate (dΦ/dt)', defaultVal: 0.05, step: 0.01, min: 0.01, max: 0.5, unit: 'Wb/s' },
    ],
  },
];

export function PhysicsLabView({
  levelFilter,
  onSaveReport,
  onUpdateAiContext,
}: PhysicsLabViewProps) {
  const visibleExps =
    levelFilter === 'all'
      ? PHYSICS_EXPERIMENTS
      : PHYSICS_EXPERIMENTS.filter((e) => e.level === levelFilter);
  const [selectedId, setSelectedId] = useState<PhysicsExperimentId>(
    visibleExps[0]?.id ?? 'projectile_motion'
  );
  const activeExp = PHYSICS_EXPERIMENTS.find((e) => e.id === selectedId) ?? PHYSICS_EXPERIMENTS[0];

  const [params, setParams] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const p of activeExp.params) init[p.key] = p.defaultVal;
    return init;
  });
  const [result, setResult] = useState<PhysicsSimulationResult | null>(null);
  const [running, setRunning] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const selectExperiment = (exp: ExperimentMeta) => {
    setSelectedId(exp.id);
    const nextParams: Record<string, number> = {};
    for (const p of exp.params) nextParams[p.key] = p.defaultVal;
    setParams(nextParams);
    setResult(null);
    setErrorText(null);
  };

  const handleRun = async () => {
    setRunning(true);
    setErrorText(null);
    try {
      const res = await trainingGroundService.runPhysics(activeExp.id, params);
      setResult(res);
      onUpdateAiContext(activeExp.title, res.summary);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Physics simulation failed.');
    } finally {
      setRunning(false);
    }
  };

  const svgPoints = useMemo(() => {
    if (!result || result.series.length === 0) return '';
    const xs = result.series.map((p) => p.x);
    const ys = result.series.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1e-3, maxX - minX);
    const spanY = Math.max(1e-3, maxY - minY);

    return result.series
      .map((p) => {
        const sx = 24 + ((p.x - minX) / spanX) * 252;
        const sy = 128 - ((p.y - minY) / spanY) * 102;
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');
  }, [result]);

  return (
    <View style={styles.container}>
      <PhysicsEnginePanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <PhysicsStationsPanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {visibleExps.map((exp) => (
          <Pressable
            key={exp.id}
            onPress={() => selectExperiment(exp)}
            style={[styles.expChip, exp.id === activeExp.id && styles.expChipActive]}
          >
            <Text style={styles.expChipText}>{exp.title}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <GlassCard style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>{activeExp.title}</Text>
          <Text style={styles.levelBadge}>{activeExp.level.toUpperCase()}</Text>
        </View>
        <Text style={styles.prereq}>Prerequisites: {activeExp.prereq}</Text>

        {/* Parameter Controls */}
        {activeExp.params.map((p) => {
          const val = params[p.key] ?? p.defaultVal;
          return (
            <View key={p.key} style={styles.paramRow}>
              <Text style={styles.paramLabel}>
                {p.label}: {Number(val.toFixed(2))} {p.unit}
              </Text>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() =>
                    setParams((prev) => ({
                      ...prev,
                      [p.key]: Math.max(p.min, Number((val - p.step).toFixed(2))),
                    }))
                  }
                  style={styles.stepBtn}
                >
                  <Ionicons name="remove" size={16} color={THEME.colors.textPrimary} />
                </Pressable>
                <Pressable
                  onPress={() =>
                    setParams((prev) => ({
                      ...prev,
                      [p.key]: Math.min(p.max, Number((val + p.step).toFixed(2))),
                    }))
                  }
                  style={styles.stepBtn}
                >
                  <Ionicons name="add" size={16} color={THEME.colors.textPrimary} />
                </Pressable>
              </View>
            </View>
          );
        })}

        {errorText ? <ErrorMessage message={errorText} /> : null}

        <View style={styles.btnRow}>
          <PrimaryButton
            title={running ? 'Simulating...' : 'Run Simulation'}
            onPress={() => void handleRun()}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title="Reset"
            onPress={() => selectExperiment(activeExp)}
          />
        </View>
      </GlassCard>

      {result ? (
        <GlassCard style={styles.card}>
          <Text style={styles.sectionTag}>LIVE GRAPH & INSTRUMENTS</Text>
          <View style={styles.graphBox}>
            <Svg width="100%" height={150} viewBox="0 0 300 150">
              <Line x1={24} y1={130} x2={284} y2={130} stroke={THEME.colors.borderStrong} strokeWidth={1.5} />
              <Line x1={24} y1={16} x2={24} y2={130} stroke={THEME.colors.borderStrong} strokeWidth={1.5} />
              {svgPoints ? (
                <Polyline
                  points={svgPoints}
                  fill="none"
                  stroke={THEME.colors.crimsonGlow}
                  strokeWidth={2.5}
                />
              ) : null}
              {result.series[0] ? (
                <Circle cx={24} cy={128} r={3.5} fill={THEME.colors.purpleGlow} />
              ) : null}
              <SvgText x={125} y={145} fill={THEME.colors.textMuted} fontSize={9}>
                {activeExp.title} Output Curve
              </SvgText>
            </Svg>
          </View>

          <View style={styles.metricsRow}>
            {result.metrics.map((m) => (
              <View key={m.label} style={styles.metricBox}>
                <Text style={styles.metricVal}>
                  {m.value} {m.unit}
                </Text>
                <Text style={styles.metricLbl}>{m.label}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.summaryText}>{result.summary}</Text>

          <SecondaryButton
            title="Save Experiment Report to My Lab Projects"
            onPress={() =>
              onSaveReport(
                activeExp.id,
                `Physics: ${activeExp.title}`,
                params,
                result as unknown as Record<string, unknown>,
                result.summary
              )
            }
          />
        </GlassCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  strip: { maxHeight: 42 },
  expChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  expChipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  expChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  card: { padding: 14, gap: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  levelBadge: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  prereq: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  paramRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  paramLabel: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.bodyMedium, fontSize: THEME.fontSizes.xs },
  stepper: { flexDirection: 'row', gap: 6 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnRow: { flexDirection: 'row', gap: 8 },
  sectionTag: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  graphBox: {
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    padding: 6,
  },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    alignItems: 'center',
  },
  metricVal: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm, textAlign: 'center' },
  metricLbl: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, textAlign: 'center', marginTop: 2 },
  summaryText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
});
