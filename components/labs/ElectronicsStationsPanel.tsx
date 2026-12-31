import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';

export type ElectronicsStationId = 'instruments' | 'library' | 'challenges';

export interface ElectronicsStationsPanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const COMPONENT_LIBRARY = [
  { name: 'Resistor', symbol: 'R (Ω)', role: 'Limits electric current and drops voltage according to V = I·R.' },
  { name: 'Capacitor', symbol: 'C (µF)', role: 'Stores charge in an electric field; RC time constant τ = R·C.' },
  { name: 'LED', symbol: 'Vf ≈ 2.0V', role: 'Light-emitting diode; requires a series resistor to prevent overcurrent.' },
  { name: 'Switch', symbol: 'SW', role: 'Opens or closes the circuit path to control current flow.' },
  { name: 'Diode', symbol: 'D', role: 'Allows current predominantly in one direction (forward bias).' },
  { name: 'Transistor (BJT)', symbol: 'Q', role: 'Acts as an electronic switch or current amplifier (Base controls C–E).' },
  { name: 'Microcontroller (MCU)', symbol: 'GPIO', role: 'Programmable educational controller reading sensors & driving outputs.' },
];

export function ElectronicsStationsPanel({
  onSaveReport,
  onUpdateAiContext,
}: ElectronicsStationsPanelProps) {
  const [station, setStation] = useState<ElectronicsStationId>('instruments');
  const [supplyV, setSupplyV] = useState(9);
  const [resistorOhm, setResistorOhm] = useState(330);
  const [capUf, setCapUf] = useState(100);
  const [switchClosed, setSwitchClosed] = useState(true);
  const [hasLed, setHasLed] = useState(true);
  const [scopeMode, setScopeMode] = useState<'dc' | 'rc' | 'ac'>('rc');

  // Real calculated values (no invented measurements)
  const ledDropV = hasLed ? Math.min(supplyV, 2.0) : 0;
  const effectiveV = switchClosed ? Math.max(0, supplyV - ledDropV) : 0;
  const currentA = switchClosed ? effectiveV / Math.max(1, resistorOhm) : 0;
  const currentMa = currentA * 1000;
  const powerMw = effectiveV * currentMa;
  const tauMs = (resistorOhm * (capUf * 1e-6)) * 1000;

  // Error diagnostics
  const diagnostic = !switchClosed
    ? 'OPEN CIRCUIT: Switch is open — current is 0.0 mA.'
    : hasLed && currentMa > 25
      ? `OVERCURRENT WARNING: LED current (${currentMa.toFixed(1)} mA) exceeds 20 mA safe limit. Increase R.`
      : hasLed && supplyV <= 2.0
        ? 'UNDER-VOLTAGE: Supply voltage is too low to forward-bias a 2.0V LED.'
        : 'NORMAL OPERATION: Calculated parameters are within safe educational bounds.';

  // Guided challenge checks
  const ledChallengePassed = switchClosed && hasLed && currentMa >= 5 && currentMa <= 22;
  const rcChallengePassed = tauMs >= 20 && tauMs <= 100;

  const scopePoints = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 50; i++) {
      const tNorm = i / 50;
      const sx = 12 + tNorm * 256;
      let yNorm = 0;
      if (scopeMode === 'dc') {
        yNorm = switchClosed ? Math.min(1, supplyV / 12) : 0;
      } else if (scopeMode === 'rc') {
        yNorm = switchClosed ? Math.min(1, (supplyV / 12) * (1 - Math.exp(-tNorm * 5))) : 0;
      } else {
        yNorm = switchClosed ? 0.5 + 0.42 * (supplyV / 12) * Math.sin(tNorm * Math.PI * 6) : 0.5;
      }
      const sy = 96 - yNorm * 72;
      pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [scopeMode, supplyV, switchClosed]);

  const summary = `Circuit: V=${supplyV}V, R=${resistorOhm}Ω, C=${capUf}µF, SW=${switchClosed ? 'CLOSED' : 'OPEN'} → I=${currentMa.toFixed(2)} mA, P=${powerMw.toFixed(1)} mW, τ=${tauMs.toFixed(1)} ms.`;

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(
          [
            { id: 'instruments', label: 'Instruments & Scope', icon: 'speedometer-outline' },
            { id: 'library', label: 'Component Library', icon: 'hardware-chip-outline' },
            { id: 'challenges', label: 'Guided Challenges', icon: 'ribbon-outline' },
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
        <Text style={styles.eyebrow}>KAMUI DIMENSION • VIRTUAL INSTRUMENTS & SIMULATOR</Text>

        {station === 'instruments' ? (
          <View style={styles.section}>
            {/* Voltmeter & Ammeter */}
            <View style={styles.meterRow}>
              <View style={styles.meterBox}>
                <Text style={styles.meterLbl}>VOLTMETER</Text>
                <Text style={styles.meterVal}>{effectiveV.toFixed(2)} V</Text>
              </View>
              <View style={styles.meterBox}>
                <Text style={styles.meterLbl}>AMMETER</Text>
                <Text style={styles.meterVal}>{currentMa.toFixed(2)} mA</Text>
              </View>
              <View style={styles.meterBox}>
                <Text style={styles.meterLbl}>RC τ = R·C</Text>
                <Text style={styles.meterVal}>{tauMs.toFixed(1)} ms</Text>
              </View>
            </View>

            {/* Educational Oscilloscope */}
            <View style={styles.scopeBox}>
              <Svg width="100%" height={112} viewBox="0 0 280 112">
                <Rect x={8} y={10} width={264} height={92} rx={6} fill="#06080F" stroke={THEME.colors.borderStrong} />
                <Line x1={8} y1={56} x2={272} y2={56} stroke={THEME.colors.border} strokeDasharray="3,3" />
                <Polyline points={scopePoints} fill="none" stroke={THEME.colors.goldGlow} strokeWidth={2} />
                <SvgText x={14} y={24} fill={THEME.colors.textMuted} fontSize={9}>
                  SCOPE: {scopeMode.toUpperCase()} • {switchClosed ? 'ACTIVE' : 'ZERO (OPEN)'}
                </SvgText>
              </Svg>
            </View>

            <View style={styles.btnRow}>
              {(['dc', 'rc', 'ac'] as const).map((m) => (
                <SecondaryButton
                  key={m}
                  title={`${m.toUpperCase()} ${scopeMode === m ? '✓' : ''}`}
                  onPress={() => setScopeMode(m)}
                  style={{ flex: 1 }}
                />
              ))}
            </View>

            {/* Editable Controls */}
            <View style={styles.btnRow}>
              <SecondaryButton title={`V: ${supplyV}V (−)`} onPress={() => setSupplyV((v) => Math.max(1, v - 1))} style={{ flex: 1 }} />
              <SecondaryButton title={`V: ${supplyV}V (+)`} onPress={() => setSupplyV((v) => Math.min(12, v + 1))} style={{ flex: 1 }} />
            </View>
            <View style={styles.btnRow}>
              <SecondaryButton title={`R: ${resistorOhm}Ω (−)`} onPress={() => setResistorOhm((v) => Math.max(100, v - 100))} style={{ flex: 1 }} />
              <SecondaryButton title={`R: ${resistorOhm}Ω (+)`} onPress={() => setResistorOhm((v) => Math.min(2000, v + 100))} style={{ flex: 1 }} />
            </View>
            <View style={styles.btnRow}>
              <SecondaryButton title={`SW: ${switchClosed ? 'CLOSED' : 'OPEN'}`} onPress={() => setSwitchClosed((s) => !s)} style={{ flex: 1 }} />
              <SecondaryButton title={`LED: ${hasLed ? 'ON' : 'BYPASS'}`} onPress={() => setHasLed((l) => !l)} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}

        {station === 'library' ? (
          <View style={styles.section}>
            {COMPONENT_LIBRARY.map((c) => (
              <View key={c.name} style={styles.infoBox}>
                <Text style={styles.highlightText}>{c.name} ({c.symbol})</Text>
                <Text style={styles.bodyText}>{c.role}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {station === 'challenges' ? (
          <View style={styles.section}>
            <View style={styles.infoBox}>
              <Text style={styles.highlightText}>
                1. Safe LED Drive (5–22 mA) — {ledChallengePassed ? 'PASSED ✓' : 'IN PROGRESS'}
              </Text>
              <Text style={styles.bodyText}>
                Keep the switch closed with LED enabled and tune R so current stays between 5 mA and 22 mA. Current: {currentMa.toFixed(1)} mA.
              </Text>
            </View>
            <View style={styles.infoBox}>
              <Text style={styles.highlightText}>
                2. Tune RC Time Constant (20–100 ms) — {rcChallengePassed ? 'PASSED ✓' : 'IN PROGRESS'}
              </Text>
              <Text style={styles.bodyText}>
                Adjust R or C ({capUf} µF) until τ = R·C lies between 20 ms and 100 ms. Current: {tauMs.toFixed(1)} ms.
              </Text>
              <View style={styles.btnRow}>
                <SecondaryButton title="C: −50µF" onPress={() => setCapUf((c) => Math.max(50, c - 50))} style={{ flex: 1 }} />
                <SecondaryButton title="C: +50µF" onPress={() => setCapUf((c) => Math.min(500, c + 50))} style={{ flex: 1 }} />
              </View>
            </View>
          </View>
        ) : null}

        <Text style={[styles.diagText, diagnostic.includes('WARNING') && { color: THEME.colors.crimsonGlow }]}>
          {diagnostic}
        </Text>
        <Text style={styles.disclaimerText}>
          Ideal Ohm&apos;s Law &amp; RC analytical calculations only (real component tolerances &amp; internal resistance omitted).
        </Text>

        <View style={styles.btnRow}>
          <SecondaryButton
            title="Ask SHARINGAN AI"
            onPress={() => onUpdateAiContext(`Electronics: ${station}`, summary)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title="Save Circuit"
            onPress={() =>
              onSaveReport(
                `elec-station-${station}`,
                'Electronics Circuit Analysis',
                { supplyV, resistorOhm, capUf, switchClosed, hasLed, scopeMode },
                { effectiveV, currentMa, powerMw, tauMs },
                `${summary} ${diagnostic}`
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
  stationChipActive: { backgroundColor: THEME.colors.goldMuted, borderColor: THEME.colors.goldGlow },
  stationText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  section: { gap: 10 },
  meterRow: { flexDirection: 'row', gap: 8 },
  meterBox: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.goldMuted,
    alignItems: 'center',
    gap: 2,
  },
  meterLbl: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: 9 },
  meterVal: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  scopeBox: { borderRadius: 10, overflow: 'hidden' },
  infoBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 4,
  },
  bodyText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  highlightText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  diagText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 11 },
  disclaimerText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, lineHeight: 14 },
  btnRow: { flexDirection: 'row', gap: 8 },
});
