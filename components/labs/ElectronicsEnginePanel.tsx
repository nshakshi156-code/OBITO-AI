import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  calcLedCircuit,
  calcParallelCircuit,
  calcRcCharge,
  calcSeriesCircuit,
  calcVoltageDivider,
} from '@/services/electronics/circuitEngine';

type CircuitMode = 'series' | 'parallel' | 'divider' | 'rc' | 'led';

export interface ElectronicsEnginePanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const MODES: { id: CircuitMode; label: string; principle: string }[] = [
  { id: 'series', label: 'Series Circuit', principle: 'Req = R₁ + R₂ • I = V / Req • V = V₁ + V₂' },
  { id: 'parallel', label: 'Parallel Circuit', principle: 'Req = (R₁·R₂)/(R₁+R₂) • I = I₁ + I₂' },
  { id: 'divider', label: 'Voltage Divider', principle: 'Vout = Vin × R₂ / (R₁ + R₂)' },
  { id: 'rc', label: 'RC Charge Scope', principle: 'τ = R·C • Vc(t) = Vin·(1 − e^(−t/τ))' },
  { id: 'led', label: 'LED Limiter', principle: 'I = (Vsupply − Vf) / R • Safe limit ≤ 25 mA' },
];

export function ElectronicsEnginePanel({
  onSaveReport,
  onUpdateAiContext,
}: ElectronicsEnginePanelProps) {
  const [mode, setMode] = useState<CircuitMode>('series');
  const [vSupply, setVSupply] = useState(9);
  const [r1, setR1] = useState(330);
  const [r2, setR2] = useState(660);
  const [cUf, setCUf] = useState(100);
  const [switchClosed, setSwitchClosed] = useState(true);

  const meta = MODES.find((m) => m.id === mode) ?? MODES[0];

  const computed = useMemo(() => {
    if (mode === 'series') {
      const r = calcSeriesCircuit(vSupply, r1, r2);
      if (!r.valid) return { vRead: '—', iRead: '—', auxLbl: 'Req', auxVal: '—', summary: r.error, assumptions: '', warn: true, curve: [] as { tMs: number; v: number }[] };
      return {
        vRead: `${r.v1.toFixed(2)}/${r.v2.toFixed(2)} V`,
        iRead: `${r.currentMa.toFixed(2)} mA`,
        auxLbl: 'Req',
        auxVal: `${r.reqOhms} Ω`,
        summary: `Series: Req=${r.reqOhms} Ω, I=${r.currentMa} mA, V₁=${r.v1} V, V₂=${r.v2} V, P=${r.powerW} W.`,
        assumptions: r.assumptions,
        warn: false,
        curve: [] as { tMs: number; v: number }[],
      };
    }
    if (mode === 'parallel') {
      const r = calcParallelCircuit(vSupply, r1, r2);
      if (!r.valid) return { vRead: '—', iRead: '—', auxLbl: 'Req', auxVal: '—', summary: r.error, assumptions: '', warn: true, curve: [] as { tMs: number; v: number }[] };
      return {
        vRead: `${vSupply.toFixed(1)} V`,
        iRead: `${r.iTotalMa.toFixed(2)} mA`,
        auxLbl: 'Req',
        auxVal: `${r.reqOhms} Ω`,
        summary: `Parallel: Req=${r.reqOhms} Ω, I₁=${r.i1Ma} mA, I₂=${r.i2Ma} mA, Itotal=${r.iTotalMa} mA, P=${r.powerW} W.`,
        assumptions: r.assumptions,
        warn: false,
        curve: [] as { tMs: number; v: number }[],
      };
    }
    if (mode === 'divider') {
      const r = calcVoltageDivider(vSupply, r1, r2);
      if (!r.valid) return { vRead: '—', iRead: '—', auxLbl: 'Ratio', auxVal: '—', summary: r.error, assumptions: '', warn: true, curve: [] as { tMs: number; v: number }[] };
      return {
        vRead: `${r.vOut.toFixed(2)} V`,
        iRead: `${r.currentMa.toFixed(2)} mA`,
        auxLbl: 'Vout/Vin',
        auxVal: `${(r.ratio * 100).toFixed(1)}%`,
        summary: `Voltage Divider: Vout=${r.vOut} V (${(r.ratio * 100).toFixed(1)}% of ${vSupply} V), I=${r.currentMa} mA.`,
        assumptions: r.assumptions,
        warn: false,
        curve: [] as { tMs: number; v: number }[],
      };
    }
    if (mode === 'rc') {
      const r = calcRcCharge(vSupply, r1, cUf, r1 * cUf * 1e-3);
      if (!r.valid) return { vRead: '—', iRead: '—', auxLbl: 'τ = R·C', auxVal: '—', summary: r.error, assumptions: '', warn: true, curve: [] as { tMs: number; v: number }[] };
      return {
        vRead: `${r.vAtTime.toFixed(2)} V`,
        iRead: `${((vSupply / r1) * 1000).toFixed(1)} mA₀`,
        auxLbl: 'τ = R·C',
        auxVal: `${r.tauMs} ms`,
        summary: `RC Step Charge: τ=${r.tauMs} ms, Vc(τ)=${r.vAtTime} V (${r.percentCharged}% of ${vSupply} V).`,
        assumptions: r.assumptions,
        warn: false,
        curve: r.curve,
      };
    }
    const r = calcLedCircuit(vSupply, r1, 2.0, switchClosed);
    if (!r.valid) return { vRead: '—', iRead: '—', auxLbl: 'Status', auxVal: 'ERR', summary: r.error, assumptions: '', warn: true, curve: [] as { tMs: number; v: number }[] };
    return {
      vRead: `${r.resistorDropV.toFixed(2)} V`,
      iRead: `${r.currentMa.toFixed(2)} mA`,
      auxLbl: 'LED',
      auxVal: r.overloaded ? 'OVER' : r.lit ? 'LIT' : 'OFF',
      summary: `LED Circuit: ${r.status} Vr=${r.resistorDropV} V, Pr=${r.resistorPowerMw} mW.`,
      assumptions: r.assumptions,
      warn: r.overloaded,
      curve: [] as { tMs: number; v: number }[],
    };
  }, [cUf, mode, r1, r2, switchClosed, vSupply]);

  const scopePolyline = useMemo(() => {
    if (computed.curve.length === 0) return '';
    const maxT = Math.max(1e-3, computed.curve[computed.curve.length - 1].tMs);
    const maxV = Math.max(1, vSupply);
    return computed.curve
      .map((pt) => {
        const sx = 24 + (pt.tMs / maxT) * 236;
        const sy = 96 - (pt.v / maxV) * 72;
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');
  }, [computed.curve, vSupply]);

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 6 • VALIDATED CIRCUIT SIMULATION ENGINE</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {MODES.map((m) => (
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

      <Text style={styles.principle}>{meta.principle}</Text>

      {/* Virtual Instruments */}
      <View style={styles.meterRow}>
        <View style={styles.meterBox}>
          <Text style={styles.meterLbl}>VOLTMETER</Text>
          <Text style={styles.meterVal}>{computed.vRead}</Text>
        </View>
        <View style={styles.meterBox}>
          <Text style={styles.meterLbl}>AMMETER</Text>
          <Text style={styles.meterVal}>{computed.iRead}</Text>
        </View>
        <View style={styles.meterBox}>
          <Text style={styles.meterLbl}>{computed.auxLbl}</Text>
          <Text style={[styles.meterVal, computed.warn && { color: THEME.colors.crimsonGlow }]}>
            {computed.auxVal}
          </Text>
        </View>
      </View>

      {/* Live Schematic or Oscilloscope */}
      <View style={styles.vizWrap}>
        <Svg width="100%" height={114} viewBox="0 0 280 114">
          {mode === 'rc' && scopePolyline ? (
            <>
              <Line x1={24} y1={18} x2={24} y2={96} stroke={THEME.colors.borderStrong} strokeWidth={1.2} />
              <Line x1={24} y1={96} x2={264} y2={96} stroke={THEME.colors.borderStrong} strokeWidth={1.2} />
              <Polyline points={scopePolyline} fill="none" stroke={THEME.colors.goldGlow} strokeWidth={2.2} />
              <SvgText x={28} y={24} fill={THEME.colors.textMuted} fontSize={8}>
                Oscilloscope: Vc(t) over 5τ
              </SvgText>
            </>
          ) : (
            <>
              {/* Closed loop wire */}
              <Rect x={36} y={24} width={208} height={66} rx={6} fill="none" stroke={THEME.colors.purpleGlow} strokeWidth={2} />
              {/* Battery */}
              <Rect x={24} y={44} width={24} height={26} rx={4} fill={THEME.colors.charcoal} stroke={THEME.colors.goldGlow} strokeWidth={1.5} />
              <SvgText x={36} y={61} textAnchor="middle" fill={THEME.colors.goldGlow} fontSize={8}>{vSupply}V</SvgText>
              {/* R1 */}
              <Rect x={102} y={12} width={58} height={22} rx={4} fill={THEME.colors.charcoal} stroke={THEME.colors.cyan} strokeWidth={1.5} />
              <SvgText x={131} y={26} textAnchor="middle" fill={THEME.colors.textPrimary} fontSize={8}>R₁ {r1}Ω</SvgText>
              {/* Secondary branch / LED */}
              {mode === 'led' ? (
                <>
                  <Circle
                    cx={140}
                    cy={90}
                    r={12}
                    fill={computed.auxVal === 'LIT' ? THEME.colors.crimsonGlow : computed.auxVal === 'OVER' ? '#f59e0b' : THEME.colors.charcoal}
                    stroke={THEME.colors.crimsonGlow}
                    strokeWidth={1.8}
                  />
                  <SvgText x={140} y={93} textAnchor="middle" fill="#fff" fontSize={7}>LED</SvgText>
                </>
              ) : (
                <>
                  <Rect x={102} y={79} width={58} height={22} rx={4} fill={THEME.colors.charcoal} stroke={THEME.colors.success} strokeWidth={1.5} />
                  <SvgText x={131} y={93} textAnchor="middle" fill={THEME.colors.textPrimary} fontSize={8}>R₂ {r2}Ω</SvgText>
                </>
              )}
              <SvgText x={228} y={61} textAnchor="end" fill={THEME.colors.textSecondary} fontSize={8}>
                {mode.toUpperCase()}
              </SvgText>
            </>
          )}
        </Svg>
      </View>

      {/* Parameter Steppers */}
      <View style={styles.row}>
        <SecondaryButton
          title={`V: ${vSupply} V (+)`}
          onPress={() => setVSupply((v) => (v >= 15 ? 3 : v + 3))}
          style={{ flex: 1 }}
        />
        <SecondaryButton
          title={`R₁: ${r1} Ω (+)`}
          onPress={() => setR1((v) => (v >= 1000 ? 100 : v + 110))}
          style={{ flex: 1 }}
        />
      </View>
      <View style={styles.row}>
        {mode === 'rc' ? (
          <SecondaryButton
            title={`C: ${cUf} µF (+)`}
            onPress={() => setCUf((v) => (v >= 500 ? 50 : v + 50))}
            style={{ flex: 1 }}
          />
        ) : mode === 'led' ? (
          <SecondaryButton
            title={`Switch: ${switchClosed ? 'CLOSED' : 'OPEN'}`}
            onPress={() => setSwitchClosed((s) => !s)}
            style={{ flex: 1 }}
          />
        ) : (
          <SecondaryButton
            title={`R₂: ${r2} Ω (+)`}
            onPress={() => setR2((v) => (v >= 2000 ? 220 : v + 220))}
            style={{ flex: 1 }}
          />
        )}
      </View>

      <Text style={[styles.resultText, computed.warn && { color: THEME.colors.crimsonGlow }]}>
        {computed.summary}
      </Text>
      <Text style={styles.assumpText}>Assumptions: {computed.assumptions}</Text>

      <View style={styles.row}>
        <SecondaryButton
          title="Ask SHARINGAN AI"
          onPress={() =>
            onUpdateAiContext(
              `Electronics Engine: ${meta.label}`,
              `${meta.principle}. Current result: ${computed.summary}`
            )
          }
          icon={<Ionicons name="sparkles-outline" size={14} color={THEME.colors.textPrimary} />}
          style={{ flex: 1 }}
        />
        <PrimaryButton
          title="Save Circuit"
          onPress={() =>
            onSaveReport(
              `circuit-engine-${mode}`,
              `Circuit Engine: ${meta.label}`,
              { mode, vSupply, r1, r2, cUf, switchClosed },
              { vRead: computed.vRead, iRead: computed.iRead, aux: computed.auxVal },
              `${computed.summary} Assumptions: ${computed.assumptions}`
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
  eyebrow: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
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
  chipActive: { backgroundColor: THEME.colors.goldMuted, borderColor: THEME.colors.goldGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  principle: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  meterRow: { flexDirection: 'row', gap: 6 },
  meterBox: {
    flex: 1,
    padding: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.goldMuted,
    alignItems: 'center',
  },
  meterLbl: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: 8 },
  meterVal: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.displayBold, fontSize: 12 },
  vizWrap: {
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
