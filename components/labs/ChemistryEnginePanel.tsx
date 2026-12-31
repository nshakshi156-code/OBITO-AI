import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  calcDilution,
  calcMolarity,
  calcPh,
  calcSolubility,
  verifyMassConservation,
} from '@/services/chemistry/chemistryEngine';

type ChemStationId = 'solubility' | 'dilution' | 'ph' | 'mass';

export interface ChemistryEnginePanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const STATION_META: Record<
  ChemStationId,
  { label: string; objective: string; equipment: string; principle: string; procedure: string }
> = {
  solubility: {
    label: 'Solubility',
    objective: 'Observe unsaturated vs. saturated aqueous salt solutions at 25°C (idealized).',
    equipment: 'Graduated beaker, Balance, Thermometer (25°C), Droppers',
    principle: 'Reference NaCl solubility ≈ 36 g / 100 mL water at 25°C',
    procedure: 'Adjust solute mass and water volume; watch crystal precipitation at saturation.',
  },
  dilution: {
    label: 'Dilution',
    objective: 'Verify conservation of solute moles during aqueous dilution.',
    equipment: 'Conical flask, Measuring cylinder, Pipette',
    principle: 'C₁V₁ = C₂V₂  •  M = n / V',
    procedure: 'Change C₁, V₁, and final volume V₂ to compute C₂ and solvent added.',
  },
  ph: {
    label: 'pH Meter',
    objective: 'Map hydrogen ion concentration [H⁺] onto the 0–14 pH scale.',
    equipment: 'Digital pH meter, Beaker, Indicator chart',
    principle: 'pH = −log₁₀[H⁺]  •  pH + pOH = 14 (at 25°C)',
    procedure: 'Step the exponent of [H⁺] to inspect acidic, neutral, and basic regimes.',
  },
  mass: {
    label: 'Mass Conservation',
    objective: 'Verify that every element has equal atom counts on both sides of an equation.',
    equipment: 'Analytical balance model, Molecular model kit',
    principle: 'Law of Conservation of Mass (atoms are conserved)',
    procedure: 'Select a reaction and adjust product coefficient to verify balance.',
  },
};

interface MassEquation {
  id: string;
  label: string;
  reactants: Record<string, number>;
  productBase: Record<string, number>;
  productFixed?: Record<string, number>;
  balancedCoeff: number;
  formula: (c: number) => string;
}

const MASS_EQUATIONS: MassEquation[] = [
  {
    id: 'water',
    label: '2H₂ + O₂ → ?H₂O',
    reactants: { H: 4, O: 2 },
    productBase: { H: 2, O: 1 },
    balancedCoeff: 2,
    formula: (c: number) => `2H₂ + O₂ → ${c}H₂O`,
  },
  {
    id: 'ammonia',
    label: 'N₂ + 3H₂ → ?NH₃',
    reactants: { N: 2, H: 6 },
    productBase: { N: 1, H: 3 },
    balancedCoeff: 2,
    formula: (c: number) => `N₂ + 3H₂ → ${c}NH₃`,
  },
  {
    id: 'methane',
    label: 'CH₄ + 2O₂ → CO₂ + ?H₂O',
    reactants: { C: 1, H: 4, O: 4 },
    productFixed: { C: 1, O: 2 },
    productBase: { H: 2, O: 1 },
    balancedCoeff: 2,
    formula: (c: number) => `CH₄ + 2O₂ → CO₂ + ${c}H₂O`,
  },
];

function BeakerSvg({
  fillRatio,
  liquidColor,
  liquidOpacity,
  crystalsCount,
  label,
}: {
  fillRatio: number;
  liquidColor: string;
  liquidOpacity: number;
  crystalsCount: number;
  label: string;
}) {
  const clamped = Math.max(0.1, Math.min(0.92, fillRatio));
  const liquidHeight = clamped * 78;
  const liquidY = 98 - liquidHeight;

  return (
    <View style={styles.vizWrap}>
      <Svg width="100%" height={122} viewBox="0 0 280 122">
        {/* Beaker body */}
        <Rect
          x={96}
          y={18}
          width={88}
          height={82}
          rx={6}
          fill="#0d111a"
          stroke={THEME.colors.borderStrong}
          strokeWidth={2}
        />
        {/* Liquid */}
        <Rect
          x={99}
          y={liquidY}
          width={82}
          height={liquidHeight}
          rx={3}
          fill={liquidColor}
          fillOpacity={liquidOpacity}
        />
        {/* Graduation ticks */}
        {[34, 50, 66, 82].map((y, idx) => (
          <React.Fragment key={`tick-${y}`}>
            <Line x1={100} y1={y} x2={114} y2={y} stroke="#94a3b8" strokeWidth={1} />
            <SvgText x={118} y={y + 3} fill="#94a3b8" fontSize={7}>
              {(4 - idx) * 100}
            </SvgText>
          </React.Fragment>
        ))}
        {/* Undissolved precipitate crystals */}
        {Array.from({ length: Math.min(10, crystalsCount) }).map((_, i) => (
          <Circle
            key={`cr-${i}`}
            cx={108 + (i % 5) * 14 + Math.floor(i / 5) * 5}
            cy={93 - Math.floor(i / 5) * 5}
            r={3.2}
            fill="#f8fafc"
            fillOpacity={0.9}
          />
        ))}
        {/* Label */}
        <SvgText x={140} y={114} textAnchor="middle" fill={THEME.colors.textSecondary} fontSize={9}>
          {label}
        </SvgText>
      </Svg>
    </View>
  );
}

function PhScaleSvg({ ph }: { ph: number }) {
  const markerX = 24 + (Math.max(0, Math.min(14, ph)) / 14) * 232;
  return (
    <View style={styles.vizWrap}>
      <Svg width="100%" height={92} viewBox="0 0 280 92">
        <Defs>
          <LinearGradient id="phGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#ef4444" />
            <Stop offset="25%" stopColor="#f59e0b" />
            <Stop offset="50%" stopColor="#22c55e" />
            <Stop offset="75%" stopColor="#3b82f6" />
            <Stop offset="100%" stopColor="#8b5cf6" />
          </LinearGradient>
        </Defs>
        <Rect x={24} y={32} width={232} height={18} rx={6} fill="url(#phGrad)" />
        {/* Marker needle */}
        <Line x1={markerX} y1={18} x2={markerX} y2={58} stroke="#ffffff" strokeWidth={2.5} />
        <Circle cx={markerX} cy={18} r={4} fill="#ffffff" />
        {[0, 3, 7, 10, 14].map((tick) => {
          const tx = 24 + (tick / 14) * 232;
          return (
            <SvgText key={`ph-${tick}`} x={tx} y={70} textAnchor="middle" fill={THEME.colors.textSecondary} fontSize={9}>
              {tick}
            </SvgText>
          );
        })}
        <SvgText x={42} y={84} fill="#f87171" fontSize={8}>Acidic</SvgText>
        <SvgText x={140} y={84} textAnchor="middle" fill="#4ade80" fontSize={8}>Neutral</SvgText>
        <SvgText x={238} y={84} textAnchor="end" fill="#a78bfa" fontSize={8}>Basic</SvgText>
      </Svg>
    </View>
  );
}

export function ChemistryEnginePanel({
  onSaveReport,
  onUpdateAiContext,
}: ChemistryEnginePanelProps) {
  const [stationId, setStationId] = useState<ChemStationId>('solubility');
  // Solubility state
  const [soluteG, setSoluteG] = useState(24);
  const [waterMl, setWaterMl] = useState(100);
  // Dilution state
  const [c1M, setC1M] = useState(2.0);
  const [v1Ml, setV1Ml] = useState(100);
  const [v2Ml, setV2Ml] = useState(250);
  // pH state (exponent p in [H+] = 10^-p)
  const [phExp, setPhExp] = useState(7);
  // Mass conservation state
  const [eqIdx, setEqIdx] = useState(0);
  const [prodCoeff, setProdCoeff] = useState(2);

  const meta = STATION_META[stationId];

  const computed = useMemo(() => {
    if (stationId === 'solubility') {
      const r = calcSolubility(soluteG, waterMl, 36);
      if (!r.valid) return { summary: r.error, assumptions: '', valid: false, detail: {} as Record<string, unknown> };
      return {
        valid: true,
        summary: `Dissolved: ${r.dissolvedG.toFixed(1)} g • Undissolved: ${r.undissolvedG.toFixed(1)} g • ${r.saturated ? 'SATURATED' : 'UNSATURATED'}`,
        assumptions: r.assumptions,
        detail: {
          fillRatio: waterMl / 300,
          crystalsCount: r.undissolvedG > 0 ? Math.max(2, Math.round(r.undissolvedG / 4)) : 0,
          maxDissolvableG: r.maxDissolvableG,
        },
      };
    }
    if (stationId === 'dilution') {
      const d = calcDilution(c1M, v1Ml, v2Ml);
      const mols = (c1M * v1Ml) / 1000;
      const m = calcMolarity(mols, v2Ml / 1000);
      if (!d.valid) return { summary: d.error, assumptions: '', valid: false, detail: {} as Record<string, unknown> };
      const molarityText = m.valid ? `${m.molarityM.toFixed(3)} mol/L` : '—';
      return {
        valid: true,
        summary: `C₂ = ${d.c2M.toFixed(3)} M • Solvent added = ${d.solventAddedMl.toFixed(0)} mL • M = ${molarityText}`,
        assumptions: d.assumptions,
        detail: { fillRatio: v2Ml / 400, c2M: d.c2M },
      };
    }
    if (stationId === 'ph') {
      const hConc = Math.pow(10, -phExp);
      const r = calcPh(hConc);
      if (!r.valid) return { summary: r.error, assumptions: '', valid: false, detail: {} as Record<string, unknown> };
      return {
        valid: true,
        summary: `pH = ${r.ph.toFixed(2)} • pOH = ${r.poh.toFixed(2)} • ${r.classification} ([H⁺] = 10⁻${phExp} M)`,
        assumptions: r.assumptions,
        detail: { ph: r.ph, classification: r.classification },
      };
    }
    const eq = MASS_EQUATIONS[eqIdx];
    const products: Record<string, number> = { ...(eq.productFixed ?? {}) };
    for (const [el, count] of Object.entries(eq.productBase)) {
      products[el] = (products[el] ?? 0) + count * prodCoeff;
    }
    const check = verifyMassConservation(eq.reactants, products);
    return {
      valid: true,
      summary: check.balanced
        ? `BALANCED: ${eq.formula(prodCoeff)} — all atoms conserved.`
        : `UNBALANCED: ${check.mismatches.join(', ')}`,
      assumptions: 'Idealized stoichiometric atom-count model; closed system with no mass loss.',
      detail: { balanced: check.balanced, reactants: eq.reactants, products, formula: eq.formula(prodCoeff) },
    };
  }, [c1M, eqIdx, phExp, prodCoeff, soluteG, stationId, v1Ml, v2Ml, waterMl]);

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 4 • INTERACTIVE CHEMISTRY ENGINE (SIMULATED)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(Object.keys(STATION_META) as ChemStationId[]).map((id) => (
          <Pressable
            key={id}
            onPress={() => setStationId(id)}
            style={[styles.chip, stationId === id && styles.chipActive]}
            accessibilityRole="button"
          >
            <Text style={styles.chipText}>{STATION_META[id].label}</Text>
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

      {/* Station Visualization */}
      {stationId === 'solubility' ? (
        <BeakerSvg
          fillRatio={Number(computed.detail.fillRatio ?? 0.35)}
          liquidColor="#38bdf8"
          liquidOpacity={0.3 + Math.min(0.45, soluteG / 100)}
          crystalsCount={Number(computed.detail.crystalsCount ?? 0)}
          label={`${waterMl} mL H₂O • ${soluteG} g salt`}
        />
      ) : null}

      {stationId === 'dilution' ? (
        <BeakerSvg
          fillRatio={Number(computed.detail.fillRatio ?? 0.5)}
          liquidColor={THEME.colors.purpleGlow}
          liquidOpacity={Math.max(0.18, Math.min(0.85, Number(computed.detail.c2M ?? 0.5) / 2.5))}
          crystalsCount={0}
          label={`V₂ = ${v2Ml} mL • C₂ = ${Number(computed.detail.c2M ?? 0).toFixed(2)} M`}
        />
      ) : null}

      {stationId === 'ph' ? <PhScaleSvg ph={Number(computed.detail.ph ?? 7)} /> : null}

      {stationId === 'mass' ? (
        <View style={styles.massBox}>
          <Text style={styles.massFormula}>{String(computed.detail.formula ?? '')}</Text>
          <View style={styles.wrapRow}>
            {Object.entries((computed.detail.reactants as Record<string, number>) ?? {}).map(([el, rCount]) => {
              const pCount = ((computed.detail.products as Record<string, number>) ?? {})[el] ?? 0;
              const ok = rCount === pCount;
              return (
                <View key={el} style={[styles.atomBadge, ok ? styles.atomOk : styles.atomBad]}>
                  <Text style={styles.atomBadgeText}>
                    {el}: {rCount} → {pCount}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Parameter Steppers */}
      {stationId === 'solubility' ? (
        <View style={styles.row}>
          <SecondaryButton
            title={`Salt: ${soluteG} g (+12)`}
            onPress={() => setSoluteG((v) => (v >= 120 ? 12 : v + 12))}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title={`Water: ${waterMl} mL (+50)`}
            onPress={() => setWaterMl((v) => (v >= 300 ? 50 : v + 50))}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {stationId === 'dilution' ? (
        <View style={styles.col}>
          <View style={styles.row}>
            <SecondaryButton
              title={`C₁: ${c1M.toFixed(1)} M (+)`}
              onPress={() => setC1M((v) => (v >= 4.0 ? 0.5 : Number((v + 0.5).toFixed(1))))}
              style={{ flex: 1 }}
            />
            <SecondaryButton
              title={`V₁: ${v1Ml} mL (+)`}
              onPress={() =>
                setV1Ml((v) => {
                  const next = v >= 200 ? 50 : v + 50;
                  if (v2Ml < next) setV2Ml(next);
                  return next;
                })
              }
              style={{ flex: 1 }}
            />
          </View>
          <View style={styles.row}>
            <SecondaryButton
              title={`V₂: ${v2Ml} mL (−)`}
              onPress={() => setV2Ml((v) => Math.max(v1Ml, v - 50))}
              style={{ flex: 1 }}
            />
            <SecondaryButton
              title={`V₂: ${v2Ml} mL (+)`}
              onPress={() => setV2Ml((v) => Math.min(400, v + 50))}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      ) : null}

      {stationId === 'ph' ? (
        <View style={styles.row}>
          <SecondaryButton
            title="More Acidic (pH −)"
            onPress={() => setPhExp((v) => Math.max(1, v - 1))}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title="More Basic (pH +)"
            onPress={() => setPhExp((v) => Math.min(13, v + 1))}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {stationId === 'mass' ? (
        <View style={styles.row}>
          <SecondaryButton
            title="Next Equation"
            onPress={() => {
              const nextIdx = (eqIdx + 1) % MASS_EQUATIONS.length;
              setEqIdx(nextIdx);
              setProdCoeff(1);
            }}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title={`Coeff: ${prodCoeff} (Cycle)`}
            onPress={() => setProdCoeff((c) => (c >= 4 ? 1 : c + 1))}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      <Text style={styles.resultText}>{computed.summary}</Text>
      <Text style={styles.assumpText}>Assumptions: {computed.assumptions}</Text>
      <Text style={styles.safetyNote}>
        Safety Note: Idealized educational simulation only. No hazardous chemical preparation instructions are provided.
      </Text>

      <View style={styles.row}>
        <SecondaryButton
          title="Ask SHARINGAN AI"
          onPress={() =>
            onUpdateAiContext(
              `Chemistry Engine: ${meta.label}`,
              `${meta.principle}. Current result: ${computed.summary}. Explain the concept safely.`
            )
          }
          icon={<Ionicons name="sparkles-outline" size={14} color={THEME.colors.textPrimary} />}
          style={{ flex: 1 }}
        />
        <PrimaryButton
          title="Save Experiment"
          onPress={() =>
            onSaveReport(
              `chem-engine-${stationId}`,
              `Chemistry Engine: ${meta.label}`,
              { stationId, soluteG, waterMl, c1M, v1Ml, v2Ml, phExp, eqIdx, prodCoeff },
              { summary: computed.summary, detail: computed.detail },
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
  chipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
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
  vizWrap: {
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 4,
  },
  massBox: {
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 12,
    gap: 8,
    alignItems: 'center',
  },
  massFormula: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  atomBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  atomOk: { backgroundColor: 'rgba(34,197,94,0.16)', borderColor: '#22c55e' },
  atomBad: { backgroundColor: 'rgba(239,68,68,0.18)', borderColor: '#ef4444' },
  atomBadgeText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  row: { flexDirection: 'row', gap: 8 },
  col: { gap: 8 },
  resultText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  assumpText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  safetyNote: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, fontStyle: 'italic' },
});
