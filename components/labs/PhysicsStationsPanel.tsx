import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

export type PhysicsStationId = 'mechanics' | 'electricity' | 'optics' | 'waves';

export interface PhysicsStationsPanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (experimentName: string, summary: string) => void;
}

const STATIONS: { id: PhysicsStationId; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'mechanics', label: 'Mechanics Lab', icon: 'planet-outline' },
  { id: 'electricity', label: 'Electricity Lab', icon: 'flash-outline' },
  { id: 'optics', label: 'Optics Lab', icon: 'sunny-outline' },
  { id: 'waves', label: 'Waves Lab', icon: 'pulse-outline' },
];

function StepperRow({
  label,
  value,
  unit,
  onMinus,
  onPlus,
}: {
  label: string;
  value: string;
  unit: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <View style={styles.paramRow}>
      <Text style={styles.paramLabel}>
        {label}: {value} {unit}
      </Text>
      <View style={styles.stepper}>
        <Pressable onPress={onMinus} style={styles.stepBtn} accessibilityLabel={`Decrease ${label}`}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Pressable onPress={onPlus} style={styles.stepBtn} accessibilityLabel={`Increase ${label}`}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function PhysicsStationsPanel({
  onSaveReport,
  onUpdateAiContext,
}: PhysicsStationsPanelProps) {
  const { shouldAnimate } = useMotionPreferences();
  const [station, setStation] = useState<PhysicsStationId>('mechanics');
  const [running, setRunning] = useState(false);
  const [simTime, setSimTime] = useState(0);

  // Mechanics: Pendulum
  const [lengthM, setLengthM] = useState(2.0);
  const [gravity, setGravity] = useState(9.81);
  const [initAngleDeg, setInitAngleDeg] = useState(30);

  // Electricity: Series / Parallel Circuit
  const [voltage, setVoltage] = useState(12);
  const [r1, setR1] = useState(100);
  const [r2, setR2] = useState(200);
  const [circuitMode, setCircuitMode] = useState<'series' | 'parallel'>('series');

  // Optics: Snell's Law Refraction
  const [incidentDeg, setIncidentDeg] = useState(35);
  const [n1, setN1] = useState(1.0);
  const [n2, setN2] = useState(1.5);

  // Waves: Interference
  const [freqHz, setFreqHz] = useState(2.0);
  const [amplitude, setAmplitude] = useState(1.0);
  const [phaseDeg, setPhaseDeg] = useState(0);

  useEffect(() => {
    if (!running || !shouldAnimate) return;
    const interval = setInterval(() => {
      setSimTime((t) => Number((t + 0.06).toFixed(3)));
    }, 60);
    return () => clearInterval(interval);
  }, [running, shouldAnimate]);

  // --- Real Physics Calculations ---
  const omega = Math.sqrt(gravity / Math.max(0.2, lengthM));
  const periodS = 2 * Math.PI * Math.sqrt(Math.max(0.2, lengthM) / gravity);
  const thetaRad = ((initAngleDeg * Math.PI) / 180) * Math.cos(omega * simTime);
  const pivotX = 140;
  const pivotY = 18;
  const armPx = 42 + Math.min(72, lengthM * 18);
  const bobX = pivotX + Math.sin(thetaRad) * armPx;
  const bobY = pivotY + Math.cos(thetaRad) * armPx;

  const rEq = circuitMode === 'series' ? r1 + r2 : (r1 * r2) / Math.max(1, r1 + r2);
  const currentA = voltage / Math.max(1, rEq);
  const powerW = voltage * currentA;
  const electronPhase = (simTime * Math.min(4, Math.max(0.4, currentA * 8))) % 1;

  const incRad = (incidentDeg * Math.PI) / 180;
  const sinTheta2 = (n1 / Math.max(0.5, n2)) * Math.sin(incRad);
  const isTIR = Math.abs(sinTheta2) > 1;
  const refractedRad = isTIR ? 0 : Math.asin(sinTheta2);
  const refractedDeg = isTIR ? null : (refractedRad * 180) / Math.PI;
  const criticalDeg = n1 > n2 ? (Math.asin(n2 / n1) * 180) / Math.PI : null;

  const phaseRad = (phaseDeg * Math.PI) / 180;
  const waveData = useMemo(() => {
    const p1: string[] = [];
    const p2: string[] = [];
    const pSum: string[] = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const xNorm = i / steps;
      const sx = 16 + xNorm * 248;
      const arg = 2 * Math.PI * (freqHz * xNorm - simTime * 0.6);
      const y1 = amplitude * Math.sin(arg);
      const y2 = amplitude * Math.sin(arg + phaseRad);
      const ySum = y1 + y2;
      p1.push(`${sx.toFixed(1)},${(74 - y1 * 18).toFixed(1)}`);
      p2.push(`${sx.toFixed(1)},${(74 - y2 * 18).toFixed(1)}`);
      pSum.push(`${sx.toFixed(1)},${(74 - ySum * 16).toFixed(1)}`);
    }
    return { p1: p1.join(' '), p2: p2.join(' '), pSum: pSum.join(' ') };
  }, [amplitude, freqHz, phaseRad, simTime]);

  const handleReset = () => {
    setRunning(false);
    setSimTime(0);
    setLengthM(2.0);
    setGravity(9.81);
    setInitAngleDeg(30);
    setVoltage(12);
    setR1(100);
    setR2(200);
    setIncidentDeg(35);
    setN1(1.0);
    setN2(1.5);
    setFreqHz(2.0);
    setAmplitude(1.0);
    setPhaseDeg(0);
  };

  const stationSummary = (() => {
    if (station === 'mechanics') {
      return `Simple Pendulum: L=${lengthM.toFixed(1)} m, g=${gravity.toFixed(2)} m/s², T=${periodS.toFixed(2)} s, θ₀=${initAngleDeg}°.`;
    }
    if (station === 'electricity') {
      return `${circuitMode.toUpperCase()} Circuit: V=${voltage} V, R1=${r1} Ω, R2=${r2} Ω, Req=${rEq.toFixed(1)} Ω, I=${currentA.toFixed(3)} A, P=${powerW.toFixed(2)} W.`;
    }
    if (station === 'optics') {
      return isTIR
        ? `Total Internal Reflection: θ₁=${incidentDeg}°, n₁=${n1.toFixed(1)}, n₂=${n2.toFixed(1)}.`
        : `Snell's Law: θ₁=${incidentDeg}°, n₁=${n1.toFixed(1)}, n₂=${n2.toFixed(1)}, θ₂=${refractedDeg?.toFixed(1)}°.`;
    }
    return `Wave Interference: f=${freqHz.toFixed(1)} Hz, A=${amplitude.toFixed(1)} m, Δφ=${phaseDeg}°.`;
  })();

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {STATIONS.map((s) => (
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
        <Text style={styles.eyebrow}>KAMUI DIMENSION • INTERACTIVE PHYSICS BENCH</Text>

        {/* Playback Controls */}
        <View style={styles.btnRow}>
          <PrimaryButton
            title={running ? 'Pause' : 'Start'}
            onPress={() => setRunning((r) => !r)}
            style={{ flex: 1 }}
          />
          <SecondaryButton title="Reset" onPress={handleReset} style={{ flex: 1 }} />
        </View>

        {/* Live SVG Simulation Viewport */}
        <View style={styles.viewport}>
          <Svg width="100%" height={148} viewBox="0 0 280 148">
            {station === 'mechanics' ? (
              <>
                <Line x1={80} y1={pivotY} x2={200} y2={pivotY} stroke={THEME.colors.borderStrong} strokeWidth={3} />
                <Line x1={pivotX} y1={pivotY} x2={pivotX} y2={132} stroke={THEME.colors.textMuted} strokeDasharray="4,4" strokeWidth={1} />
                <Line x1={pivotX} y1={pivotY} x2={bobX} y2={bobY} stroke={THEME.colors.purpleGlow} strokeWidth={2.5} />
                <Circle cx={pivotX} cy={pivotY} r={4} fill={THEME.colors.goldGlow} />
                <Circle cx={bobX} cy={bobY} r={12} fill={THEME.colors.crimsonGlow} stroke={THEME.colors.textPrimary} strokeWidth={1.5} />
                <SvgText x={14} y={138} fill={THEME.colors.textSecondary} fontSize={10}>
                  t = {simTime.toFixed(1)} s • T = {periodS.toFixed(2)} s
                </SvgText>
              </>
            ) : null}

            {station === 'electricity' ? (
              <>
                <Rect x={38} y={32} width={204} height={84} rx={8} stroke={THEME.colors.purpleGlow} strokeWidth={2.5} fill="none" />
                <Rect x={24} y={56} width={28} height={36} rx={4} fill={THEME.colors.crimsonMuted} stroke={THEME.colors.crimsonGlow} strokeWidth={1.5} />
                <SvgText x={30} y={78} fill={THEME.colors.textPrimary} fontSize={10}>{voltage}V</SvgText>
                <Rect x={92} y={20} width={44} height={24} rx={4} fill={THEME.colors.charcoal} stroke={THEME.colors.goldGlow} strokeWidth={1.5} />
                <SvgText x={100} y={36} fill={THEME.colors.goldGlow} fontSize={9}>R1:{r1}Ω</SvgText>
                <Rect x={156} y={circuitMode === 'series' ? 20 : 104} width={44} height={24} rx={4} fill={THEME.colors.charcoal} stroke={THEME.colors.cyan} strokeWidth={1.5} />
                <SvgText x={164} y={circuitMode === 'series' ? 36 : 120} fill={THEME.colors.cyan} fontSize={9}>R2:{r2}Ω</SvgText>
                <Circle cx={38 + electronPhase * 204} cy={32} r={4} fill={THEME.colors.goldGlow} />
                <Circle cx={242 - electronPhase * 204} cy={116} r={4} fill={THEME.colors.goldGlow} />
                <SvgText x={72} y={78} fill={THEME.colors.textPrimary} fontSize={11}>
                  I = {currentA.toFixed(3)} A • P = {powerW.toFixed(2)} W
                </SvgText>
              </>
            ) : null}

            {station === 'optics' ? (
              <>
                <Rect x={0} y={74} width={280} height={74} fill="rgba(129,43,219,0.16)" />
                <Line x1={0} y1={74} x2={280} y2={74} stroke={THEME.colors.purpleGlow} strokeWidth={1.5} />
                <Line x1={140} y1={10} x2={140} y2={138} stroke={THEME.colors.textMuted} strokeDasharray="4,4" strokeWidth={1} />
                <Line
                  x1={140 - Math.sin(incRad) * 72}
                  y1={74 - Math.cos(incRad) * 60}
                  x2={140}
                  y2={74}
                  stroke={THEME.colors.goldGlow}
                  strokeWidth={2.5}
                />
                <Line
                  x1={140}
                  y1={74}
                  x2={140 + Math.sin(incRad) * 72}
                  y2={74 - Math.cos(incRad) * 60}
                  stroke={THEME.colors.crimsonGlow}
                  strokeWidth={isTIR ? 2.5 : 1.5}
                  opacity={isTIR ? 1 : 0.65}
                />
                {!isTIR ? (
                  <Line
                    x1={140}
                    y1={74}
                    x2={140 + Math.sin(refractedRad) * 72}
                    y2={74 + Math.cos(refractedRad) * 60}
                    stroke={THEME.colors.cyan}
                    strokeWidth={2.5}
                  />
                ) : null}
                <SvgText x={10} y={24} fill={THEME.colors.textSecondary} fontSize={10}>n₁ = {n1.toFixed(1)}</SvgText>
                <SvgText x={10} y={134} fill={THEME.colors.textSecondary} fontSize={10}>
                  n₂ = {n2.toFixed(1)} {isTIR ? '• TOTAL INTERNAL REFLECTION' : `• θ₂ = ${refractedDeg?.toFixed(1)}°`}
                </SvgText>
              </>
            ) : null}

            {station === 'waves' ? (
              <>
                <Line x1={16} y1={74} x2={264} y2={74} stroke={THEME.colors.borderStrong} strokeWidth={1} />
                <Polyline points={waveData.p1} fill="none" stroke={THEME.colors.purpleGlow} strokeWidth={1.3} opacity={0.75} />
                <Polyline points={waveData.p2} fill="none" stroke={THEME.colors.cyan} strokeWidth={1.3} opacity={0.75} />
                <Polyline points={waveData.pSum} fill="none" stroke={THEME.colors.crimsonGlow} strokeWidth={2.2} />
                <SvgText x={16} y={138} fill={THEME.colors.textSecondary} fontSize={10}>
                  Red = Resultant (y₁ + y₂) • Δφ = {phaseDeg}°
                </SvgText>
              </>
            ) : null}
          </Svg>
        </View>

        {/* Station-Specific Parameter Controls */}
        {station === 'mechanics' ? (
          <View style={styles.paramBlock}>
            <StepperRow
              label="Length (L)"
              value={lengthM.toFixed(1)}
              unit="m"
              onMinus={() => setLengthM((v) => Math.max(0.4, Number((v - 0.2).toFixed(1))))}
              onPlus={() => setLengthM((v) => Math.min(4.0, Number((v + 0.2).toFixed(1))))}
            />
            <StepperRow
              label="Gravity (g)"
              value={gravity.toFixed(2)}
              unit="m/s²"
              onMinus={() => setGravity((v) => Math.max(1.6, Number((v - 1.0).toFixed(2))))}
              onPlus={() => setGravity((v) => Math.min(24.8, Number((v + 1.0).toFixed(2))))}
            />
            <StepperRow
              label="Initial Angle"
              value={String(initAngleDeg)}
              unit="°"
              onMinus={() => setInitAngleDeg((v) => Math.max(5, v - 5))}
              onPlus={() => setInitAngleDeg((v) => Math.min(60, v + 5))}
            />
          </View>
        ) : null}

        {station === 'electricity' ? (
          <View style={styles.paramBlock}>
            <View style={styles.btnRow}>
              <SecondaryButton
                title={`Series ${circuitMode === 'series' ? '✓' : ''}`}
                onPress={() => setCircuitMode('series')}
                style={{ flex: 1 }}
              />
              <SecondaryButton
                title={`Parallel ${circuitMode === 'parallel' ? '✓' : ''}`}
                onPress={() => setCircuitMode('parallel')}
                style={{ flex: 1 }}
              />
            </View>
            <StepperRow label="Voltage (V)" value={String(voltage)} unit="V" onMinus={() => setVoltage((v) => Math.max(1, v - 2))} onPlus={() => setVoltage((v) => Math.min(48, v + 2))} />
            <StepperRow label="Resistor R1" value={String(r1)} unit="Ω" onMinus={() => setR1((v) => Math.max(20, v - 20))} onPlus={() => setR1((v) => Math.min(1000, v + 20))} />
            <StepperRow label="Resistor R2" value={String(r2)} unit="Ω" onMinus={() => setR2((v) => Math.max(20, v - 20))} onPlus={() => setR2((v) => Math.min(1000, v + 20))} />
          </View>
        ) : null}

        {station === 'optics' ? (
          <View style={styles.paramBlock}>
            <StepperRow label="Incident Angle (θ₁)" value={String(incidentDeg)} unit="°" onMinus={() => setIncidentDeg((v) => Math.max(5, v - 5))} onPlus={() => setIncidentDeg((v) => Math.min(85, v + 5))} />
            <StepperRow label="Medium 1 (n₁)" value={n1.toFixed(1)} unit="" onMinus={() => setN1((v) => Math.max(1.0, Number((v - 0.1).toFixed(1))))} onPlus={() => setN1((v) => Math.min(2.4, Number((v + 0.1).toFixed(1))))} />
            <StepperRow label="Medium 2 (n₂)" value={n2.toFixed(1)} unit="" onMinus={() => setN2((v) => Math.max(1.0, Number((v - 0.1).toFixed(1))))} onPlus={() => setN2((v) => Math.min(2.4, Number((v + 0.1).toFixed(1))))} />
          </View>
        ) : null}

        {station === 'waves' ? (
          <View style={styles.paramBlock}>
            <StepperRow label="Frequency (f)" value={freqHz.toFixed(1)} unit="Hz" onMinus={() => setFreqHz((v) => Math.max(0.5, Number((v - 0.5).toFixed(1))))} onPlus={() => setFreqHz((v) => Math.min(6.0, Number((v + 0.5).toFixed(1))))} />
            <StepperRow label="Amplitude (A)" value={amplitude.toFixed(1)} unit="m" onMinus={() => setAmplitude((v) => Math.max(0.4, Number((v - 0.2).toFixed(1))))} onPlus={() => setAmplitude((v) => Math.min(2.0, Number((v + 0.2).toFixed(1))))} />
            <StepperRow label="Phase Offset (Δφ)" value={String(phaseDeg)} unit="°" onMinus={() => setPhaseDeg((v) => Math.max(0, v - 30))} onPlus={() => setPhaseDeg((v) => Math.min(180, v + 30))} />
          </View>
        ) : null}

        {/* Live Reading & Model Disclaimer */}
        <Text style={styles.readingText}>{stationSummary}</Text>
        <Text style={styles.disclaimerText}>
          Simplified ideal educational model (no air drag, internal resistance, or damping).
          {criticalDeg !== null ? ` Critical angle θc = ${criticalDeg.toFixed(1)}°.` : ''}
        </Text>

        <View style={styles.btnRow}>
          <SecondaryButton
            title="Ask SHARINGAN AI"
            onPress={() => onUpdateAiContext(`${station.toUpperCase()} Station`, stationSummary)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title="Save Station"
            onPress={() =>
              onSaveReport(
                `station-${station}`,
                `Physics ${station.toUpperCase()} Station`,
                { station, lengthM, gravity, initAngleDeg, voltage, r1, r2, circuitMode, incidentDeg, n1, n2, freqHz, amplitude, phaseDeg },
                { summary: stationSummary },
                stationSummary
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
  stationChipActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  stationText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  btnRow: { flexDirection: 'row', gap: 8 },
  viewport: {
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 6,
  },
  paramBlock: { gap: 6 },
  paramRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  paramLabel: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  stepper: { flexDirection: 'row', gap: 6 },
  stepBtn: {
    width: 34,
    height: 30,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 14 },
  readingText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  disclaimerText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, lineHeight: 14 },
});
