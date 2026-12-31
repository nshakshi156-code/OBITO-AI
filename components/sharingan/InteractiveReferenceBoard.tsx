import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import {
  REFERENCE_VISUAL_LESSONS,
  type ReferenceVisualLesson,
} from '@/components/sharingan/referenceVisualLessons';
import { FONT_FAMILIES, KAMUI_NIGHTFALL } from '@/constants/theme';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

type BoardThemeKey = 'midnight' | 'green' | 'white' | 'cream';

const BOARD_THEMES: Record<BoardThemeKey, { label: string; bg: string; fg: string; grid: string }> = {
  midnight: { label: 'Midnight', bg: '#0A0B14', fg: '#F8F8FC', grid: 'rgba(139,92,246,0.16)' },
  green: { label: 'Chalkboard', bg: '#102B22', fg: '#ECFDF5', grid: 'rgba(236,253,245,0.12)' },
  white: { label: 'White', bg: '#F8FAFC', fg: '#0F172A', grid: 'rgba(15,23,42,0.10)' },
  cream: { label: 'Cream', bg: '#FEF9EC', fg: '#292524', grid: 'rgba(41,37,36,0.10)' },
};

function renderDiagram(
  lesson: ReferenceVisualLesson,
  stepIndex: number,
  fg: string,
  grid: string,
  accent: string,
  params: { m: number; c: number; a: number; L: number; F: number; mass: number }
) {
  const W = 340;
  const H = 190;

  if (lesson.id === 'pythagorean-theorem') {
    return (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1="20" y1="155" x2="320" y2="155" stroke={grid} strokeWidth="1" />
        {/* Right Triangle (3-4-5 ratio) */}
        <Polyline
          points="120,140 240,140 120,50 120,140"
          fill={`${accent}22`}
          stroke={accent}
          strokeWidth="2.5"
        />
        <Rect x="120" y="128" width="12" height="12" fill="none" stroke="#FFB34D" strokeWidth="1.6" />
        {stepIndex >= 1 ? (
          <>
            <SvgText x="175" y="156" fill={fg} fontSize="12" fontWeight="bold">b = 4</SvgText>
            <SvgText x="82" y="98" fill={fg} fontSize="12" fontWeight="bold">a = 3</SvgText>
            <SvgText x="190" y="88" fill="#FFB34D" fontSize="12" fontWeight="bold">c = {stepIndex >= 3 ? '5' : '?'}</SvgText>
          </>
        ) : null}
        {stepIndex >= 2 ? (
          <>
            <Rect x="82" y="50" width="38" height="90" fill="rgba(96,165,250,0.18)" stroke="#60A5FA" strokeWidth="1.4" />
            <Rect x="120" y="140" width="120" height="36" fill="rgba(52,211,153,0.18)" stroke="#34D399" strokeWidth="1.4" />
            <SvgText x="89" y="100" fill="#60A5FA" fontSize="10">a²=9</SvgText>
            <SvgText x="160" y="162" fill="#34D399" fontSize="10">b²=16</SvgText>
          </>
        ) : null}
      </Svg>
    );
  }

  if (lesson.id === 'linear-equation') {
    const cx = W / 2;
    const cy = H / 2;
    const scale = 20;
    const yAt = (x: number) => cy - (params.m * x + params.c) * scale;
    return (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1="20" y1={cy} x2={W - 20} y2={cy} stroke={fg} strokeOpacity="0.45" strokeWidth="1.2" />
        <Line x1={cx} y1="12" x2={cx} y2={H - 12} stroke={fg} strokeOpacity="0.45" strokeWidth="1.2" />
        <Line
          x1={cx - 6 * scale}
          y1={Math.max(8, Math.min(H - 8, yAt(-6)))}
          x2={cx + 6 * scale}
          y2={Math.max(8, Math.min(H - 8, yAt(6)))}
          stroke={accent}
          strokeWidth="2.6"
        />
        <Circle cx={cx} cy={Math.max(10, Math.min(H - 10, yAt(0)))} r="5" fill="#FFB34D" />
        <SvgText x="24" y="24" fill={fg} fontSize="12" fontWeight="bold">
          y = {params.m.toFixed(1)}x + {params.c.toFixed(1)}
        </SvgText>
      </Svg>
    );
  }

  if (lesson.id === 'quadratic-graph') {
    const cx = W / 2;
    const cy = 128;
    const pts: string[] = [];
    for (let x = -6; x <= 6; x += 0.4) {
      const y = params.a * x * x * 0.25;
      pts.push(`${(cx + x * 20).toFixed(1)},${Math.max(10, Math.min(H - 10, cy - y * 16)).toFixed(1)}`);
    }
    return (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1="20" y1={cy} x2={W - 20} y2={cy} stroke={fg} strokeOpacity="0.4" strokeWidth="1.2" />
        <Line x1={cx} y1="12" x2={cx} y2={H - 12} stroke={fg} strokeOpacity="0.4" strokeWidth="1.2" />
        <Polyline points={pts.join(' ')} fill="none" stroke={accent} strokeWidth="2.6" />
        <Circle cx={cx} cy={cy} r="4.5" fill="#FFB34D" />
        <SvgText x="24" y="24" fill={fg} fontSize="12" fontWeight="bold">
          y = {params.a.toFixed(1)}x² (vertex at 0,0)
        </SvgText>
      </Svg>
    );
  }

  if (lesson.id === 'simple-pendulum') {
    const period = 2 * Math.PI * Math.sqrt(params.L / 9.8);
    const lenPx = 45 + params.L * 36;
    const bobX = 170 + Math.sin(stepIndex === 1 ? 0.52 : -0.35) * lenPx;
    const bobY = 24 + Math.cos(stepIndex === 1 ? 0.52 : -0.35) * lenPx;
    return (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x="120" y="16" width="100" height="8" rx="4" fill={fg} fillOpacity="0.65" />
        <Line x1="170" y1="24" x2={bobX} y2={bobY} stroke={fg} strokeWidth="2" />
        <Circle cx={bobX} cy={bobY} r="14" fill={accent} stroke="#FFFFFF" strokeWidth="1.5" />
        <SvgText x="20" y="34" fill={fg} fontSize="12" fontWeight="bold">L = {params.L.toFixed(1)} m</SvgText>
        <SvgText x="20" y="54" fill="#FFB34D" fontSize="12" fontWeight="bold">T = {period.toFixed(2)} s</SvgText>
      </Svg>
    );
  }

  if (lesson.id === 'newtons-second-law') {
    const accel = params.F / Math.max(0.5, params.mass);
    const arrowLen = Math.min(110, 20 + params.F * 2);
    return (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1="20" y1="145" x2="320" y2="145" stroke={fg} strokeOpacity="0.5" strokeWidth="2" />
        <Rect x="95" y="95" width="60" height="50" rx="8" fill={accent} fillOpacity="0.82" stroke="#FFFFFF" strokeWidth="1.5" />
        <SvgText x="108" y="125" fill="#FFFFFF" fontSize="12" fontWeight="bold">{params.mass} kg</SvgText>
        <Line x1="158" y1="120" x2={158 + arrowLen} y2="120" stroke="#FFB34D" strokeWidth="4" />
        <Polyline points={`${148 + arrowLen},111 ${162 + arrowLen},120 ${148 + arrowLen},129`} fill="none" stroke="#FFB34D" strokeWidth="3" />
        <SvgText x="20" y="34" fill={fg} fontSize="12" fontWeight="bold">F = {params.F} N  |  m = {params.mass} kg</SvgText>
        <SvgText x="20" y="54" fill="#34D399" fontSize="13" fontWeight="bold">a = F / m = {accel.toFixed(2)} m/s²</SvgText>
      </Svg>
    );
  }

  if (lesson.id === 'atomic-structure') {
    return (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Circle cx="170" cy="95" r="18" fill={accent} />
        <SvgText x="159" y="99" fill="#FFFFFF" fontSize="11" fontWeight="bold">6p+</SvgText>
        <Circle cx="170" cy="95" r="44" fill="none" stroke="#60A5FA" strokeWidth="1.6" />
        <Circle cx="126" cy="95" r="5" fill="#60A5FA" />
        <Circle cx="214" cy="95" r="5" fill="#60A5FA" />
        <Circle cx="170" cy="95" r="74" fill="none" stroke="#A855F7" strokeWidth="1.4" strokeDasharray="5 4" />
        <Circle cx="170" cy="21" r="5" fill="#A855F7" />
        <Circle cx="170" cy="169" r="5" fill="#A855F7" />
        <Circle cx="96" cy="95" r="5" fill="#A855F7" />
        <Circle cx="244" cy="95" r="5" fill="#A855F7" />
        <SvgText x="16" y="26" fill={fg} fontSize="12" fontWeight="bold">Carbon (2, 4)</SvgText>
      </Svg>
    );
  }

  if (lesson.id === 'water-molecule') {
    return (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1="170" y1="86" x2="112" y2="132" stroke={fg} strokeWidth="5" />
        <Line x1="170" y1="86" x2="228" y2="132" stroke={fg} strokeWidth="5" />
        <Circle cx="170" cy="86" r="26" fill="#FF334F" />
        <Circle cx="112" cy="132" r="16" fill="#60A5FA" />
        <Circle cx="228" cy="132" r="16" fill="#60A5FA" />
        <SvgText x="163" y="92" fill="#FFFFFF" fontSize="15" fontWeight="bold">O</SvgText>
        <SvgText x="106" y="137" fill="#FFFFFF" fontSize="12" fontWeight="bold">H</SvgText>
        <SvgText x="222" y="137" fill="#FFFFFF" fontSize="12" fontWeight="bold">H</SvgText>
        <SvgText x="148" y="134" fill="#FFB34D" fontSize="11" fontWeight="bold">104.5°</SvgText>
      </Svg>
    );
  }

  if (lesson.id === 'bubble-sort') {
    const states = [
      [5, 2, 8, 1],
      [2, 5, 1, 8],
      [1, 2, 5, 8],
    ];
    const arr = states[Math.min(stepIndex, states.length - 1)];
    return (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        {arr.map((val, i) => {
          const h = val * 14;
          const x = 62 + i * 58;
          const isHighlight = stepIndex === 0 && (i === 0 || i === 1);
          return (
            <React.Fragment key={i}>
              <Rect
                x={x}
                y={152 - h}
                width="42"
                height={h}
                rx="6"
                fill={isHighlight ? '#FFB34D' : stepIndex === 2 ? '#34D399' : accent}
              />
              <SvgText x={x + 17} y={170} fill={fg} fontSize="13" fontWeight="bold">{val}</SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    );
  }

  // Shared conceptual diagram for Convex Lens, Plant Cell, Human Heart, Photosynthesis
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
      <Rect x="28" y="24" width="284" height="142" rx="16" fill={`${accent}14`} stroke={accent} strokeWidth="1.8" />
      <Path
        d="M64 95 C120 45, 220 45, 276 95 C220 145, 120 145, 64 95 Z"
        fill="rgba(52,211,153,0.16)"
        stroke="#34D399"
        strokeWidth="1.8"
      />
      <Circle cx="118" cy="95" r="18" fill={accent} fillOpacity="0.82" />
      <Circle cx="170" cy="95" r="14" fill="#60A5FA" fillOpacity="0.82" />
      <Circle cx="222" cy="95" r="18" fill="#FFB34D" fillOpacity="0.82" />
      <SvgText x="46" y="48" fill={fg} fontSize="12" fontWeight="bold">
        {lesson.title} — Step {stepIndex + 1}/{lesson.steps.length}
      </SvgText>
    </Svg>
  );
}

/**
 * Interactive 12-Lesson Deterministic Reference Classroom Board.
 * Works offline even when Gemini is unavailable. Supports board colour themes,
 * step-by-step playback, voice narration, deterministic math/physics sliders,
 * and instant checkpoint answer reveal.
 */
export function InteractiveReferenceBoard() {
  const accent = useActiveAccentPreset();
  const [lessonIdx, setLessonIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [boardTheme, setBoardTheme] = useState<BoardThemeKey>('midnight');
  const [showAnswer, setShowAnswer] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // Interactive deterministic parameters
  const [m, setM] = useState(1.0);
  const [c, setC] = useState(0.5);
  const [a, setA] = useState(1.0);
  const [L, setL] = useState(1.5);
  const [F, setF] = useState(20);
  const [mass, setMass] = useState(5);

  const lesson = REFERENCE_VISUAL_LESSONS[lessonIdx];
  const step = lesson.steps[stepIdx] ?? lesson.steps[0];
  const theme = BOARD_THEMES[boardTheme];

  useEffect(() => {
    return () => {
      void Speech.stop();
    };
  }, []);

  const selectLesson = (idx: number) => {
    void Speech.stop();
    setSpeaking(false);
    setLessonIdx(idx);
    setStepIdx(0);
    setShowAnswer(false);
  };

  const toggleSpeak = async () => {
    if (speaking) {
      await Speech.stop();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    await Speech.speak(`${step.title}. ${step.narration}`, {
      language: 'en-US',
      rate: 0.94,
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="easel" size={16} color={accent.primary} />
          <Text style={styles.heading}>Interactive Reference Classroom (12 Lessons)</Text>
        </View>
        <View style={styles.themeRow}>
          {(Object.keys(BOARD_THEMES) as BoardThemeKey[]).map((key) => (
            <Pressable
              key={key}
              onPress={() => setBoardTheme(key)}
              accessibilityLabel={`${BOARD_THEMES[key].label} board theme`}
              style={[
                styles.themeDot,
                {
                  backgroundColor: BOARD_THEMES[key].bg,
                  borderColor: boardTheme === key ? accent.primary : 'rgba(248,248,252,0.35)',
                },
              ]}
            />
          ))}
        </View>
      </View>

      {/* Horizontal lesson picker */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.lessonStrip}>
        {REFERENCE_VISUAL_LESSONS.map((item, idx) => {
          const active = idx === lessonIdx;
          return (
            <Pressable
              key={item.id}
              onPress={() => selectLesson(idx)}
              style={[
                styles.lessonPill,
                active && { backgroundColor: accent.muted, borderColor: accent.primary },
              ]}
            >
              <Text style={[styles.lessonPillText, active && styles.activeText]}>
                {String(item.number).padStart(2, '0')}. {item.title}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Active whiteboard canvas */}
      <View style={[styles.board, { backgroundColor: theme.bg, borderColor: accent.border }]}>
        {renderDiagram(lesson, stepIdx, theme.fg, theme.grid, accent.primary, {
          m,
          c,
          a,
          L,
          F,
          mass,
        })}
        {step.equation ? (
          <View style={styles.equationBadge}>
            <Text style={styles.equationText}>{step.equation}</Text>
          </View>
        ) : null}
      </View>

      {/* Interactive deterministic controls */}
      {lesson.id === 'linear-equation' ? (
        <View style={styles.controlsRow}>
          <ControlStepper label={`Slope m = ${m.toFixed(1)}`} onDec={() => setM((v) => +(v - 0.5).toFixed(1))} onInc={() => setM((v) => +(v + 0.5).toFixed(1))} />
          <ControlStepper label={`Intercept c = ${c.toFixed(1)}`} onDec={() => setC((v) => +(v - 0.5).toFixed(1))} onInc={() => setC((v) => +(v + 0.5).toFixed(1))} />
        </View>
      ) : null}
      {lesson.id === 'quadratic-graph' ? (
        <View style={styles.controlsRow}>
          <ControlStepper label={`Coeff a = ${a.toFixed(1)}`} onDec={() => setA((v) => +(v - 0.5).toFixed(1))} onInc={() => setA((v) => +(v + 0.5).toFixed(1))} />
        </View>
      ) : null}
      {lesson.id === 'simple-pendulum' ? (
        <View style={styles.controlsRow}>
          <ControlStepper label={`Length L = ${L.toFixed(1)} m`} onDec={() => setL((v) => Math.max(0.5, +(v - 0.5).toFixed(1)))} onInc={() => setL((v) => Math.min(3.5, +(v + 0.5).toFixed(1)))} />
        </View>
      ) : null}
      {lesson.id === 'newtons-second-law' ? (
        <View style={styles.controlsRow}>
          <ControlStepper label={`Force F = ${F} N`} onDec={() => setF((v) => Math.max(0, v - 5))} onInc={() => setF((v) => Math.min(50, v + 5))} />
          <ControlStepper label={`Mass m = ${mass} kg`} onDec={() => setMass((v) => Math.max(1, v - 1))} onInc={() => setMass((v) => Math.min(20, v + 1))} />
        </View>
      ) : null}

      {/* Step caption & playback controls */}
      <View style={styles.narrationBox}>
        <Text style={styles.stepTitle}>
          Step {stepIdx + 1}/{lesson.steps.length}: {step.title}
        </Text>
        <Text style={styles.narrationText}>{step.narration}</Text>
        <Text style={[styles.noteText, { color: accent.glow }]}>Key idea: {step.highlightNote}</Text>
      </View>

      <View style={styles.playbackRow}>
        <Pressable
          onPress={() => setStepIdx((i) => Math.max(0, i - 1))}
          disabled={stepIdx === 0}
          style={[styles.playBtn, stepIdx === 0 && styles.disabled]}
        >
          <Ionicons name="play-back" size={16} color={KAMUI_NIGHTFALL.colors.textPrimary} />
          <Text style={styles.playText}>Prev</Text>
        </Pressable>
        <Pressable onPress={() => void toggleSpeak()} style={[styles.playBtn, { borderColor: accent.primary }]}>
          <Ionicons name={speaking ? 'stop' : 'volume-high'} size={16} color={accent.primary} />
          <Text style={styles.playText}>{speaking ? 'Stop' : 'Narrate'}</Text>
        </Pressable>
        <Pressable
          onPress={() => setStepIdx((i) => Math.min(lesson.steps.length - 1, i + 1))}
          disabled={stepIdx === lesson.steps.length - 1}
          style={[styles.playBtn, stepIdx === lesson.steps.length - 1 && styles.disabled]}
        >
          <Text style={styles.playText}>Next</Text>
          <Ionicons name="play-forward" size={16} color={KAMUI_NIGHTFALL.colors.textPrimary} />
        </Pressable>
      </View>

      {/* Understanding Checkpoint */}
      <Pressable onPress={() => setShowAnswer((v) => !v)} style={styles.checkpointBox}>
        <Text style={styles.checkpointQ}>Checkpoint: {lesson.checkpointQuestion}</Text>
        <Text style={styles.checkpointHint}>
          {showAnswer ? `Answer: ${lesson.checkpointAnswer}` : 'Tap to reveal explanation'}
        </Text>
      </Pressable>
    </GlassCard>
  );
}

function ControlStepper({
  label,
  onDec,
  onInc,
}: {
  label: string;
  onDec: () => void;
  onInc: () => void;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={onDec} style={styles.stepBtn} accessibilityLabel={`Decrease ${label}`}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepVal}>{label}</Text>
      <Pressable onPress={onInc} style={styles.stepBtn} accessibilityLabel={`Increase ${label}`}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, marginBottom: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  heading: { fontFamily: FONT_FAMILIES.nav, fontSize: 15, color: KAMUI_NIGHTFALL.colors.textPrimary },
  themeRow: { flexDirection: 'row', gap: 6 },
  themeDot: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5 },
  lessonStrip: { gap: 8, paddingVertical: 2 },
  lessonPill: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
    backgroundColor: 'rgba(11,11,20,0.72)',
    justifyContent: 'center',
  },
  lessonPillText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 12, color: KAMUI_NIGHTFALL.colors.textSecondary },
  activeText: { color: KAMUI_NIGHTFALL.colors.textPrimary, fontFamily: FONT_FAMILIES.bodyBold },
  board: { borderRadius: 14, borderWidth: 1, overflow: 'hidden', padding: 8 },
  equationBadge: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(7,7,12,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,179,77,0.45)',
    marginTop: 4,
  },
  equationText: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 13, color: '#FFB34D' },
  controlsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stepper: {
    flex: 1,
    minWidth: 145,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
    backgroundColor: 'rgba(11,11,20,0.75)',
  },
  stepBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(248,248,252,0.1)', alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { fontSize: 18, color: KAMUI_NIGHTFALL.colors.textPrimary, fontWeight: '700' },
  stepVal: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 11.5, color: KAMUI_NIGHTFALL.colors.textPrimary },
  narrationBox: { gap: 4, padding: 10, borderRadius: 10, backgroundColor: 'rgba(11,11,20,0.68)', borderWidth: 1, borderColor: KAMUI_NIGHTFALL.colors.glassStroke },
  stepTitle: { fontFamily: FONT_FAMILIES.nav, fontSize: 13.5, color: KAMUI_NIGHTFALL.colors.textPrimary },
  narrationText: { fontFamily: FONT_FAMILIES.body, fontSize: 12.5, color: KAMUI_NIGHTFALL.colors.textSecondary, lineHeight: 18 },
  noteText: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 11.5 },
  playbackRow: { flexDirection: 'row', gap: 8 },
  playBtn: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStrokeStrong,
    backgroundColor: 'rgba(16,16,29,0.85)',
  },
  playText: { fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: KAMUI_NIGHTFALL.colors.textPrimary },
  disabled: { opacity: 0.45 },
  checkpointBox: { padding: 10, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(52,211,153,0.4)', backgroundColor: 'rgba(52,211,153,0.08)', gap: 4 },
  checkpointQ: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 12, color: KAMUI_NIGHTFALL.colors.textPrimary },
  checkpointHint: { fontFamily: FONT_FAMILIES.body, fontSize: 11.5, color: '#34D399' },
});
