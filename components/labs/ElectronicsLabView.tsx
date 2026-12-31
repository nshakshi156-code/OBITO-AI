import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { ElectronicsEnginePanel } from '@/components/labs/ElectronicsEnginePanel';
import { ElectronicsStationsPanel } from '@/components/labs/ElectronicsStationsPanel';
import { THEME } from '@/constants/theme';
import {
  CircuitComponent,
  CircuitComponentType,
  CircuitSimulationResult,
  CircuitWire,
  trainingGroundService,
} from '@/services/api/trainingGroundService';

export interface ElectronicsLabViewProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const PALETTE: { type: CircuitComponentType; label: string }[] = [
  { type: 'battery', label: '9V Battery' },
  { type: 'dc_source', label: 'DC Source' },
  { type: 'resistor', label: 'Resistor' },
  { type: 'led', label: 'LED' },
  { type: 'switch', label: 'Switch' },
  { type: 'capacitor', label: 'Capacitor' },
  { type: 'diode', label: 'Diode' },
  { type: 'transistor', label: 'Transistor' },
  { type: 'motor', label: 'DC Motor' },
  { type: 'sensor', label: 'Sensor' },
  { type: 'multimeter', label: 'Multimeter' },
  { type: 'voltmeter', label: 'Voltmeter' },
  { type: 'ammeter', label: 'Ammeter' },
  { type: 'breadboard', label: 'Breadboard' },
];

const INITIAL_COMPONENTS: CircuitComponent[] = [
  { id: 'c1', type: 'battery', label: '9V Battery', x: 24, y: 42, rotation: 0, voltage: 9 },
  { id: 'c2', type: 'switch', label: 'Main Switch', x: 130, y: 24, rotation: 0, closed: true },
  { id: 'c3', type: 'resistor', label: 'R1 (330Ω)', x: 220, y: 42, rotation: 0, resistance: 330 },
  { id: 'c4', type: 'led', label: 'Crimson LED', x: 130, y: 145, rotation: 0, forwardBias: true },
];

const INITIAL_WIRES: CircuitWire[] = [
  { id: 'w1', fromId: 'c1', toId: 'c2' },
  { id: 'w2', fromId: 'c2', toId: 'c3' },
  { id: 'w3', fromId: 'c3', toId: 'c4' },
  { id: 'w4', fromId: 'c4', toId: 'c1' },
];

export function ElectronicsLabView({
  onSaveReport,
  onUpdateAiContext,
}: ElectronicsLabViewProps) {
  const idCounterRef = useRef(10);
  const dragRef = useRef<{ id: string; startX: number; startY: number; pageX: number; pageY: number } | null>(null);

  const [components, setComponents] = useState<CircuitComponent[]>(INITIAL_COMPONENTS);
  const [wires, setWires] = useState<CircuitWire[]>(INITIAL_WIRES);
  const [selectedId, setSelectedId] = useState<string>('c3');
  const [wireMode, setWireMode] = useState(false);
  const [wireStartId, setWireStartId] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<CircuitSimulationResult | null>(null);
  const [running, setRunning] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const selectedComp = components.find((c) => c.id === selectedId) ?? null;

  const handleAddComponent = (type: CircuitComponentType, label: string) => {
    const id = `c-${idCounterRef.current++}`;
    const newComp: CircuitComponent = {
      id,
      type,
      label,
      x: 40 + ((components.length * 32) % 190),
      y: 50 + ((components.length * 24) % 110),
      rotation: 0,
      voltage: type === 'battery' || type === 'dc_source' ? 9 : undefined,
      resistance: type === 'resistor' ? 220 : type === 'motor' ? 40 : type === 'sensor' ? 100 : undefined,
      capacitanceUf: type === 'capacitor' ? 100 : undefined,
      closed: type === 'switch' ? true : undefined,
      forwardBias: type === 'led' || type === 'diode' ? true : undefined,
    };
    setComponents((prev) => [...prev, newComp]);
    setSelectedId(id);
  };

  const handleRunCircuit = async () => {
    setRunning(true);
    setErrorText(null);
    try {
      const res = await trainingGroundService.solveCircuit(components, wires);
      setSimResult(res);
      onUpdateAiContext(
        'Electronics Circuit Workbench',
        `Supply=${res.supplyVoltage}V, Req=${res.totalResistanceOhms}Ω, I=${res.totalCurrentMa}mA, LED=${res.ledLit ? 'LIT' : 'OFF'}, Errors=${res.errors.join('; ') || 'None'}`
      );
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Circuit simulation failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleCompTapOrGrant = (c: CircuitComponent, pageX: number, pageY: number) => {
    if (wireMode) {
      if (!wireStartId) {
        setWireStartId(c.id);
      } else if (wireStartId !== c.id) {
        const exists = wires.some(
          (w) =>
            (w.fromId === wireStartId && w.toId === c.id) ||
            (w.fromId === c.id && w.toId === wireStartId)
        );
        if (!exists) {
          setWires((prev) => [
            ...prev,
            { id: `w-${idCounterRef.current++}`, fromId: wireStartId, toId: c.id },
          ]);
        }
        setWireStartId(null);
        setWireMode(false);
      }
      return;
    }
    setSelectedId(c.id);
    dragRef.current = { id: c.id, startX: c.x, startY: c.y, pageX, pageY };
  };

  const handleCompMove = (compId: string, pageX: number, pageY: number) => {
    if (wireMode) return;
    const origin = dragRef.current;
    if (!origin || origin.id !== compId) return;
    const nx = Math.max(8, Math.min(225, origin.startX + (pageX - origin.pageX)));
    const ny = Math.max(8, Math.min(165, origin.startY + (pageY - origin.pageY)));
    setComponents((prev) => prev.map((c) => (c.id === compId ? { ...c, x: nx, y: ny } : c)));
  };

  return (
    <View style={styles.container}>
      <ElectronicsEnginePanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <ElectronicsStationsPanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      {/* Component Palette */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {PALETTE.map((item) => (
          <Pressable
            key={item.type}
            onPress={() => handleAddComponent(item.type, item.label)}
            style={styles.paletteChip}
          >
            <Ionicons name="add-circle-outline" size={13} color={THEME.colors.purpleGlow} />
            <Text style={styles.paletteText}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <GlassCard style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.eyebrow}>ELECTRONICS WORKBENCH</Text>
          <View style={styles.ctrlRow}>
            <Pressable
              onPress={() => {
                setWireMode((v) => !v);
                setWireStartId(null);
              }}
              style={[styles.modeBtn, wireMode && styles.modeBtnActive]}
            >
              <Ionicons name="git-commit-outline" size={14} color={THEME.colors.textPrimary} />
              <Text style={styles.modeText}>{wireMode ? 'Tap 2 Parts' : 'Add Wire'}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setComponents(INITIAL_COMPONENTS);
                setWires(INITIAL_WIRES);
                setSimResult(null);
              }}
              style={styles.modeBtn}
            >
              <Text style={styles.modeText}>Reset</Text>
            </Pressable>
          </View>
        </View>

        {/* Interactive Breadboard / Schematic Canvas */}
        <View style={styles.canvas}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            {wires.map((w) => {
              const from = components.find((c) => c.id === w.fromId);
              const to = components.find((c) => c.id === w.toId);
              if (!from || !to) return null;
              return (
                <Line
                  key={w.id}
                  x1={from.x + 40}
                  y1={from.y + 18}
                  x2={to.x + 40}
                  y2={to.y + 18}
                  stroke={
                    simResult?.closedLoop && simResult.totalCurrentMa > 0
                      ? THEME.colors.gold
                      : THEME.colors.purpleGlow
                  }
                  strokeWidth={2.2}
                />
              );
            })}
          </Svg>

          {components.map((c) => {
            const isSelected = c.id === selectedId || c.id === wireStartId;
            const isLitLed = c.type === 'led' && simResult?.ledLit;
            return (
              <View
                key={c.id}
                onStartShouldSetResponder={() => true}
                onResponderGrant={(e) =>
                  handleCompTapOrGrant(c, e.nativeEvent.pageX, e.nativeEvent.pageY)
                }
                onResponderMove={(e) =>
                  handleCompMove(c.id, e.nativeEvent.pageX, e.nativeEvent.pageY)
                }
                style={[
                  styles.compBox,
                  { left: c.x, top: c.y, transform: [{ rotate: `${c.rotation ?? 0}deg` }] },
                  isSelected && styles.compSelected,
                  isLitLed && styles.compLedLit,
                ]}
              >
                <Text numberOfLines={1} style={styles.compLabel}>
                  {c.label}
                </Text>
                <Text style={styles.compSub}>
                  {c.type === 'battery' || c.type === 'dc_source'
                    ? `${c.voltage ?? 9}V`
                    : c.type === 'resistor'
                      ? `${c.resistance ?? 220}Ω`
                      : c.type === 'switch'
                        ? c.closed !== false
                          ? 'CLOSED'
                          : 'OPEN'
                        : c.type.toUpperCase()}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Selected Component Properties */}
        {selectedComp ? (
          <View style={styles.propPanel}>
            <View style={styles.rowBetween}>
              <Text style={styles.propTitle}>Selected: {selectedComp.label}</Text>
              <View style={styles.ctrlRow}>
                <Pressable
                  onPress={() =>
                    setComponents((prev) =>
                      prev.map((c) =>
                        c.id === selectedComp.id
                          ? { ...c, rotation: ((c.rotation ?? 0) + 90) % 360 }
                          : c
                      )
                    )
                  }
                  style={styles.modeBtn}
                >
                  <Text style={styles.modeText}>Rotate 90°</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setComponents((prev) => prev.filter((c) => c.id !== selectedComp.id));
                    setWires((prev) =>
                      prev.filter((w) => w.fromId !== selectedComp.id && w.toId !== selectedComp.id)
                    );
                    setSelectedId('');
                  }}
                  style={styles.modeBtn}
                >
                  <Ionicons name="trash-outline" size={14} color={THEME.colors.error} />
                </Pressable>
              </View>
            </View>

            {(selectedComp.type === 'battery' || selectedComp.type === 'dc_source') ? (
              <TextInput
                value={String(selectedComp.voltage ?? 9)}
                keyboardType="numeric"
                onChangeText={(txt) =>
                  setComponents((prev) =>
                    prev.map((c) =>
                      c.id === selectedComp.id ? { ...c, voltage: Number(txt) || 0 } : c
                    )
                  )
                }
                placeholder="Voltage (V)"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
            ) : null}

            {selectedComp.type === 'resistor' ? (
              <TextInput
                value={String(selectedComp.resistance ?? 220)}
                keyboardType="numeric"
                onChangeText={(txt) =>
                  setComponents((prev) =>
                    prev.map((c) =>
                      c.id === selectedComp.id ? { ...c, resistance: Number(txt) || 1 } : c
                    )
                  )
                }
                placeholder="Resistance (Ω)"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
            ) : null}

            {selectedComp.type === 'switch' ? (
              <SecondaryButton
                title={selectedComp.closed !== false ? 'Switch is CLOSED (Tap to Open)' : 'Switch is OPEN (Tap to Close)'}
                onPress={() =>
                  setComponents((prev) =>
                    prev.map((c) =>
                      c.id === selectedComp.id ? { ...c, closed: !(c.closed !== false) } : c
                    )
                  )
                }
              />
            ) : null}
          </View>
        ) : null}

        {errorText ? <ErrorMessage message={errorText} /> : null}

        <PrimaryButton
          title={running ? 'Solving Circuit...' : 'Run Circuit Simulation'}
          onPress={() => void handleRunCircuit()}
        />
      </GlassCard>

      {/* Multimeter & Solver Output */}
      {simResult ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>MULTIMETER & CIRCUIT DIAGNOSTICS</Text>
          {simResult.errors.map((err) => (
            <ErrorMessage key={err} message={err} />
          ))}
          {simResult.warnings.map((w) => (
            <Text key={w} style={styles.warningText}>⚠ {w}</Text>
          ))}

          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{simResult.supplyVoltage} V</Text>
              <Text style={styles.metricLbl}>Voltmeter</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{simResult.totalCurrentMa} mA</Text>
              <Text style={styles.metricLbl}>Ammeter</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>
                {Number.isFinite(simResult.totalResistanceOhms)
                  ? `${simResult.totalResistanceOhms} Ω`
                  : '∞ Ω'}
              </Text>
              <Text style={styles.metricLbl}>Resistance</Text>
            </View>
          </View>

          <Text style={styles.statusLine}>
            LED: {simResult.ledOverloaded ? 'OVERLOADED' : simResult.ledLit ? 'GLOWING' : 'OFF'} •
            Motor: {simResult.motorSpinning ? 'SPINNING' : 'IDLE'} • Power: {simResult.powerWatts} W
          </Text>

          <SecondaryButton
            title="Save Circuit to My Lab Projects"
            onPress={() =>
              onSaveReport(
                'electronics-circuit',
                `Circuit (${simResult.supplyVoltage}V / ${simResult.totalCurrentMa}mA)`,
                { components, wires },
                simResult as unknown as Record<string, unknown>,
                `Supply: ${simResult.supplyVoltage}V, R=${simResult.totalResistanceOhms}Ω, I=${simResult.totalCurrentMa}mA.`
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
  strip: { maxHeight: 40 },
  paletteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  paletteText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  card: { padding: 14, gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 0.8 },
  ctrlRow: { flexDirection: 'row', gap: 6 },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  modeBtnActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  modeText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  canvas: {
    height: 215,
    borderRadius: 14,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    overflow: 'hidden',
  },
  compBox: {
    position: 'absolute',
    width: 84,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    alignItems: 'center',
  },
  compSelected: { borderColor: THEME.colors.gold, borderWidth: 2 },
  compLedLit: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  compLabel: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: 10 },
  compSub: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 9 },
  propPanel: { gap: 8, paddingTop: 4 },
  propTitle: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  input: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  warningText: { color: THEME.colors.gold, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: { flex: 1, padding: 10, borderRadius: 10, backgroundColor: THEME.colors.charcoal, alignItems: 'center' },
  metricVal: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  metricLbl: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  statusLine: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
});
