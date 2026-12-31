import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';

export type BiologyStationId = 'anatomy' | 'cells' | 'microscopy' | 'genetics' | 'ecology';

export interface BiologyStationsPanelProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const STATIONS: { id: BiologyStationId; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'anatomy', label: 'Human Anatomy', icon: 'body-outline' },
  { id: 'cells', label: 'Cell Explorer', icon: 'ellipse-outline' },
  { id: 'microscopy', label: 'Microscopy', icon: 'eye-outline' },
  { id: 'genetics', label: 'Genetics & DNA', icon: 'git-network-outline' },
  { id: 'ecology', label: 'Ecology', icon: 'leaf-outline' },
];

const ORGANS = [
  { id: 'brain', name: 'Brain', system: 'Nervous System', desc: 'Processes sensory data, memory, cognition, and motor coordination.', x: 140, y: 26, color: THEME.colors.purpleGlow },
  { id: 'heart', name: 'Heart', system: 'Circulatory System', desc: 'Four-chambered muscular pump circulating oxygenated and deoxygenated blood.', x: 136, y: 66, color: THEME.colors.crimsonGlow },
  { id: 'lungs', name: 'Lungs', system: 'Respiratory System', desc: 'Facilitate O₂ intake and CO₂ release across millions of alveoli.', x: 158, y: 64, color: THEME.colors.cyan },
  { id: 'liver', name: 'Liver', system: 'Digestive System', desc: 'Filters blood, produces bile, and regulates metabolic nutrients.', x: 126, y: 94, color: THEME.colors.goldGlow },
  { id: 'kidneys', name: 'Kidneys', system: 'Excretory System', desc: 'Filter metabolic wastes from blood and balance water/electrolytes.', x: 154, y: 108, color: THEME.colors.success },
];

const CELL_ORGANELLES = [
  { id: 'nucleus', name: 'Nucleus', plantOnly: false, desc: 'Houses chromosomal DNA and directs protein synthesis and cell division.' },
  { id: 'mitochondria', name: 'Mitochondria', plantOnly: false, desc: 'Generates ATP through aerobic cellular respiration.' },
  { id: 'membrane', name: 'Cell Membrane', plantOnly: false, desc: 'Selectively permeable phospholipid bilayer regulating transport.' },
  { id: 'chloroplast', name: 'Chloroplast', plantOnly: true, desc: 'Site of photosynthesis; converts light energy into glucose.' },
  { id: 'cellwall', name: 'Cell Wall', plantOnly: true, desc: 'Rigid cellulose barrier providing structural support to plant cells.' },
];

const MICRO_SPECIMENS = [
  { id: 'onion', name: 'Onion Epidermal Cell', desc: 'Rectangular plant cells with clear cell walls and central nuclei.' },
  { id: 'blood', name: 'Red Blood Cells', desc: 'Biconcave discs lacking nuclei at maturity to maximize O₂ transport.' },
  { id: 'paramecium', name: 'Paramecium (Protist)', desc: 'Single-celled organism using hair-like cilia for movement.' },
];

const TROPHIC_LEVELS = [
  { level: 'Producer (Plants / Algae)', energy: '100% (1000 kcal)', role: 'Captures solar energy via photosynthesis.' },
  { level: 'Primary Consumer (Herbivore)', energy: '10% (100 kcal)', role: 'Feeds directly on producers.' },
  { level: 'Secondary Consumer (Carnivore)', energy: '1% (10 kcal)', role: 'Preys on primary consumers.' },
  { level: 'Decomposers (Fungi / Bacteria)', energy: 'Recycles Matter', role: 'Breaks down dead matter, returning nutrients to soil.' },
];

const BIO_QUIZ = [
  {
    q: 'Which organelle is present in plant cells but absent in animal cells?',
    options: ['Mitochondria', 'Chloroplast', 'Nucleus'],
    correct: 1,
    exp: 'Chloroplasts perform photosynthesis and are found in plant/algal cells.',
  },
  {
    q: 'In DNA, Adenine (A) always pairs with:',
    options: ['Cytosine (C)', 'Guanine (G)', 'Thymine (T)'],
    correct: 2,
    exp: 'Complementary base pairing links A–T and G–C via hydrogen bonds.',
  },
];

export function BiologyStationsPanel({
  onSaveReport,
  onUpdateAiContext,
}: BiologyStationsPanelProps) {
  const [station, setStation] = useState<BiologyStationId>('anatomy');
  const [organId, setOrganId] = useState('heart');
  const [cellType, setCellType] = useState<'animal' | 'plant'>('plant');
  const [organelleId, setOrganelleId] = useState('nucleus');
  const [mag, setMag] = useState<40 | 100 | 400 | 1000>(400);
  const [specIdx, setSpecIdx] = useState(0);
  const [dnaRot, setDnaRot] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [speaking, setSpeaking] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const organ = ORGANS.find((o) => o.id === organId) ?? ORGANS[1];
  const activeOrgList = CELL_ORGANELLES.filter((o) => cellType === 'plant' || !o.plantOnly);
  const organelle = activeOrgList.find((o) => o.id === organelleId) ?? activeOrgList[0];
  const specimen = MICRO_SPECIMENS[specIdx];

  const summary =
    station === 'anatomy'
      ? `${organ.name} (${organ.system}): ${organ.desc}`
      : station === 'cells'
        ? `${cellType.toUpperCase()} Cell — ${organelle.name}: ${organelle.desc}`
        : station === 'microscopy'
          ? `Microscopy (${mag}×): ${specimen.name} — ${specimen.desc}`
          : station === 'genetics'
            ? 'DNA Double Helix: A–T & G–C base pairing. Punnett Tt×Tt yields 1 TT : 2 Tt : 1 tt.'
            : 'Ecology 10% Energy Rule: Producers (100%) → Primary (10%) → Secondary (1%).';

  const handleNarrate = () => {
    try {
      if (speaking) {
        Speech.stop();
        setSpeaking(false);
      } else {
        setSpeaking(true);
        Speech.speak(summary, {
          onDone: () => setSpeaking(false),
          onError: () => setSpeaking(false),
        });
      }
    } catch {
      setSpeaking(false);
    }
  };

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
        <Text style={styles.eyebrow}>KAMUI DIMENSION • INTERACTIVE BIOLOGY LAB</Text>

        {station === 'anatomy' ? (
          <View style={styles.section}>
            <View style={styles.viewport}>
              <Svg width="100%" height={144} viewBox="0 0 280 144">
                <Circle cx={140} cy={26} r={14 * zoom} fill="rgba(164,92,255,0.2)" stroke={THEME.colors.purpleGlow} />
                <Rect x={112} y={44} width={56} height={74} rx={18} fill="rgba(255,255,255,0.06)" stroke={THEME.colors.borderStrong} />
                {ORGANS.map((o) => (
                  <Circle
                    key={o.id}
                    cx={o.x}
                    cy={o.y}
                    r={organ.id === o.id ? 9 * zoom : 6}
                    fill={o.color}
                    stroke={organ.id === o.id ? THEME.colors.textPrimary : 'none'}
                    strokeWidth={1.5}
                    onPress={() => setOrganId(o.id)}
                  />
                ))}
                <SvgText x={12} y={134} fill={THEME.colors.textSecondary} fontSize={10}>
                  Selected: {organ.name} ({organ.system})
                </SvgText>
              </Svg>
            </View>
            <View style={styles.wrapRow}>
              {ORGANS.map((o) => (
                <Pressable key={o.id} onPress={() => setOrganId(o.id)} style={[styles.miniChip, organ.id === o.id && styles.miniChipActive]}>
                  <Text style={styles.miniChipText}>{o.name}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.btnRow}>
              <SecondaryButton title="Zoom −" onPress={() => setZoom((z) => Math.max(0.85, Number((z - 0.1).toFixed(2))))} style={{ flex: 1 }} />
              <SecondaryButton title="Zoom +" onPress={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}

        {station === 'cells' ? (
          <View style={styles.section}>
            <View style={styles.btnRow}>
              <SecondaryButton title={`Plant Cell ${cellType === 'plant' ? '✓' : ''}`} onPress={() => setCellType('plant')} style={{ flex: 1 }} />
              <SecondaryButton title={`Animal Cell ${cellType === 'animal' ? '✓' : ''}`} onPress={() => setCellType('animal')} style={{ flex: 1 }} />
            </View>
            <View style={styles.viewport}>
              <Svg width="100%" height={130} viewBox="0 0 280 130">
                {cellType === 'plant' ? (
                  <Rect x={48} y={16} width={184} height={98} rx={16} fill="rgba(16,185,129,0.14)" stroke={THEME.colors.success} strokeWidth={2.5} />
                ) : (
                  <Ellipse cx={140} cy={65} rx={88} ry={48} fill="rgba(56,189,248,0.12)" stroke={THEME.colors.cyan} strokeWidth={2} />
                )}
                <Circle cx={116} cy={62} r={18} fill={THEME.colors.purpleMuted} stroke={THEME.colors.purpleGlow} strokeWidth={1.6} />
                <SvgText x={98} y={66} fill={THEME.colors.textPrimary} fontSize={9}>Nucleus</SvgText>
                <Ellipse cx={176} cy={48} rx={16} ry={8} fill={THEME.colors.crimsonMuted} stroke={THEME.colors.crimsonGlow} strokeWidth={1.3} />
                {cellType === 'plant' ? (
                  <Ellipse cx={174} cy={84} rx={18} ry={9} fill="rgba(16,185,129,0.35)" stroke={THEME.colors.success} strokeWidth={1.3} />
                ) : null}
              </Svg>
            </View>
            <View style={styles.wrapRow}>
              {activeOrgList.map((o) => (
                <Pressable key={o.id} onPress={() => setOrganelleId(o.id)} style={[styles.miniChip, organelle.id === o.id && styles.miniChipActive]}>
                  <Text style={styles.miniChipText}>{o.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {station === 'microscopy' ? (
          <View style={styles.section}>
            <View style={styles.wrapRow}>
              {MICRO_SPECIMENS.map((sp, idx) => (
                <Pressable key={sp.id} onPress={() => setSpecIdx(idx)} style={[styles.miniChip, specIdx === idx && styles.miniChipActive]}>
                  <Text style={styles.miniChipText}>{sp.name}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.wrapRow}>
              {([40, 100, 400, 1000] as const).map((m) => (
                <Pressable key={m} onPress={() => setMag(m)} style={[styles.miniChip, mag === m && styles.miniChipActive]}>
                  <Text style={styles.miniChipText}>{m}×</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.viewport}>
              <Svg width="100%" height={120} viewBox="0 0 280 120">
                <Circle cx={140} cy={60} r={50} fill="rgba(56,189,248,0.1)" stroke={THEME.colors.cyan} strokeWidth={2} />
                <Circle cx={128} cy={54} r={mag === 1000 ? 18 : mag === 400 ? 14 : mag === 100 ? 10 : 7} fill={THEME.colors.purpleMuted} stroke={THEME.colors.purpleGlow} />
                <Circle cx={158} cy={68} r={mag === 1000 ? 14 : mag === 400 ? 11 : 7} fill={THEME.colors.crimsonMuted} stroke={THEME.colors.crimsonGlow} />
                <SvgText x={12} y={114} fill={THEME.colors.textSecondary} fontSize={10}>Magnification: {mag}× • {specimen.name}</SvgText>
              </Svg>
            </View>
          </View>
        ) : null}

        {station === 'genetics' ? (
          <View style={styles.section}>
            <View style={styles.viewport}>
              <Svg width="100%" height={120} viewBox="0 0 280 120">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                  const x = 32 + i * 36;
                  const offset = Math.sin(i * 0.9 + dnaRot) * 24;
                  return (
                    <React.Fragment key={i}>
                      <Line x1={x} y1={60 - offset} x2={x} y2={60 + offset} stroke={THEME.colors.goldGlow} strokeWidth={1.6} opacity={0.75} />
                      <Circle cx={x} cy={60 - offset} r={6} fill={THEME.colors.purpleGlow} />
                      <Circle cx={x} cy={60 + offset} r={6} fill={THEME.colors.cyan} />
                    </React.Fragment>
                  );
                })}
                <SvgText x={16} y={114} fill={THEME.colors.textSecondary} fontSize={10}>DNA Double Helix • Base Pairs: A–T, G–C</SvgText>
              </Svg>
            </View>
            <SecondaryButton title="Rotate DNA Helix" onPress={() => setDnaRot((r) => r + 0.6)} />
            <View style={styles.infoBox}>
              <Text style={styles.bodyText}>Punnett Square (Tt × Tt): TT (25%) • Tt (50%) • tt (25%)</Text>
            </View>
          </View>
        ) : null}

        {station === 'ecology' ? (
          <View style={styles.section}>
            {TROPHIC_LEVELS.map((t) => (
              <View key={t.level} style={styles.infoBox}>
                <Text style={styles.highlightText}>{t.level} — {t.energy}</Text>
                <Text style={styles.bodyText}>{t.role}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Quick Biology Quiz */}
        <View style={styles.infoBox}>
          <Text style={styles.eyebrow}>QUICK CHECK</Text>
          {BIO_QUIZ.map((item, idx) => (
            <View key={item.q} style={{ gap: 4 }}>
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
            </View>
          ))}
        </View>

        <Text style={styles.highlightText}>{summary}</Text>
        <Text style={styles.disclaimerText}>
          Educational model only — not intended as a clinical or medical diagnostic tool.
        </Text>

        <View style={styles.btnRow}>
          <SecondaryButton title={speaking ? 'Stop Voice' : 'Narrate'} onPress={handleNarrate} style={{ flex: 1 }} />
          <SecondaryButton title="SHARINGAN AI" onPress={() => onUpdateAiContext(`Biology: ${station}`, summary)} style={{ flex: 1 }} />
          <PrimaryButton
            title="Save"
            onPress={() =>
              onSaveReport(
                `bio-station-${station}`,
                `Biology ${station.toUpperCase()} Station`,
                { station, organId, cellType, organelleId, mag },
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
  stationChipActive: { backgroundColor: THEME.colors.cyanMuted, borderColor: THEME.colors.cyan },
  stationText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.cyan, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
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
  miniChipActive: { borderColor: THEME.colors.cyan, backgroundColor: THEME.colors.cyanMuted },
  miniChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  viewport: {
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 6,
  },
  infoBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  bodyText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  highlightText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  disclaimerText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, lineHeight: 14 },
  btnRow: { flexDirection: 'row', gap: 8 },
});
