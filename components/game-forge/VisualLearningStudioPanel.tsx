import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { GameForgeDocument } from '@/services/api/gameForgeService';
import {
  computeProjectilePoints,
  computeQuadraticPoints,
  detectVisualActivities,
  extractTimelineEvents,
  type VisualActivityMode,
  type VisualSubject,
} from '@/services/game-forge/visualLearningEngine';

const ALL_SUBJECTS: { id: VisualSubject; label: string }[] = [
  { id: 'physics', label: 'Physics' },
  { id: 'mathematics', label: 'Math' },
  { id: 'chemistry', label: 'Chemistry' },
  { id: 'biology', label: 'Biology' },
  { id: 'electronics', label: 'Electronics' },
  { id: 'geography', label: 'Geography' },
  { id: 'history', label: 'History' },
  { id: 'coding', label: 'Coding' },
];

const ALL_MODES: { id: VisualActivityMode; label: string }[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'experiment', label: 'Experiment' },
  { id: 'visual_puzzle', label: 'Puzzle' },
  { id: 'challenge', label: 'Challenge' },
  { id: 'battle', label: 'Battle' },
  { id: 'adventure', label: 'Adventure' },
];

export function VisualLearningStudioPanel({
  document,
}: {
  document?: GameForgeDocument | null;
}) {
  const detected = useMemo(
    () => (document ? detectVisualActivities(document.chapters) : []),
    [document]
  );

  const [subject, setSubject] = useState<VisualSubject>(detected[0]?.subject ?? 'physics');
  const [mode, setMode] = useState<VisualActivityMode>('explore');
  const [zoom, setZoom] = useState<1 | 1.15 | 1.3>(1);

  // Physics interactive params
  const [angleDeg, setAngleDeg] = useState(45);
  const [speedMs, setSpeedMs] = useState(20);
  // Math quadratic params
  const [quadA, setQuadA] = useState(1);
  const [quadB, setQuadB] = useState(0);
  // Biology DNA rotation
  const [dnaPhase, setDnaPhase] = useState(0);
  // Chemistry shell count
  const [shells, setShells] = useState(3);
  // Electronics Ohm gauge
  const [voltageV, setVoltageV] = useState(9);
  const [resOhm, setResOhm] = useState(300);

  const timelineEvents = useMemo(() => {
    if (!document) return [];
    const raw = document.chapters.map((c) => c.content).join('\n');
    return extractTimelineEvents(raw);
  }, [document]);

  const projPolyline = useMemo(() => {
    const pts = computeProjectilePoints(speedMs, angleDeg);
    const maxX = Math.max(10, pts[pts.length - 1]?.x ?? 40);
    const maxY = Math.max(5, ...pts.map((p) => p.y));
    return pts
      .map((p) => `${(24 + (p.x / maxX) * 232).toFixed(1)},${(110 - (p.y / maxY) * 78).toFixed(1)}`)
      .join(' ');
  }, [angleDeg, speedMs]);

  const quadPolyline = useMemo(() => {
    const pts = computeQuadraticPoints(quadA, quadB);
    const maxY = Math.max(4, ...pts.map((p) => Math.abs(p.y)));
    return pts
      .map((p) => `${(140 + (p.x / 4) * 112).toFixed(1)},${(66 - (p.y / maxY) * 44).toFixed(1)}`)
      .join(' ');
  }, [quadA, quadB]);

  const matchedForActive = detected.filter((a) => a.subject === subject);

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>PHASE 9 • VISUAL LEARNING STUDIO</Text>
          <Text style={styles.sub}>
            {detected.length > 0
              ? `Detected ${detected.length} visual activity trigger(s) in "${document?.title}".`
              : 'Interactive visual demos across all 8 subjects (upload notes to auto-detect).'}
          </Text>
        </View>
        <Pressable onPress={() => setZoom((z) => (z === 1 ? 1.15 : z === 1.15 ? 1.3 : 1))} style={styles.miniBtn}>
          <Text style={styles.chipText}>{zoom}×</Text>
        </Pressable>
      </View>

      {/* Mode Strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {ALL_MODES.map((m) => (
          <Pressable
            key={m.id}
            onPress={() => setMode(m.id)}
            style={[styles.chip, mode === m.id && styles.modeActive]}
          >
            <Text style={styles.chipText}>{m.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Subject Strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {ALL_SUBJECTS.map((s) => {
          const hit = detected.some((d) => d.subject === s.id);
          return (
            <Pressable
              key={s.id}
              onPress={() => setSubject(s.id)}
              style={[styles.chip, subject === s.id && styles.chipActive]}
            >
              <Text style={styles.chipText}>
                {s.label}{hit ? ' ★' : ''}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Interactive SVG Canvas */}
      <View style={styles.viewport}>
        <View style={{ transform: [{ scale: zoom }] }}>
          {subject === 'physics' ? (
            <Svg width="100%" height={130} viewBox="0 0 280 130">
              <Line x1={24} y1={110} x2={260} y2={110} stroke={THEME.colors.borderStrong} strokeWidth={1.2} />
              <Line x1={24} y1={24} x2={24} y2={110} stroke={THEME.colors.borderStrong} strokeWidth={1.2} />
              <Polyline points={projPolyline} fill="none" stroke={THEME.colors.crimsonGlow} strokeWidth={2.5} />
              <SvgText x={30} y={20} fill={THEME.colors.textSecondary} fontSize={9}>
                Projectile: v₀={speedMs} m/s, θ={angleDeg}°
              </SvgText>
            </Svg>
          ) : null}

          {subject === 'mathematics' ? (
            <Svg width="100%" height={130} viewBox="0 0 280 130">
              <Line x1={20} y1={66} x2={260} y2={66} stroke={THEME.colors.borderStrong} strokeWidth={1} />
              <Line x1={140} y1={14} x2={140} y2={118} stroke={THEME.colors.borderStrong} strokeWidth={1} />
              <Polyline points={quadPolyline} fill="none" stroke={THEME.colors.purpleGlow} strokeWidth={2.5} />
              <SvgText x={14} y={20} fill={THEME.colors.textSecondary} fontSize={9}>
                y = {quadA}x² {quadB >= 0 ? '+' : ''}{quadB}x
              </SvgText>
            </Svg>
          ) : null}

          {subject === 'biology' ? (
            <Svg width="100%" height={130} viewBox="0 0 280 130">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                const x = 36 + i * 34;
                const off = Math.sin(i * 0.9 + dnaPhase) * 28;
                return (
                  <React.Fragment key={i}>
                    <Line x1={x} y1={65 - off} x2={x} y2={65 + off} stroke={THEME.colors.goldGlow} strokeWidth={1.6} />
                    <Circle cx={x} cy={65 - off} r={6} fill={THEME.colors.purpleGlow} />
                    <Circle cx={x} cy={65 + off} r={6} fill={THEME.colors.cyan} />
                  </React.Fragment>
                );
              })}
              <SvgText x={140} y={120} textAnchor="middle" fill={THEME.colors.textSecondary} fontSize={9}>
                DNA Double Helix (A–T / G–C Base Pairing)
              </SvgText>
            </Svg>
          ) : null}

          {subject === 'chemistry' ? (
            <Svg width="100%" height={130} viewBox="0 0 280 130">
              <Circle cx={140} cy={65} r={12} fill={THEME.colors.crimsonGlow} />
              {Array.from({ length: shells }).map((_, idx) => (
                <Circle
                  key={idx}
                  cx={140}
                  cy={65}
                  r={24 + idx * 14}
                  fill="none"
                  stroke={THEME.colors.cyan}
                  strokeWidth={1.4}
                />
              ))}
              <SvgText x={140} y={122} textAnchor="middle" fill={THEME.colors.textSecondary} fontSize={9}>
                Bohr Electron Shells: {shells} shell(s)
              </SvgText>
            </Svg>
          ) : null}

          {subject === 'electronics' ? (
            <Svg width="100%" height={130} viewBox="0 0 280 130">
              <Rect x={48} y={32} width={184} height={64} rx={8} fill="none" stroke={THEME.colors.goldGlow} strokeWidth={2} />
              <Rect x={34} y={48} width={28} height={32} rx={4} fill={THEME.colors.charcoal} stroke={THEME.colors.crimsonGlow} />
              <SvgText x={48} y={67} textAnchor="middle" fill="#fff" fontSize={8}>{voltageV}V</SvgText>
              <Rect x={112} y={20} width={56} height={24} rx={4} fill={THEME.colors.charcoal} stroke={THEME.colors.cyan} />
              <SvgText x={140} y={35} textAnchor="middle" fill="#fff" fontSize={8}>{resOhm}Ω</SvgText>
              <SvgText x={140} y={70} textAnchor="middle" fill={THEME.colors.goldGlow} fontSize={12} fontWeight="bold">
                I = {((voltageV / resOhm) * 1000).toFixed(1)} mA
              </SvgText>
            </Svg>
          ) : null}

          {subject === 'geography' ? (
            <Svg width="100%" height={130} viewBox="0 0 280 130">
              <Circle cx={140} cy={65} r={46} fill="rgba(56,189,248,0.12)" stroke={THEME.colors.cyan} strokeWidth={1.6} />
              <Line x1={94} y1={65} x2={186} y2={65} stroke={THEME.colors.success} strokeWidth={1.2} />
              <Line x1={140} y1={19} x2={140} y2={111} stroke={THEME.colors.purpleGlow} strokeWidth={1.2} />
              <SvgText x={140} y={14} textAnchor="middle" fill="#fff" fontSize={8}>N</SvgText>
              <SvgText x={140} y={124} textAnchor="middle" fill="#fff" fontSize={8}>S</SvgText>
              <SvgText x={84} y={68} textAnchor="end" fill="#fff" fontSize={8}>W</SvgText>
              <SvgText x={196} y={68} fill="#fff" fontSize={8}>E</SvgText>
            </Svg>
          ) : null}

          {subject === 'history' ? (
            <Svg width="100%" height={130} viewBox="0 0 280 130">
              <Line x1={28} y1={65} x2={252} y2={65} stroke={THEME.colors.goldGlow} strokeWidth={2} />
              {(timelineEvents.length > 0 ? timelineEvents : [{ year: 'Upload', label: 'No year markers found yet' }]).slice(0, 4).map((ev, i, arr) => {
                const x = arr.length === 1 ? 140 : 42 + (i / (arr.length - 1)) * 196;
                return (
                  <React.Fragment key={`${ev.year}-${i}`}>
                    <Circle cx={x} cy={65} r={7} fill={THEME.colors.crimsonGlow} />
                    <SvgText x={x} y={48} textAnchor="middle" fill={THEME.colors.goldGlow} fontSize={9} fontWeight="bold">
                      {ev.year}
                    </SvgText>
                  </React.Fragment>
                );
              })}
              <SvgText x={140} y={114} textAnchor="middle" fill={THEME.colors.textSecondary} fontSize={9}>
                {timelineEvents.length > 0 ? `${timelineEvents.length} timeline event(s) extracted` : 'Add dated notes to auto-plot timeline'}
              </SvgText>
            </Svg>
          ) : null}

          {subject === 'coding' ? (
            <Svg width="100%" height={130} viewBox="0 0 280 130">
              {['INPUT', 'LOGIC', 'LOOP', 'OUTPUT'].map((node, i) => {
                const x = 18 + i * 64;
                return (
                  <React.Fragment key={node}>
                    <Rect x={x} y={48} width={52} height={34} rx={6} fill={THEME.colors.purpleMuted} stroke={THEME.colors.purpleGlow} />
                    <SvgText x={x + 26} y={68} textAnchor="middle" fill="#fff" fontSize={8} fontWeight="bold">
                      {node}
                    </SvgText>
                    {i < 3 ? <Line x1={x + 52} y1={65} x2={x + 64} y2={65} stroke={THEME.colors.goldGlow} strokeWidth={2} /> : null}
                  </React.Fragment>
                );
              })}
            </Svg>
          ) : null}
        </View>
      </View>

      {/* Interactive Controls */}
      {subject === 'physics' ? (
        <View style={styles.row}>
          <SecondaryButton title={`Angle: ${angleDeg}° (+)`} onPress={() => setAngleDeg((a) => (a >= 75 ? 15 : a + 15))} style={{ flex: 1 }} />
          <SecondaryButton title={`Speed: ${speedMs} m/s (+)`} onPress={() => setSpeedMs((v) => (v >= 35 ? 10 : v + 5))} style={{ flex: 1 }} />
        </View>
      ) : null}
      {subject === 'mathematics' ? (
        <View style={styles.row}>
          <SecondaryButton title={`a: ${quadA} (+)`} onPress={() => setQuadA((v) => (v >= 3 ? -2 : v + 1))} style={{ flex: 1 }} />
          <SecondaryButton title={`b: ${quadB} (+)`} onPress={() => setQuadB((v) => (v >= 4 ? -4 : v + 2))} style={{ flex: 1 }} />
        </View>
      ) : null}
      {subject === 'biology' ? (
        <SecondaryButton title="Rotate DNA Helix (+35°)" onPress={() => setDnaPhase((p) => p + 0.6)} />
      ) : null}
      {subject === 'chemistry' ? (
        <SecondaryButton title={`Cycle Electron Shells (${shells})`} onPress={() => setShells((s) => (s >= 4 ? 1 : s + 1))} />
      ) : null}
      {subject === 'electronics' ? (
        <View style={styles.row}>
          <SecondaryButton title={`V: ${voltageV}V (+)`} onPress={() => setVoltageV((v) => (v >= 15 ? 3 : v + 3))} style={{ flex: 1 }} />
          <SecondaryButton title={`R: ${resOhm}Ω (+)`} onPress={() => setResOhm((r) => (r >= 900 ? 100 : r + 200))} style={{ flex: 1 }} />
        </View>
      ) : null}

      {matchedForActive.length > 0 ? (
        <Text style={styles.matchNote}>
          Matched in {matchedForActive[0].sourceChapter}: {matchedForActive[0].matchedTerms.join(', ')}
        </Text>
      ) : null}
      <Text style={styles.note}>
        Cross-platform interactive SVG simulations (no WebGL/Three.js installed in package.json).
      </Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  sub: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  miniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  strip: { maxHeight: 36 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  chipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  modeActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  viewport: {
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    overflow: 'hidden',
    padding: 4,
  },
  row: { flexDirection: 'row', gap: 8 },
  matchNote: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 10 },
  note: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, fontStyle: 'italic' },
});
