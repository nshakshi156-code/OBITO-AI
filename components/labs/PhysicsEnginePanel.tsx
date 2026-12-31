import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polyline, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  calcInclinedPlane,
  calcOhmsLaw,
  calcPendulum,
  calcSpring,
  calcWave,
  type GraphPoint,
} from '@/services/physics/physicsEngine';

type EngineExpId = 'pendulum' | 'spring' | 'incline' | 'ohms' | 'wave';

export interface PhysicsEnginePanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const EXP_META: Record<
  EngineExpId,
  {
    label: string;
    objective: string;
    equipment: string;
    principle: string;
    procedure: string;
    xLabel: string;
    yLabel: string;
  }
> = {
  pendulum: {
    label: 'Simple Pendulum',
    objective: 'Determine how string length L affects oscillation period T.',
    equipment: 'Pendulum bob & stand, Measuring ruler, Stopwatch',
    principle: 'T = 2π√(L/g) (Small-angle harmonic motion)',
    procedure: 'Set length L, observe period T, and inspect the T vs L curve.',
    xLabel: 'Length L (m)',
    yLabel: 'Period T (s)',
  },
  spring: {
    label: 'Spring & Mass',
    objective: 'Verify Hooke Law force magnitude and spring potential energy.',
    equipment: 'Helical spring, Mass hanger, Ruler',
    principle: 'F = -kx, U = ½kx², T = 2π√(m/k)',
    procedure: 'Adjust spring constant k and extension x; inspect F vs x.',
    xLabel: 'Extension x (m)',
    yLabel: 'Force |F| (N)',
  },
  incline: {
    label: 'Inclined Plane',
    objective: 'Measure acceleration down a ramp against friction.',
    equipment: 'Inclined plane, Block mass, Protractor',
    principle: 'a = max(0, g(sin θ - μ cos θ))',
    procedure: 'Adjust ramp angle θ and friction μ to observe when motion begins.',
    xLabel: 'Angle θ (°)',
    yLabel: 'Accel a (m/s²)',
  },
  ohms: {
    label: "Ohm's Law",
    objective: 'Verify linear V–I relationship across a constant resistor.',
    equipment: 'DC Battery, Resistor, Voltmeter, Ammeter',
    principle: 'V = IR, P = VI',
    procedure: 'Adjust V and R; verify slope of V vs I equals R.',
    xLabel: 'Current I (mA)',
    yLabel: 'Voltage V (V)',
  },
  wave: {
    label: 'Wave Speed',
    objective: 'Connect frequency f and wavelength λ to wave speed v.',
    equipment: 'Signal generator, Wave tank model',
    principle: 'v = fλ, T = 1/f',
    procedure: 'Tune f and λ; observe spatial sine profile over one wavelength.',
    xLabel: 'Position x (m)',
    yLabel: 'Disp. y',
  },
};

function LabeledCurveChart({
  points,
  xLabel,
  yLabel,
}: {
  points: GraphPoint[];
  xLabel: string;
  yLabel: string;
}) {
  const polyline = useMemo(() => {
    if (points.length === 0) return '';
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1e-3, maxX - minX);
    const spanY = Math.max(1e-3, maxY - minY);
    return points
      .map((p) => {
        const sx = 34 + ((p.x - minX) / spanX) * 228;
        const sy = 104 - ((p.y - minY) / spanY) * 80;
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');
  }, [points]);

  return (
    <View style={styles.chartWrap}>
      <Svg width="100%" height={128} viewBox="0 0 280 128">
        <Line x1={34} y1={18} x2={34} y2={104} stroke={THEME.colors.borderStrong} strokeWidth={1.2} />
        <Line x1={34} y1={104} x2={266} y2={104} stroke={THEME.colors.borderStrong} strokeWidth={1.2} />
        {polyline ? (
          <Polyline points={polyline} fill="none" stroke={THEME.colors.crimsonGlow} strokeWidth={2.2} />
        ) : null}
        <SvgText x={6} y={14} fill={THEME.colors.textMuted} fontSize={9}>{yLabel}</SvgText>
        <SvgText x={118} y={122} fill={THEME.colors.textMuted} fontSize={9}>{xLabel}</SvgText>
      </Svg>
    </View>
  );
}

export function PhysicsEnginePanel({
  onSaveReport,
  onUpdateAiContext,
}: PhysicsEnginePanelProps) {
  const [expId, setExpId] = useState<EngineExpId>('pendulum');
  const [lengthM, setLengthM] = useState(2.0);
  const [kNm, setKNm] = useState(30);
  const [extM, setExtM] = useState(0.2);
  const [angleDeg, setAngleDeg] = useState(30);
  const [mu, setMu] = useState(0.2);
  const [voltageV, setVoltageV] = useState(12);
  const [resOhm, setResOhm] = useState(300);
  const [freqHz, setFreqHz] = useState(4);
  const [lambdaM, setLambdaM] = useState(2.5);

  const meta = EXP_META[expId];

  const computed = useMemo(() => {
    if (expId === 'pendulum') {
      const r = calcPendulum(lengthM, 9.81);
      if (!r.valid) return { summary: r.error, assumptions: '', curve: [] as GraphPoint[] };
      return {
        summary: `T = ${r.periodS.toFixed(3)} s • f = ${r.frequencyHz.toFixed(3)} Hz • ω = ${r.omegaRadS.toFixed(2)} rad/s`,
        assumptions: r.assumptions,
        curve: r.curve,
      };
    }
    if (expId === 'spring') {
      const r = calcSpring(kNm, 1.0, extM);
      if (!r.valid) return { summary: r.error, assumptions: '', curve: [] as GraphPoint[] };
      return {
        summary: `F = ${r.forceN.toFixed(2)} N • U = ${r.potentialEnergyJ.toFixed(2)} J • T(m=1kg) = ${r.periodS.toFixed(2)} s`,
        assumptions: r.assumptions,
        curve: r.curve,
      };
    }
    if (expId === 'incline') {
      const r = calcInclinedPlane(10, angleDeg, mu, 9.81);
      if (!r.valid) return { summary: r.error, assumptions: '', curve: [] as GraphPoint[] };
      const curve: GraphPoint[] = [15, 25, 35, 45, 55, 65].map((ang) => {
        const pt = calcInclinedPlane(10, ang, mu, 9.81);
        return { x: ang, y: pt.valid ? Number(pt.netAccelMs2.toFixed(2)) : 0 };
      });
      return {
        summary: `F∥ = ${r.parallelForceN.toFixed(1)} N • f_max = ${r.maxFrictionN.toFixed(1)} N • a = ${r.netAccelMs2.toFixed(2)} m/s²`,
        assumptions: r.assumptions,
        curve,
      };
    }
    if (expId === 'ohms') {
      const r = calcOhmsLaw(voltageV, resOhm);
      if (!r.valid) return { summary: r.error, assumptions: '', curve: [] as GraphPoint[] };
      return {
        summary: `I = ${r.currentMa.toFixed(2)} mA (${r.currentA.toFixed(4)} A) • P = ${r.powerW.toFixed(3)} W`,
        assumptions: r.assumptions,
        curve: r.curve,
      };
    }
    const r = calcWave(freqHz, lambdaM);
    if (!r.valid) return { summary: r.error, assumptions: '', curve: [] as GraphPoint[] };
    return {
      summary: `v = ${r.speedMs.toFixed(2)} m/s • T = ${r.periodS.toFixed(3)} s`,
      assumptions: r.assumptions,
      curve: r.curve,
    };
  }, [angleDeg, expId, extM, freqHz, kNm, lambdaM, lengthM, mu, resOhm, voltageV]);

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 3 • VALIDATED PHYSICS EXPERIMENT ENGINE</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(Object.keys(EXP_META) as EngineExpId[]).map((id) => (
          <Pressable
            key={id}
            onPress={() => setExpId(id)}
            style={[styles.chip, expId === id && styles.chipActive]}
            accessibilityRole="button"
          >
            <Text style={styles.chipText}>{EXP_META[id].label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.infoBox}>
        <Text style={styles.title}>{meta.label}</Text>
        <Text style={styles.body}>Objective: {meta.objective}</Text>
        <Text style={styles.body}>Equipment: {meta.equipment}</Text>
        <Text style={styles.principle}>Principle: {meta.principle}</Text>
        <Text style={styles.body}>Procedure: {meta.procedure}</Text>
      </View>

      <LabeledCurveChart points={computed.curve} xLabel={meta.xLabel} yLabel={meta.yLabel} />

      {/* Adjustable Parameters */}
      {expId === 'pendulum' ? (
        <View style={styles.row}>
          <SecondaryButton title={`L: ${lengthM.toFixed(1)} m (−)`} onPress={() => setLengthM((v) => Math.max(0.5, Number((v - 0.5).toFixed(1))))} style={{ flex: 1 }} />
          <SecondaryButton title={`L: ${lengthM.toFixed(1)} m (+)`} onPress={() => setLengthM((v) => Math.min(4.0, Number((v + 0.5).toFixed(1))))} style={{ flex: 1 }} />
        </View>
      ) : null}
      {expId === 'spring' ? (
        <View style={styles.row}>
          <SecondaryButton title={`k: ${kNm} N/m (+)`} onPress={() => setKNm((v) => (v >= 80 ? 15 : v + 10))} style={{ flex: 1 }} />
          <SecondaryButton title={`x: ${extM.toFixed(1)} m (+)`} onPress={() => setExtM((v) => (v >= 0.6 ? 0.1 : Number((v + 0.1).toFixed(1))))} style={{ flex: 1 }} />
        </View>
      ) : null}
      {expId === 'incline' ? (
        <View style={styles.row}>
          <SecondaryButton title={`θ: ${angleDeg}° (+)`} onPress={() => setAngleDeg((v) => (v >= 65 ? 15 : v + 5))} style={{ flex: 1 }} />
          <SecondaryButton title={`μ: ${mu.toFixed(1)} (+)`} onPress={() => setMu((v) => (v >= 0.8 ? 0 : Number((v + 0.1).toFixed(1))))} style={{ flex: 1 }} />
        </View>
      ) : null}
      {expId === 'ohms' ? (
        <View style={styles.row}>
          <SecondaryButton title={`V: ${voltageV} V (+)`} onPress={() => setVoltageV((v) => (v >= 24 ? 3 : v + 3))} style={{ flex: 1 }} />
          <SecondaryButton title={`R: ${resOhm} Ω (+)`} onPress={() => setResOhm((v) => (v >= 1000 ? 100 : v + 100))} style={{ flex: 1 }} />
        </View>
      ) : null}
      {expId === 'wave' ? (
        <View style={styles.row}>
          <SecondaryButton title={`f: ${freqHz} Hz (+)`} onPress={() => setFreqHz((v) => (v >= 10 ? 1 : v + 1))} style={{ flex: 1 }} />
          <SecondaryButton title={`λ: ${lambdaM.toFixed(1)} m (+)`} onPress={() => setLambdaM((v) => (v >= 5 ? 1 : Number((v + 0.5).toFixed(1))))} style={{ flex: 1 }} />
        </View>
      ) : null}

      <Text style={styles.resultText}>{computed.summary}</Text>
      <Text style={styles.assumpText}>Assumptions: {computed.assumptions}</Text>

      <View style={styles.row}>
        <SecondaryButton
          title="Ask SHARINGAN AI"
          onPress={() =>
            onUpdateAiContext(
              `Physics Engine: ${meta.label}`,
              `${meta.principle}. Current result: ${computed.summary}. Explain variables & common mistakes.`
            )
          }
          icon={<Ionicons name="sparkles-outline" size={14} color={THEME.colors.textPrimary} />}
          style={{ flex: 1 }}
        />
        <PrimaryButton
          title="Save Experiment"
          onPress={() =>
            onSaveReport(
              `engine-${expId}`,
              `Physics Engine: ${meta.label}`,
              { expId, lengthM, kNm, extM, angleDeg, mu, voltageV, resOhm, freqHz, lambdaM },
              { summary: computed.summary, graph: computed.curve },
              `${meta.objective} Result: ${computed.summary}. Assumptions: ${computed.assumptions}`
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
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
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
  chipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  infoBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 4,
  },
  title: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  body: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  principle: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  chartWrap: {
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 4,
  },
  row: { flexDirection: 'row', gap: 8 },
  resultText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  assumpText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
});
