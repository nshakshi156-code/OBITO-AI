import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { ProgressBar, SecondaryButton } from '@/components/common';
import { BiologyEnginePanel } from '@/components/labs/BiologyEnginePanel';
import { BiologyStationsPanel } from '@/components/labs/BiologyStationsPanel';
import { THEME } from '@/constants/theme';

export interface BiologyLabViewProps {
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const ORGANELLES = [
  { id: 'nucleus', name: 'Nucleus', detail: 'Stores genetic DNA and coordinates cell growth and division.' },
  { id: 'mitochondria', name: 'Mitochondria', detail: 'Site of aerobic cellular respiration and ATP energy synthesis.' },
  { id: 'chloroplast', name: 'Chloroplast (Plant)', detail: 'Contains chlorophyll to convert light energy into glucose via photosynthesis.' },
  { id: 'vacuole', name: 'Central Vacuole', detail: 'Maintains turgor pressure and stores water, ions, and nutrients.' },
];

const ORGAN_SYSTEMS = [
  { name: 'Circulatory System', organs: 'Heart, Arteries, Veins, Blood', role: 'Transports O₂, nutrients, and hormones across tissues.' },
  { name: 'Respiratory System', organs: 'Trachea, Bronchi, Lungs, Alveoli', role: 'Performs O₂ / CO₂ gas exchange via alveolar diffusion.' },
  { name: 'Nervous System', organs: 'Brain, Spinal Cord, Neurons', role: 'Transmits electrical action potentials for rapid coordination.' },
  { name: 'Digestive System', organs: 'Stomach, Small Intestine, Liver', role: 'Breaks down macromolecules enzymatically for absorption.' },
];

const MICROBES = [
  { name: 'Bacteria (Prokaryote)', structure: 'Peptidoglycan cell wall, circular nucleoid DNA, 70S ribosomes', note: 'Reproduces via binary fission.' },
  { name: 'Virus (Acellular)', structure: 'Protein capsid + DNA or RNA core (some enveloped)', note: 'Requires a living host cell to replicate.' },
  { name: 'Fungi (Eukaryote)', structure: 'Chitin cell wall, membrane-bound nucleus, hyphae', note: 'Heterotrophic decomposers (e.g., yeast, molds).' },
];

export function BiologyLabView({
  onSaveReport,
  onUpdateAiContext,
}: BiologyLabViewProps) {
  const [subTab, setSubTab] = useState<'microscope' | 'genetics' | 'anatomy' | 'ecology'>('microscope');
  const [cellType, setCellType] = useState<'plant' | 'animal'>('plant');
  const [zoom, setZoom] = useState<1 | 1.25 | 1.5>(1);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [selectedOrg, setSelectedOrg] = useState(ORGANELLES[0]);

  const [dnaStrand, setDnaStrand] = useState('ATGCGAT');
  const [crossType, setCrossType] = useState<'Aa_x_Aa' | 'AA_x_aa' | 'Aa_x_aa'>('Aa_x_Aa');
  const [lightLevel, setLightLevel] = useState(70);
  const [co2Level, setCo2Level] = useState(60);
  const [systemIdx, setSystemIdx] = useState(0);

  const complementMap: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };
  const complementaryStrand = dnaStrand
    .split('')
    .map((b) => complementMap[b] ?? '?')
    .join('');

  const punnett =
    crossType === 'Aa_x_Aa'
      ? { cells: ['AA', 'Aa', 'Aa', 'aa'], ratio: '3 Dominant : 1 Recessive (75% : 25%)' }
      : crossType === 'AA_x_aa'
        ? { cells: ['Aa', 'Aa', 'Aa', 'Aa'], ratio: '100% Heterozygous Dominant (Aa)' }
        : { cells: ['Aa', 'aa', 'Aa', 'aa'], ratio: '1 Dominant : 1 Recessive (50% : 50%)' };

  const photoRate = Math.min(100, Math.round((lightLevel * 0.55 + co2Level * 0.45)));

  return (
    <View style={styles.container}>
      <BiologyEnginePanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <BiologyStationsPanel
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(
          [
            { id: 'microscope', label: 'Microscope & Cells' },
            { id: 'genetics', label: 'DNA & Genetics' },
            { id: 'anatomy', label: 'Human Anatomy' },
            { id: 'ecology', label: 'Photosynthesis & Ecology' },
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

      {subTab === 'microscope' ? (
        <GlassCard style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.eyebrow}>INTERACTIVE MICROSCOPE ({Math.round(zoom * 100)}x)</Text>
            <View style={styles.ctrlRow}>
              <Pressable onPress={() => setCellType(cellType === 'plant' ? 'animal' : 'plant')} style={styles.miniBtn}>
                <Text style={styles.miniText}>{cellType === 'plant' ? 'Plant' : 'Animal'}</Text>
              </Pressable>
              <Pressable onPress={() => setZoom(zoom === 1 ? 1.25 : zoom === 1.25 ? 1.5 : 1)} style={styles.miniBtn}>
                <Ionicons name="search" size={14} color={THEME.colors.textPrimary} />
              </Pressable>
              <Pressable onPress={() => setRotationDeg((r) => (r + 30) % 360)} style={styles.miniBtn}>
                <Ionicons name="refresh" size={14} color={THEME.colors.textPrimary} />
              </Pressable>
            </View>
          </View>

          <View style={styles.scopeFrame}>
            <View style={{ transform: [{ scale: zoom }, { rotate: `${rotationDeg}deg` }] }}>
              <Svg width={220} height={150} viewBox="0 0 220 150">
                {cellType === 'plant' ? (
                  <Rect x={25} y={18} width={170} height={114} rx={18} fill="rgba(16,185,129,0.10)" stroke={THEME.colors.success} strokeWidth={2.5} />
                ) : (
                  <Ellipse cx={110} cy={75} rx={82} ry={55} fill="rgba(181,9,50,0.12)" stroke={THEME.colors.crimsonGlow} strokeWidth={2.5} />
                )}
                <Circle
                  cx={78}
                  cy={65}
                  r={18}
                  fill="rgba(129,43,219,0.5)"
                  stroke={THEME.colors.purpleGlow}
                  strokeWidth={2}
                  onPress={() => setSelectedOrg(ORGANELLES[0])}
                />
                <Ellipse
                  cx={145}
                  cy={95}
                  rx={16}
                  ry={9}
                  fill="rgba(249,115,22,0.5)"
                  stroke={THEME.colors.orangeGlow}
                  strokeWidth={1.5}
                  onPress={() => setSelectedOrg(ORGANELLES[1])}
                />
                {cellType === 'plant' ? (
                  <Circle
                    cx={148}
                    cy={45}
                    r={12}
                    fill="rgba(16,185,129,0.65)"
                    stroke={THEME.colors.success}
                    strokeWidth={1.5}
                    onPress={() => setSelectedOrg(ORGANELLES[2])}
                  />
                ) : null}
                <SvgText x={78} y={69} textAnchor="middle" fill="#fff" fontSize={9}>Nucleus</SvgText>
                <SvgText x={145} y={98} textAnchor="middle" fill="#fff" fontSize={8}>Mito</SvgText>
              </Svg>
            </View>
          </View>

          <View style={styles.wrapRow}>
            {ORGANELLES.map((org) => (
              <Pressable
                key={org.id}
                onPress={() => {
                  setSelectedOrg(org);
                  onUpdateAiContext(`Cell Organelle: ${org.name}`, org.detail);
                }}
                style={[styles.chip, selectedOrg.id === org.id && styles.chipActive]}
              >
                <Text style={styles.chipText}>{org.name}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>{selectedOrg.name}</Text>
            <Text style={styles.infoText}>{selectedOrg.detail}</Text>
          </View>
        </GlassCard>
      ) : null}

      {subTab === 'genetics' ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>DNA BASE-PAIRING & GENETICS SIMULATOR</Text>
          <View style={styles.wrapRow}>
            {(['A', 'T', 'G', 'C'] as const).map((base) => (
              <Pressable
                key={base}
                onPress={() => setDnaStrand((s) => (s.length >= 12 ? base : s + base))}
                style={styles.miniBtn}
              >
                <Text style={styles.miniText}>+ {base}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>5&apos; → 3&apos; Template: {dnaStrand}</Text>
            <Text style={styles.infoText}>3&apos; → 5&apos; Complement: {complementaryStrand}</Text>
          </View>

          <Text style={styles.eyebrow}>MENDELIAN PUNNETT SQUARE</Text>
          <View style={styles.wrapRow}>
            {(['Aa_x_Aa', 'AA_x_aa', 'Aa_x_aa'] as const).map((c) => (
              <Pressable
                key={c}
                onPress={() => setCrossType(c)}
                style={[styles.chip, crossType === c && styles.chipActive]}
              >
                <Text style={styles.chipText}>{c.replace(/_/g, ' ')}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.punnettGrid}>
            {punnett.cells.map((cell, idx) => (
              <View key={idx} style={styles.punnettCell}>
                <Text style={styles.punnettText}>{cell}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.infoText}>Phenotypic Ratio: {punnett.ratio}</Text>
        </GlassCard>
      ) : null}

      {subTab === 'anatomy' ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>HUMAN ANATOMY & MICROBIOLOGY EXPLORER</Text>
          <View style={styles.wrapRow}>
            {ORGAN_SYSTEMS.map((sys, idx) => (
              <Pressable
                key={sys.name}
                onPress={() => setSystemIdx(idx)}
                style={[styles.chip, systemIdx === idx && styles.chipActive]}
              >
                <Text style={styles.chipText}>{sys.name.replace(' System', '')}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>{ORGAN_SYSTEMS[systemIdx].name}</Text>
            <Text style={styles.infoText}>Key Organs: {ORGAN_SYSTEMS[systemIdx].organs}</Text>
            <Text style={styles.infoText}>{ORGAN_SYSTEMS[systemIdx].role}</Text>
          </View>

          <Text style={styles.eyebrow}>MICROBIOLOGY MODELS</Text>
          {MICROBES.map((m) => (
            <View key={m.name} style={styles.infoBox}>
              <Text style={styles.infoTitle}>{m.name}</Text>
              <Text style={styles.infoText}>{m.structure} — {m.note}</Text>
            </View>
          ))}
        </GlassCard>
      ) : null}

      {subTab === 'ecology' ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>PHOTOSYNTHESIS & ECOLOGY ENERGY MODEL</Text>
          <View style={styles.rowBetween}>
            <Text style={styles.infoText}>Light Intensity: {lightLevel}%</Text>
            <View style={styles.ctrlRow}>
              <Pressable onPress={() => setLightLevel((v) => Math.max(10, v - 15))} style={styles.miniBtn}>
                <Text style={styles.miniText}>-15</Text>
              </Pressable>
              <Pressable onPress={() => setLightLevel((v) => Math.min(100, v + 15))} style={styles.miniBtn}>
                <Text style={styles.miniText}>+15</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.infoText}>CO₂ Concentration: {co2Level}%</Text>
            <View style={styles.ctrlRow}>
              <Pressable onPress={() => setCo2Level((v) => Math.max(10, v - 15))} style={styles.miniBtn}>
                <Text style={styles.miniText}>-15</Text>
              </Pressable>
              <Pressable onPress={() => setCo2Level((v) => Math.min(100, v + 15))} style={styles.miniBtn}>
                <Text style={styles.miniText}>+15</Text>
              </Pressable>
            </View>
          </View>
          <ProgressBar progress={photoRate / 100} label={`Photosynthetic O₂ Rate: ${photoRate}%`} />

          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Trophic Energy Pyramid (10% Law)</Text>
            <Text style={styles.infoText}>
              Producers (10,000 J) → Primary Consumers (1,000 J) → Secondary (100 J) → Tertiary (10 J)
            </Text>
          </View>
        </GlassCard>
      ) : null}

      <SecondaryButton
        title="Save Biology Lab Report"
        onPress={() =>
          onSaveReport(
            `bio-${subTab}`,
            `Biology: ${subTab}`,
            { cellType, dnaStrand, crossType, photoRate },
            { complementaryStrand, ratio: punnett.ratio, photoRate },
            `Biology Lab (${subTab}): ${selectedOrg.name}, DNA ${dnaStrand} -> ${complementaryStrand}.`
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 0.8 },
  ctrlRow: { flexDirection: 'row', gap: 6 },
  miniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  scopeFrame: {
    height: 170,
    borderRadius: 14,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  infoBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 4,
  },
  infoTitle: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  infoText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  punnettGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 140, gap: 6 },
  punnettCell: {
    width: 64,
    height: 40,
    borderRadius: 8,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleGlow,
    justifyContent: 'center',
    alignItems: 'center',
  },
  punnettText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
});
