import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';

export type ChemistryStationId = 'molecules' | 'periodic' | 'reactions' | 'solutions' | 'knowledge';

export interface ChemistryStationsPanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const STATIONS: { id: ChemistryStationId; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'molecules', label: 'Molecular Explorer', icon: 'planet-outline' },
  { id: 'periodic', label: 'Periodic Chamber', icon: 'grid-outline' },
  { id: 'reactions', label: 'Reaction Visualizer', icon: 'git-compare-outline' },
  { id: 'solutions', label: 'Solution Lab', icon: 'beaker-outline' },
  { id: 'knowledge', label: 'Knowledge Quiz', icon: 'help-circle-outline' },
];

interface MoleculeDef {
  id: string;
  formula: string;
  name: string;
  geometry: string;
  bondAngle: string;
  atoms: { label: string; x: number; y: number; z: number; r: number; color: string }[];
  bonds: [number, number][];
}

const MOLECULES: MoleculeDef[] = [
  {
    id: 'h2o',
    formula: 'H₂O',
    name: 'Water',
    geometry: 'Bent (Angular)',
    bondAngle: '104.5°',
    atoms: [
      { label: 'O', x: 0, y: -6, z: 0, r: 16, color: THEME.colors.crimsonGlow },
      { label: 'H', x: -38, y: 20, z: 12, r: 10, color: THEME.colors.cyan },
      { label: 'H', x: 38, y: 20, z: -12, r: 10, color: THEME.colors.cyan },
    ],
    bonds: [[0, 1], [0, 2]],
  },
  {
    id: 'co2',
    formula: 'CO₂',
    name: 'Carbon Dioxide',
    geometry: 'Linear',
    bondAngle: '180°',
    atoms: [
      { label: 'C', x: 0, y: 0, z: 0, r: 14, color: THEME.colors.purpleGlow },
      { label: 'O', x: -48, y: 0, z: 0, r: 15, color: THEME.colors.crimsonGlow },
      { label: 'O', x: 48, y: 0, z: 0, r: 15, color: THEME.colors.crimsonGlow },
    ],
    bonds: [[0, 1], [0, 2]],
  },
  {
    id: 'ch4',
    formula: 'CH₄',
    name: 'Methane',
    geometry: 'Tetrahedral',
    bondAngle: '109.5°',
    atoms: [
      { label: 'C', x: 0, y: 0, z: 0, r: 15, color: THEME.colors.purpleGlow },
      { label: 'H', x: 0, y: -42, z: 0, r: 9, color: THEME.colors.cyan },
      { label: 'H', x: -38, y: 24, z: 18, r: 9, color: THEME.colors.cyan },
      { label: 'H', x: 38, y: 24, z: 18, r: 9, color: THEME.colors.cyan },
      { label: 'H', x: 0, y: 20, z: -38, r: 9, color: THEME.colors.cyan },
    ],
    bonds: [[0, 1], [0, 2], [0, 3], [0, 4]],
  },
  {
    id: 'nh3',
    formula: 'NH₃',
    name: 'Ammonia',
    geometry: 'Trigonal Pyramidal',
    bondAngle: '107°',
    atoms: [
      { label: 'N', x: 0, y: -10, z: 0, r: 15, color: THEME.colors.goldGlow },
      { label: 'H', x: -38, y: 24, z: 14, r: 9, color: THEME.colors.cyan },
      { label: 'H', x: 38, y: 24, z: 14, r: 9, color: THEME.colors.cyan },
      { label: 'H', x: 0, y: 22, z: -34, r: 9, color: THEME.colors.cyan },
    ],
    bonds: [[0, 1], [0, 2], [0, 3]],
  },
];

const CHAMBER_ELEMENTS = [
  { z: 1, sym: 'H', name: 'Hydrogen', mass: '1.008 u', config: '1s¹', cat: 'Nonmetal' },
  { z: 6, sym: 'C', name: 'Carbon', mass: '12.011 u', config: '1s² 2s² 2p²', cat: 'Nonmetal' },
  { z: 7, sym: 'N', name: 'Nitrogen', mass: '14.007 u', config: '1s² 2s² 2p³', cat: 'Nonmetal' },
  { z: 8, sym: 'O', name: 'Oxygen', mass: '15.999 u', config: '1s² 2s² 2p⁴', cat: 'Nonmetal' },
  { z: 11, sym: 'Na', name: 'Sodium', mass: '22.990 u', config: '[Ne] 3s¹', cat: 'Alkali Metal' },
  { z: 17, sym: 'Cl', name: 'Chlorine', mass: '35.45 u', config: '[Ne] 3s² 3p⁵', cat: 'Halogen' },
];

const REACTIONS = [
  {
    id: 'water',
    title: 'Formation of Water',
    equation: '2H₂ + O₂ → 2H₂O',
    reactants: '4 H atoms, 2 O atoms',
    products: '4 H atoms, 2 O atoms',
    type: 'Synthesis (Simulated Model)',
  },
  {
    id: 'neutralization',
    title: 'Acid-Base Neutralization',
    equation: 'HCl + NaOH → NaCl + H₂O',
    reactants: '2 H, 1 Cl, 1 Na, 1 O',
    products: '2 H, 1 Cl, 1 Na, 1 O',
    type: 'Double Replacement (Simulated Model)',
  },
  {
    id: 'combustion',
    title: 'Complete Methane Combustion',
    equation: 'CH₄ + 2O₂ → CO₂ + 2H₂O',
    reactants: '1 C, 4 H, 4 O',
    products: '1 C, 4 H, 4 O',
    type: 'Combustion (Conceptual Balanced Equation)',
  },
];

const CHEM_QUIZ = [
  {
    q: 'What is the bond angle of a tetrahedral methane (CH₄) molecule?',
    options: ['90°', '109.5°', '180°'],
    correct: 1,
    exp: 'Four electron pairs around Carbon repel equally in 3D space at 109.5°.',
  },
  {
    q: 'On the simulated pH scale, a solution with pH 7.0 is:',
    options: ['Acidic', 'Neutral', 'Basic'],
    correct: 1,
    exp: 'Pure water at 25°C has equal [H⁺] and [OH⁻], giving pH 7.0 (neutral).',
  },
  {
    q: 'According to the Law of Conservation of Mass, in a balanced equation:',
    options: ['Atoms are created', 'Atoms are conserved', 'Molecules never change'],
    correct: 1,
    exp: 'The number of atoms of each element is identical in reactants and products.',
  },
];

export function ChemistryStationsPanel({
  onSaveReport,
  onUpdateAiContext,
}: ChemistryStationsPanelProps) {
  const [station, setStation] = useState<ChemistryStationId>('molecules');
  const [molIdx, setMolIdx] = useState(0);
  const [rotDeg, setRotDeg] = useState(0);
  const [elemIdx, setElemIdx] = useState(1);
  const [rxnIdx, setRxnIdx] = useState(0);
  const [showProducts, setShowProducts] = useState(false);

  // Solution Lab (Dilution C1*V1 = C2*V2 & Simulated pH)
  const [c1, setC1] = useState(2.0);
  const [v1, setV1] = useState(100);
  const [v2, setV2] = useState(400);
  const [simPh, setSimPh] = useState(7.0);

  // Knowledge Quiz
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const mol = MOLECULES[molIdx];
  const rotRad = (rotDeg * Math.PI) / 180;
  const projectedAtoms = mol.atoms.map((a) => {
    const px = a.x * Math.cos(rotRad) - a.z * Math.sin(rotRad);
    const pz = a.x * Math.sin(rotRad) + a.z * Math.cos(rotRad);
    const scale = 1 + pz / 220;
    return { ...a, sx: 140 + px * scale, sy: 74 + a.y * scale, sr: a.r * scale };
  });

  const elem = CHAMBER_ELEMENTS[elemIdx];
  const rxn = REACTIONS[rxnIdx];
  const c2 = (c1 * v1) / Math.max(1, v2);
  const phColor =
    simPh < 6.5 ? THEME.colors.crimsonGlow : simPh > 7.5 ? THEME.colors.purpleGlow : THEME.colors.success;

  const quizScore = CHEM_QUIZ.filter((q, idx) => quizAnswers[idx] === q.correct).length;

  const handleReset = () => {
    setRotDeg(0);
    setShowProducts(false);
    setC1(2.0);
    setV1(100);
    setV2(400);
    setSimPh(7.0);
    setQuizAnswers({});
  };

  const summary =
    station === 'molecules'
      ? `${mol.name} (${mol.formula}): ${mol.geometry}, bond angle ${mol.bondAngle}.`
      : station === 'periodic'
        ? `${elem.name} (${elem.sym}, Z=${elem.z}): ${elem.config}, ${elem.cat}.`
        : station === 'reactions'
          ? `${rxn.equation} — Reactants: ${rxn.reactants} | Products: ${rxn.products}.`
          : station === 'solutions'
            ? `Dilution: C₁V₁=C₂V₂ → C₂=${c2.toFixed(2)} M. Simulated pH=${simPh.toFixed(1)}.`
            : `Chemistry Quiz Score: ${quizScore}/${CHEM_QUIZ.length}.`;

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
        <Text style={styles.eyebrow}>KAMUI DIMENSION • INTERACTIVE CHEMISTRY LAB</Text>

        {station === 'molecules' ? (
          <View style={styles.section}>
            <View style={styles.wrapRow}>
              {MOLECULES.map((m, idx) => (
                <Pressable
                  key={m.id}
                  onPress={() => setMolIdx(idx)}
                  style={[styles.miniChip, molIdx === idx && styles.miniChipActive]}
                >
                  <Text style={styles.miniChipText}>{m.formula}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.viewport}>
              <Svg width="100%" height={148} viewBox="0 0 280 148">
                {mol.bonds.map(([a, b], i) => (
                  <Line
                    key={i}
                    x1={projectedAtoms[a].sx}
                    y1={projectedAtoms[a].sy}
                    x2={projectedAtoms[b].sx}
                    y2={projectedAtoms[b].sy}
                    stroke={THEME.colors.textSecondary}
                    strokeWidth={3}
                  />
                ))}
                {projectedAtoms.map((a, i) => (
                  <React.Fragment key={i}>
                    <Circle cx={a.sx} cy={a.sy} r={a.sr} fill={a.color} stroke={THEME.colors.textPrimary} strokeWidth={1.2} />
                    <SvgText x={a.sx - 4} y={a.sy + 4} fill={THEME.colors.deepBlack} fontSize={10} fontWeight="bold">
                      {a.label}
                    </SvgText>
                  </React.Fragment>
                ))}
              </Svg>
            </View>
            <View style={styles.btnRow}>
              <SecondaryButton title="Rotate −30°" onPress={() => setRotDeg((r) => r - 30)} style={{ flex: 1 }} />
              <SecondaryButton title="Rotate +30°" onPress={() => setRotDeg((r) => r + 30)} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}

        {station === 'periodic' ? (
          <View style={styles.section}>
            <View style={styles.wrapRow}>
              {CHAMBER_ELEMENTS.map((el, idx) => (
                <Pressable
                  key={el.sym}
                  onPress={() => setElemIdx(idx)}
                  style={[styles.miniChip, elemIdx === idx && styles.miniChipActive]}
                >
                  <Text style={styles.miniChipText}>{el.z} • {el.sym}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.infoBox}>
              <Text style={styles.bigTitle}>{elem.sym} — {elem.name}</Text>
              <Text style={styles.bodyText}>Atomic Number: {elem.z} • Mass: {elem.mass}</Text>
              <Text style={styles.bodyText}>Category: {elem.cat}</Text>
              <Text style={styles.highlightText}>Electron Config: {elem.config}</Text>
            </View>
          </View>
        ) : null}

        {station === 'reactions' ? (
          <View style={styles.section}>
            <View style={styles.wrapRow}>
              {REACTIONS.map((r, idx) => (
                <Pressable
                  key={r.id}
                  onPress={() => {
                    setRxnIdx(idx);
                    setShowProducts(false);
                  }}
                  style={[styles.miniChip, rxnIdx === idx && styles.miniChipActive]}
                >
                  <Text style={styles.miniChipText}>{r.title}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.infoBox}>
              <Text style={styles.bigTitle}>{rxn.equation}</Text>
              <Text style={styles.bodyText}>{rxn.type}</Text>
              <Text style={styles.highlightText}>
                {showProducts ? `Products: ${rxn.products} (Conserved ✓)` : `Reactants: ${rxn.reactants}`}
              </Text>
            </View>
            <PrimaryButton
              title={showProducts ? 'Show Reactants' : 'Simulate Reaction → Products'}
              onPress={() => setShowProducts((p) => !p)}
            />
          </View>
        ) : null}

        {station === 'solutions' ? (
          <View style={styles.section}>
            <Text style={styles.bodyText}>Dilution Calculator (C₁V₁ = C₂V₂): C₂ = {c2.toFixed(2)} M</Text>
            <View style={styles.btnRow}>
              <SecondaryButton title={`C₁: ${c1.toFixed(1)} M (+)`} onPress={() => setC1((v) => Math.min(6, Number((v + 0.5).toFixed(1))))} style={{ flex: 1 }} />
              <SecondaryButton title={`V₂: ${v2} mL (+)`} onPress={() => setV2((v) => Math.min(1000, v + 50))} style={{ flex: 1 }} />
            </View>
            <Text style={styles.bodyText}>Simulated pH Scale: {simPh.toFixed(1)} ({simPh < 7 ? 'Acidic' : simPh > 7 ? 'Basic' : 'Neutral'})</Text>
            <Svg width="100%" height={24} viewBox="0 0 280 24">
              <Rect x={0} y={6} width={280} height={12} rx={6} fill={THEME.colors.charcoal} stroke={THEME.colors.borderStrong} />
              <Rect x={0} y={6} width={Math.max(12, (simPh / 14) * 280)} height={12} rx={6} fill={phColor} />
            </Svg>
            <View style={styles.btnRow}>
              <SecondaryButton title="pH −1" onPress={() => setSimPh((v) => Math.max(0, Number((v - 1).toFixed(1))))} style={{ flex: 1 }} />
              <SecondaryButton title="pH +1" onPress={() => setSimPh((v) => Math.min(14, Number((v + 1).toFixed(1))))} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}

        {station === 'knowledge' ? (
          <View style={styles.section}>
            <Text style={styles.highlightText}>Score: {quizScore}/{CHEM_QUIZ.length}</Text>
            {CHEM_QUIZ.map((item, idx) => (
              <View key={item.q} style={styles.infoBox}>
                <Text style={styles.bodyText}>{idx + 1}. {item.q}</Text>
                <View style={styles.wrapRow}>
                  {item.options.map((opt, oi) => (
                    <Pressable
                      key={opt}
                      onPress={() => setQuizAnswers((prev) => ({ ...prev, [idx]: oi }))}
                      style={[
                        styles.miniChip,
                        quizAnswers[idx] === oi && {
                          borderColor: oi === item.correct ? THEME.colors.success : THEME.colors.crimsonGlow,
                        },
                      ]}
                    >
                      <Text style={styles.miniChipText}>{opt}</Text>
                    </Pressable>
                  ))}
                </View>
                {quizAnswers[idx] !== undefined ? (
                  <Text style={styles.disclaimerText}>
                    {quizAnswers[idx] === item.correct ? '✓ Correct! ' : 'Try again — '}
                    {item.exp}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        <Text style={styles.highlightText}>{summary}</Text>
        <Text style={styles.disclaimerText}>
          Safe conceptual educational simulation only — no hazardous preparation procedures.
        </Text>

        <View style={styles.btnRow}>
          <SecondaryButton title="Reset" onPress={handleReset} style={{ flex: 1 }} />
          <SecondaryButton
            title="Ask SHARINGAN AI"
            onPress={() => onUpdateAiContext(`Chemistry: ${station}`, summary)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title="Save"
            onPress={() =>
              onSaveReport(
                `chem-station-${station}`,
                `Chemistry ${station.toUpperCase()} Station`,
                { station, formula: mol.formula, element: elem.sym, simPh, c1, v1, v2 },
                { summary },
                summary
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
  stationChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  stationText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  section: { gap: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniChipActive: { borderColor: THEME.colors.purpleGlow, backgroundColor: THEME.colors.purpleMuted },
  miniChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  viewport: {
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 6,
  },
  infoBox: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  bigTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  bodyText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  highlightText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  disclaimerText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, lineHeight: 14 },
  btnRow: { flexDirection: 'row', gap: 8 },
});
