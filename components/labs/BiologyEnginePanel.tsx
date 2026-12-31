import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  calcFieldOfView,
  calcPunnettSquare,
  calcTrophicEnergy,
  pairDnaStrand,
  type MonohybridGenotype,
} from '@/services/biology/biologyEngine';

type BioEngineStationId = 'microscope' | 'genetics' | 'ecology';

export interface BiologyEnginePanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const SLIDES = [
  {
    id: 'onion',
    name: 'Onion Epidermis',
    desc: 'Plant cells with rigid cellulose walls, large central vacuoles, and peripheral nuclei.',
    kind: 'plant' as const,
  },
  {
    id: 'cheek',
    name: 'Cheek Epithelium',
    desc: 'Irregular animal cells lacking cell walls, with prominent central stained nuclei.',
    kind: 'animal' as const,
  },
  {
    id: 'blood',
    name: 'Blood Smear',
    desc: 'Biconcave erythrocytes (no nucleus at maturity) alongside larger white blood cells.',
    kind: 'blood' as const,
  },
  {
    id: 'paramecium',
    name: 'Paramecium',
    desc: 'Ciliated unicellular protist exhibiting contractile vacuoles and oral groove.',
    kind: 'protist' as const,
  },
];

const GENOTYPES: MonohybridGenotype[] = ['AA', 'Aa', 'aa'];

function MicroscopeViewport({
  slideId,
  mag,
  fovMm,
  scaleBarUm,
}: {
  slideId: string;
  mag: number;
  fovMm: number;
  scaleBarUm: number;
}) {
  const scale = mag === 1000 ? 1.35 : mag === 400 ? 1.15 : mag === 100 ? 0.92 : 0.72;
  return (
    <View style={styles.vizWrap}>
      <Svg width="100%" height={154} viewBox="0 0 280 154">
        <Circle cx={140} cy={72} r={58} fill="#07111a" stroke={THEME.colors.cyan} strokeWidth={2} />
        {slideId === 'onion' ? (
          <>
            <Rect x={140 - 42 * scale} y={72 - 22 * scale} width={38 * scale} height={22 * scale} rx={3} fill="rgba(16,185,129,0.16)" stroke={THEME.colors.success} strokeWidth={1.3} />
            <Rect x={140 - 2 * scale} y={72 - 22 * scale} width={38 * scale} height={22 * scale} rx={3} fill="rgba(16,185,129,0.16)" stroke={THEME.colors.success} strokeWidth={1.3} />
            <Rect x={140 - 24 * scale} y={72 + 2 * scale} width={44 * scale} height={22 * scale} rx={3} fill="rgba(16,185,129,0.16)" stroke={THEME.colors.success} strokeWidth={1.3} />
            <Circle cx={140 - 22 * scale} cy={72 - 11 * scale} r={3.5 * scale} fill={THEME.colors.purpleGlow} />
            <Circle cx={140 + 18 * scale} cy={72 - 11 * scale} r={3.5 * scale} fill={THEME.colors.purpleGlow} />
          </>
        ) : null}
        {slideId === 'cheek' ? (
          <>
            <Ellipse cx={125} cy={64} rx={22 * scale} ry={16 * scale} fill="rgba(164,92,255,0.18)" stroke={THEME.colors.purpleGlow} strokeWidth={1.4} />
            <Circle cx={125} cy={64} r={5 * scale} fill={THEME.colors.crimsonGlow} />
            <Ellipse cx={162} cy={84} rx={18 * scale} ry={13 * scale} fill="rgba(164,92,255,0.16)" stroke={THEME.colors.purpleGlow} strokeWidth={1.4} />
            <Circle cx={162} cy={84} r={4.2 * scale} fill={THEME.colors.crimsonGlow} />
          </>
        ) : null}
        {slideId === 'blood' ? (
          <>
            {[-24, 0, 22, -12, 14].map((dx, i) => (
              <Circle
                key={i}
                cx={140 + dx * scale}
                cy={72 + (i % 2 === 0 ? -12 : 14) * scale}
                r={8 * scale}
                fill="rgba(239,68,68,0.65)"
                stroke="#fca5a5"
                strokeWidth={1.2}
              />
            ))}
          </>
        ) : null}
        {slideId === 'paramecium' ? (
          <>
            <Ellipse cx={140} cy={72} rx={26 * scale} ry={12 * scale} fill="rgba(56,189,248,0.22)" stroke={THEME.colors.cyan} strokeWidth={1.6} />
            <Circle cx={132} cy={72} r={4 * scale} fill={THEME.colors.purpleGlow} />
            <Circle cx={152} cy={72} r={3 * scale} fill={THEME.colors.goldGlow} />
          </>
        ) : null}
        {/* Scale Bar */}
        <Line x1={206} y1={134} x2={258} y2={134} stroke="#f8fafc" strokeWidth={2} />
        <SvgText x={232} y={146} textAnchor="middle" fill={THEME.colors.textSecondary} fontSize={8}>
          {scaleBarUm} µm
        </SvgText>
        <SvgText x={14} y={146} fill={THEME.colors.textSecondary} fontSize={9}>
          {mag}× • FOV {fovMm} mm
        </SvgText>
      </Svg>
    </View>
  );
}

function EnergyPyramidSvg({ producerKcal }: { producerKcal: number }) {
  const levels = [
    { label: 'Tertiary', y: 18, w: 66, color: THEME.colors.crimsonGlow, step: 3 },
    { label: 'Secondary', y: 46, w: 112, color: THEME.colors.purpleGlow, step: 2 },
    { label: 'Primary', y: 74, w: 164, color: THEME.colors.cyan, step: 1 },
    { label: 'Producers', y: 102, w: 220, color: THEME.colors.success, step: 0 },
  ];
  return (
    <View style={styles.vizWrap}>
      <Svg width="100%" height={138} viewBox="0 0 280 138">
        {levels.map((lv) => {
          const e = calcTrophicEnergy(producerKcal, lv.step);
          const energyText = e.valid ? `${e.energyKcal} kcal` : '—';
          const x = 140 - lv.w / 2;
          return (
            <React.Fragment key={lv.label}>
              <Polygon
                points={`${x + 12},${lv.y} ${x + lv.w - 12},${lv.y} ${x + lv.w},${lv.y + 24} ${x},${lv.y + 24}`}
                fill={lv.color}
                fillOpacity={0.28}
                stroke={lv.color}
                strokeWidth={1.3}
              />
              <SvgText x={140} y={lv.y + 15} textAnchor="middle" fill="#f8fafc" fontSize={9} fontWeight="bold">
                {lv.label}: {energyText}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

export function BiologyEnginePanel({
  onSaveReport,
  onUpdateAiContext,
}: BiologyEnginePanelProps) {
  const [station, setStation] = useState<BioEngineStationId>('microscope');
  const [slideIdx, setSlideIdx] = useState(0);
  const [mag, setMag] = useState<40 | 100 | 400 | 1000>(400);
  const [dnaInput, setDnaInput] = useState('ATGCGAT');
  const [parent1, setParent1] = useState<MonohybridGenotype>('Aa');
  const [parent2, setParent2] = useState<MonohybridGenotype>('Aa');
  const [producerKcal, setProducerKcal] = useState(10000);
  const [observationNote, setObservationNote] = useState('');
  const [completed, setCompleted] = useState<Record<string, boolean>>({});

  const slide = SLIDES[slideIdx];
  const fovRes = useMemo(() => calcFieldOfView(mag), [mag]);
  const dnaRes = useMemo(() => pairDnaStrand(dnaInput), [dnaInput]);
  const punnettRes = useMemo(() => calcPunnettSquare(parent1, parent2), [parent1, parent2]);

  const summary = useMemo(() => {
    if (station === 'microscope') {
      if (!fovRes.valid) return fovRes.error;
      return `Slide: ${slide.name} @ ${mag}× • FOV = ${fovRes.fovMm} mm (${fovRes.fovUm} µm) • Scale bar = ${fovRes.scaleBarUm} µm`;
    }
    if (station === 'genetics') {
      const dnaText = dnaRes.valid
        ? `DNA 3'→5': ${dnaRes.complement} • GC: ${dnaRes.gcPercent}% • H-bonds: ${dnaRes.hydrogenBonds}`
        : dnaRes.error;
      const crossText = punnettRes.valid
        ? `Cross ${parent1}×${parent2}: ${punnettRes.dominantPercent}% Dom / ${punnettRes.recessivePercent}% Rec`
        : punnettRes.error;
      return `${dnaText} | ${crossText}`;
    }
    const sec = calcTrophicEnergy(producerKcal, 2);
    const ter = calcTrophicEnergy(producerKcal, 3);
    return `Producers ${producerKcal} kcal → Secondary ${sec.valid ? sec.energyKcal : '—'} kcal → Tertiary ${ter.valid ? ter.energyKcal : '—'} kcal (10% law)`;
  }, [dnaRes, fovRes, mag, parent1, parent2, producerKcal, punnettRes, slide.name, station]);

  const handleSave = () => {
    setCompleted((prev) => ({ ...prev, [station]: true }));
    onSaveReport(
      `bio-engine-${station}`,
      `Biology Engine: ${station.toUpperCase()}`,
      { station, slideId: slide.id, mag, dnaInput, parent1, parent2, producerKcal, observationNote },
      { summary },
      `${summary}${observationNote.trim() ? `\nStudent Observation: ${observationNote.trim()}` : ''}`
    );
  };

  return (
    <GlassCard style={styles.card}>
      <View style={styles.rowBetween}>
        <Text style={styles.eyebrow}>PHASE 5 • INTERACTIVE BIOLOGY ENGINE</Text>
        <Text style={styles.badge}>
          {Object.keys(completed).length}/3 Logged
        </Text>
      </View>

      {/* Station Switcher */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(
          [
            { id: 'microscope', label: 'Microscopy & Slides' },
            { id: 'genetics', label: 'DNA & Punnett' },
            { id: 'ecology', label: 'Energy Pyramid' },
          ] as const
        ).map((s) => (
          <Pressable
            key={s.id}
            onPress={() => setStation(s.id)}
            style={[styles.chip, station === s.id && styles.chipActive]}
            accessibilityRole="button"
          >
            <Text style={styles.chipText}>
              {s.label}{completed[s.id] ? ' ✓' : ''}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {station === 'microscope' ? (
        <View style={styles.section}>
          <Text style={styles.subLabel}>SPECIMEN STOCKROOM (PREPARED SLIDES)</Text>
          <View style={styles.wrapRow}>
            {SLIDES.map((sp, i) => (
              <Pressable
                key={sp.id}
                onPress={() => setSlideIdx(i)}
                style={[styles.miniChip, slideIdx === i && styles.miniChipActive]}
              >
                <Text style={styles.miniChipText}>{sp.name}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.wrapRow}>
            {([40, 100, 400, 1000] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => setMag(m)}
                style={[styles.miniChip, mag === m && styles.miniChipActive]}
              >
                <Text style={styles.miniChipText}>{m}×</Text>
              </Pressable>
            ))}
          </View>
          <MicroscopeViewport
            slideId={slide.id}
            mag={mag}
            fovMm={fovRes.valid ? fovRes.fovMm : 0}
            scaleBarUm={fovRes.valid ? fovRes.scaleBarUm : 0}
          />
          <Text style={styles.body}>{slide.desc}</Text>
        </View>
      ) : null}

      {station === 'genetics' ? (
        <View style={styles.section}>
          <Text style={styles.subLabel}>DNA BASE-PAIRING & GC CONTENT</Text>
          <TextInput
            value={dnaInput}
            onChangeText={setDnaInput}
            autoCapitalize="characters"
            placeholder="Enter A, T, G, C sequence"
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.input}
          />
          <View style={styles.infoBox}>
            {dnaRes.valid ? (
              <>
                <Text style={styles.body}>5&apos;→3&apos;: {dnaRes.template}</Text>
                <Text style={styles.principle}>3&apos;→5&apos;: {dnaRes.complement}</Text>
                <Text style={styles.assump}>
                  GC: {dnaRes.gcPercent}% • Hydrogen Bonds: {dnaRes.hydrogenBonds}
                </Text>
              </>
            ) : (
              <Text style={styles.errText}>{dnaRes.error}</Text>
            )}
          </View>

          <Text style={styles.subLabel}>MONOHYBRID PUNNETT CROSS</Text>
          <View style={styles.row}>
            <SecondaryButton
              title={`Parent 1: ${parent1}`}
              onPress={() => setParent1(GENOTYPES[(GENOTYPES.indexOf(parent1) + 1) % 3])}
              style={{ flex: 1 }}
            />
            <SecondaryButton
              title={`Parent 2: ${parent2}`}
              onPress={() => setParent2(GENOTYPES[(GENOTYPES.indexOf(parent2) + 1) % 3])}
              style={{ flex: 1 }}
            />
          </View>
          {punnettRes.valid ? (
            <View style={styles.punnettGrid}>
              {punnettRes.cells.map((g, idx) => (
                <View key={idx} style={styles.punnettCell}>
                  <Text style={styles.punnettText}>{g}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {station === 'ecology' ? (
        <View style={styles.section}>
          <EnergyPyramidSvg producerKcal={producerKcal} />
          <View style={styles.row}>
            <SecondaryButton
              title="Energy −50%"
              onPress={() => setProducerKcal((v) => Math.max(1000, Math.round(v / 2)))}
              style={{ flex: 1 }}
            />
            <SecondaryButton
              title="Energy +5000"
              onPress={() => setProducerKcal((v) => Math.min(50000, v + 5000))}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      ) : null}

      {/* Observation Notebook */}
      <View style={styles.section}>
        <Text style={styles.subLabel}>OBSERVATION NOTEBOOK</Text>
        <TextInput
          value={observationNote}
          onChangeText={setObservationNote}
          placeholder="Record your observation, cell shape, ratio, or hypothesis..."
          placeholderTextColor={THEME.colors.textMuted}
          multiline
          style={[styles.input, { minHeight: 54, textAlignVertical: 'top' }]}
        />
      </View>

      <Text style={styles.resultText}>{summary}</Text>
      <Text style={styles.disclaimer}>
        Educational simulation only — not intended as a clinical or medical diagnostic tool.
      </Text>

      <View style={styles.row}>
        <SecondaryButton
          title="Ask SHARINGAN AI"
          onPress={() =>
            onUpdateAiContext(
              `Biology Engine: ${station}`,
              `${summary}. Explain the biological mechanism clearly.`
            )
          }
          icon={<Ionicons name="sparkles-outline" size={14} color={THEME.colors.textPrimary} />}
          style={{ flex: 1 }}
        />
        <PrimaryButton
          title="Save Observation"
          onPress={handleSave}
          style={{ flex: 1 }}
        />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: THEME.colors.cyan, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  badge: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 10 },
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
  chipActive: { backgroundColor: THEME.colors.cyanMuted, borderColor: THEME.colors.cyan },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  section: { gap: 8 },
  subLabel: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.7 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniChipActive: { borderColor: THEME.colors.cyan, backgroundColor: THEME.colors.cyanMuted },
  miniChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  vizWrap: {
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 4,
  },
  input: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  infoBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 3,
  },
  body: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  principle: { color: THEME.colors.cyan, fontFamily: THEME.fonts.nav, fontSize: 11 },
  assump: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  errText: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  punnettGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 152, gap: 6 },
  punnettCell: {
    width: 70,
    height: 36,
    borderRadius: 8,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleGlow,
    justifyContent: 'center',
    alignItems: 'center',
  },
  punnettText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 13 },
  row: { flexDirection: 'row', gap: 8 },
  resultText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  disclaimer: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, fontStyle: 'italic' },
});
