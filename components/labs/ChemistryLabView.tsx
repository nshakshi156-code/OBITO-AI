import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { ChemistryEnginePanel } from '@/components/labs/ChemistryEnginePanel';
import { ChemistryStationsPanel } from '@/components/labs/ChemistryStationsPanel';
import { THEME } from '@/constants/theme';
import { trainingGroundService } from '@/services/api/trainingGroundService';

export interface ChemistryLabViewProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

interface ElementInfo {
  z: number;
  symbol: string;
  name: string;
  mass: string;
  en: number;
  shells: number[];
  category: string;
}

const ELEMENTS: ElementInfo[] = [
  { z: 1, symbol: 'H', name: 'Hydrogen', mass: '1.008', en: 2.2, shells: [1], category: 'Nonmetal' },
  { z: 2, symbol: 'He', name: 'Helium', mass: '4.0026', en: 0, shells: [2], category: 'Noble Gas' },
  { z: 3, symbol: 'Li', name: 'Lithium', mass: '6.94', en: 0.98, shells: [2, 1], category: 'Alkali Metal' },
  { z: 6, symbol: 'C', name: 'Carbon', mass: '12.011', en: 2.55, shells: [2, 4], category: 'Nonmetal' },
  { z: 7, symbol: 'N', name: 'Nitrogen', mass: '14.007', en: 3.04, shells: [2, 5], category: 'Nonmetal' },
  { z: 8, symbol: 'O', name: 'Oxygen', mass: '15.999', en: 3.44, shells: [2, 6], category: 'Nonmetal' },
  { z: 9, symbol: 'F', name: 'Fluorine', mass: '18.998', en: 3.98, shells: [2, 7], category: 'Halogen' },
  { z: 10, symbol: 'Ne', name: 'Neon', mass: '20.180', en: 0, shells: [2, 8], category: 'Noble Gas' },
  { z: 11, symbol: 'Na', name: 'Sodium', mass: '22.990', en: 0.93, shells: [2, 8, 1], category: 'Alkali Metal' },
  { z: 12, symbol: 'Mg', name: 'Magnesium', mass: '24.305', en: 1.31, shells: [2, 8, 2], category: 'Alkaline Earth' },
  { z: 17, symbol: 'Cl', name: 'Chlorine', mass: '35.45', en: 3.16, shells: [2, 8, 7], category: 'Halogen' },
  { z: 20, symbol: 'Ca', name: 'Calcium', mass: '40.078', en: 1.0, shells: [2, 8, 8, 2], category: 'Alkaline Earth' },
  { z: 26, symbol: 'Fe', name: 'Iron', mass: '55.845', en: 1.83, shells: [2, 8, 14, 2], category: 'Transition Metal' },
];

const VSEPR_MODELS = [
  { formula: 'CO₂', geometry: 'Linear (180°)', bonds: '2 double covalent bonds', polarity: 'Nonpolar' },
  { formula: 'H₂O', geometry: 'Bent (~104.5°)', bonds: '2 single + 2 lone pairs', polarity: 'Polar' },
  { formula: 'BF₃', geometry: 'Trigonal Planar (120°)', bonds: '3 single covalent bonds', polarity: 'Nonpolar' },
  { formula: 'NH₃', geometry: 'Trigonal Pyramidal (~107°)', bonds: '3 single + 1 lone pair', polarity: 'Polar' },
  { formula: 'CH₄', geometry: 'Tetrahedral (109.5°)', bonds: '4 single covalent bonds', polarity: 'Nonpolar' },
];

const ORGANIC_FAMILIES = [
  { name: 'Alkane (Ethane)', formula: 'C₂H₆', group: 'C-C single bond', notes: 'Saturated hydrocarbon' },
  { name: 'Alkene (Ethene)', formula: 'C₂H₄', group: 'C=C double bond', notes: 'Unsaturated sp² carbons' },
  { name: 'Alkyne (Ethyne)', formula: 'C₂H₂', group: 'C≡C triple bond', notes: 'Linear sp carbons' },
  { name: 'Alcohol (Ethanol)', formula: 'C₂H₅OH', group: '-OH hydroxyl', notes: 'Hydrogen-bonding polar solvent' },
  { name: 'Carboxylic Acid', formula: 'CH₃COOH', group: '-COOH carboxyl', notes: 'Weak organic acid (vinegar)' },
];

export function ChemistryLabView({
  onSaveReport,
  onUpdateAiContext,
}: ChemistryLabViewProps) {
  const [subTab, setSubTab] = useState<'periodic' | 'balancer' | 'bonding' | 'solutions'>('periodic');
  const [selectedEl, setSelectedEl] = useState<ElementInfo>(ELEMENTS[3]); // Carbon
  const [equationInput, setEquationInput] = useState('H2 + O2 -> H2O');
  const [balanceResult, setBalanceResult] = useState<{
    balanced: string;
    reactionType: string;
    verified: boolean;
  } | null>(null);
  const [bondPair, setBondPair] = useState<[number, number]>([8, 10]); // Na + Cl
  const [vseprIdx, setVseprIdx] = useState(4); // CH4
  const [moles, setMoles] = useState('0.5');
  const [liters, setLiters] = useState('2.0');
  const [phVal, setPhVal] = useState(7);
  const [organicIdx, setOrganicIdx] = useState(0);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleBalance = async () => {
    setErrorText(null);
    try {
      const res = await trainingGroundService.balanceChemistryEquation(equationInput);
      setBalanceResult(res);
      onUpdateAiContext('Chemical Equation Balancer', `${res.balanced} (${res.reactionType})`);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to balance equation.');
    }
  };

  const elA = ELEMENTS[bondPair[0]] ?? ELEMENTS[0];
  const elB = ELEMENTS[bondPair[1]] ?? ELEMENTS[1];
  const deltaEn = Math.abs(elA.en - elB.en);
  const bondType =
    elA.en === 0 || elB.en === 0
      ? 'Unreactive Noble Gas'
      : deltaEn >= 1.7
        ? 'Ionic Bond (electron transfer)'
        : deltaEn >= 0.4
          ? 'Polar Covalent Bond'
          : 'Nonpolar Covalent Bond';

  const molarity = (Number(moles) || 0) / Math.max(0.01, Number(liters) || 1);
  const phLabel = phVal < 7 ? 'Acidic' : phVal === 7 ? 'Neutral' : 'Basic (Alkaline)';

  return (
    <View style={styles.container}>
      <ChemistryEnginePanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <ChemistryStationsPanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(
          [
            { id: 'periodic', label: 'Periodic Table & Atom' },
            { id: 'balancer', label: 'Equation Balancer' },
            { id: 'bonding', label: 'Geometry & Bonding' },
            { id: 'solutions', label: 'pH, Solutions & Organic' },
          ] as const
        ).map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setSubTab(t.id)}
            style={[styles.chip, subTab === t.id && styles.chipActive]}
          >
            <Text style={styles.chipText}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {subTab === 'periodic' ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>INTERACTIVE PERIODIC TABLE & ATOMIC STRUCTURE</Text>
          <View style={styles.elGrid}>
            {ELEMENTS.map((el) => (
              <Pressable
                key={el.z}
                onPress={() => {
                  setSelectedEl(el);
                  onUpdateAiContext(`Atom Explorer: ${el.name}`, `Z=${el.z}, Shells=${el.shells.join(',')}`);
                }}
                style={[styles.elCell, selectedEl.z === el.z && styles.elCellActive]}
              >
                <Text style={styles.elNum}>{el.z}</Text>
                <Text style={styles.elSym}>{el.symbol}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.atomRow}>
            <Svg width={130} height={130} viewBox="0 0 130 130">
              <Circle cx={65} cy={65} r={12} fill={THEME.colors.crimsonGlow} />
              <SvgText x={65} y={69} textAnchor="middle" fill="#fff" fontSize={10} fontWeight="bold">
                {selectedEl.symbol}
              </SvgText>
              {selectedEl.shells.map((_, idx) => (
                <Circle
                  key={`sh-${idx}`}
                  cx={65}
                  cy={65}
                  r={24 + idx * 12}
                  fill="none"
                  stroke={THEME.colors.purpleGlow}
                  strokeWidth={1.3}
                />
              ))}
            </Svg>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.elTitle}>
                {selectedEl.name} ({selectedEl.symbol})
              </Text>
              <Text style={styles.elDetail}>Atomic Number: {selectedEl.z}</Text>
              <Text style={styles.elDetail}>Atomic Mass: {selectedEl.mass} u</Text>
              <Text style={styles.elDetail}>Category: {selectedEl.category}</Text>
              <Text style={styles.elDetail}>Shells: [{selectedEl.shells.join(', ')}]</Text>
              <Text style={styles.elDetail}>
                Valence Electrons: {selectedEl.shells[selectedEl.shells.length - 1]}
              </Text>
            </View>
          </View>
        </GlassCard>
      ) : null}

      {subTab === 'balancer' ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>SAFE CHEMICAL EQUATION BALANCER</Text>
          <TextInput
            value={equationInput}
            onChangeText={setEquationInput}
            placeholder="e.g., H2 + O2 -> H2O"
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.input}
          />
          <View style={styles.wrapRow}>
            {['H2 + O2 -> H2O', 'CH4 + O2 -> CO2 + H2O', 'N2 + H2 -> NH3', 'NaOH + HCl -> NaCl + H2O'].map(
              (preset) => (
                <Pressable
                  key={preset}
                  onPress={() => setEquationInput(preset)}
                  style={styles.presetChip}
                >
                  <Text style={styles.presetText}>{preset}</Text>
                </Pressable>
              )
            )}
          </View>
          {errorText ? <ErrorMessage message={errorText} /> : null}
          <PrimaryButton title="Balance & Classify Reaction" onPress={() => void handleBalance()} />
          {balanceResult ? (
            <View style={styles.resultBox}>
              <Text style={styles.resMain}>{balanceResult.balanced}</Text>
              <Text style={styles.resSub}>Reaction Type: {balanceResult.reactionType}</Text>
            </View>
          ) : null}
        </GlassCard>
      ) : null}

      {subTab === 'bonding' ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>MOLECULAR GEOMETRY & CHEMICAL BONDING</Text>
          <View style={styles.wrapRow}>
            {VSEPR_MODELS.map((m, idx) => (
              <Pressable
                key={m.formula}
                onPress={() => setVseprIdx(idx)}
                style={[styles.presetChip, vseprIdx === idx && styles.chipActive]}
              >
                <Text style={styles.presetText}>{m.formula}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.resultBox}>
            <Text style={styles.resMain}>{VSEPR_MODELS[vseprIdx].formula} — {VSEPR_MODELS[vseprIdx].geometry}</Text>
            <Text style={styles.resSub}>
              {VSEPR_MODELS[vseprIdx].bonds} • {VSEPR_MODELS[vseprIdx].polarity}
            </Text>
          </View>

          <Text style={styles.eyebrow}>BONDING SIMULATOR (ΔEN = {deltaEn.toFixed(2)})</Text>
          <View style={styles.wrapRow}>
            <Pressable
              onPress={() => setBondPair([(bondPair[0] + 1) % ELEMENTS.length, bondPair[1]])}
              style={styles.presetChip}
            >
              <Text style={styles.presetText}>Atom A: {elA.symbol} (EN {elA.en})</Text>
            </Pressable>
            <Pressable
              onPress={() => setBondPair([bondPair[0], (bondPair[1] + 1) % ELEMENTS.length])}
              style={styles.presetChip}
            >
              <Text style={styles.presetText}>Atom B: {elB.symbol} (EN {elB.en})</Text>
            </Pressable>
          </View>
          <Text style={styles.resSub}>Predicted Bond: {bondType}</Text>
        </GlassCard>
      ) : null}

      {subTab === 'solutions' ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>SOLUTION CONCENTRATION, ACID-BASE & ORGANIC MODELS</Text>
          <View style={styles.row}>
            <TextInput
              value={moles}
              onChangeText={setMoles}
              keyboardType="numeric"
              placeholder="Moles (n)"
              placeholderTextColor={THEME.colors.textMuted}
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={liters}
              onChangeText={setLiters}
              keyboardType="numeric"
              placeholder="Volume (L)"
              placeholderTextColor={THEME.colors.textMuted}
              style={[styles.input, { flex: 1 }]}
            />
          </View>
          <Text style={styles.resMain}>Molarity (M = n/V): {molarity.toFixed(3)} mol/L</Text>

          <Text style={styles.eyebrow}>ACID-BASE pH EXPLORER: pH {phVal} ({phLabel})</Text>
          <View style={styles.wrapRow}>
            {[1, 3, 5, 7, 9, 11, 13].map((p) => (
              <Pressable
                key={p}
                onPress={() => setPhVal(p)}
                style={[styles.presetChip, phVal === p && styles.chipActive]}
              >
                <Text style={styles.presetText}>pH {p}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.eyebrow}>ORGANIC MODEL BUILDER</Text>
          <View style={styles.wrapRow}>
            {ORGANIC_FAMILIES.map((org, idx) => (
              <Pressable
                key={org.name}
                onPress={() => setOrganicIdx(idx)}
                style={[styles.presetChip, organicIdx === idx && styles.chipActive]}
              >
                <Text style={styles.presetText}>{org.formula}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.resultBox}>
            <Text style={styles.resMain}>{ORGANIC_FAMILIES[organicIdx].name}</Text>
            <Text style={styles.resSub}>
              Group: {ORGANIC_FAMILIES[organicIdx].group} • {ORGANIC_FAMILIES[organicIdx].notes}
            </Text>
          </View>
        </GlassCard>
      ) : null}

      <SecondaryButton
        title="Save Chemistry Lab Snapshot"
        onPress={() =>
          onSaveReport(
            `chem-${subTab}`,
            `Chemistry: ${selectedEl.name} / ${subTab}`,
            { subTab, element: selectedEl.symbol, equationInput, phVal },
            { balanceResult, bondType, molarity },
            `Chemistry Lab (${subTab}): ${selectedEl.name}, ${bondType}, pH ${phVal}.`
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  strip: { maxHeight: 42 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 0.8 },
  elGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  elCell: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  elCellActive: { borderColor: THEME.colors.crimsonGlow, backgroundColor: THEME.colors.crimsonMuted },
  elNum: { color: THEME.colors.textMuted, fontSize: 9 },
  elSym: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 14 },
  atomRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  elTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  elDetail: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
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
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  presetText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: 11 },
  resultBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    gap: 4,
  },
  resMain: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  resSub: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  row: { flexDirection: 'row', gap: 8 },
});
