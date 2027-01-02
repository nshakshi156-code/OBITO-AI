import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import React, { useMemo, useState } from 'react';
import {
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard, GlowingCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton, SectionTitle } from '@/components/common';
import {
  ADVANCED_VISUAL_LESSONS,
  generateVisualLessonFromNotes,
  SPEECH_LANG_MAP,
  type AdvancedVisualLesson,
  type VisualDifficulty,
  type VisualLanguage,
} from '@/components/sharingan/advancedVisualLessons';
import { THEME } from '@/constants/theme';
import { useAppStore } from '@/stores/useAppStore';

const SPEEDS = [0.75, 1.0, 1.25, 1.5] as const;
const DIFFICULTIES: VisualDifficulty[] = ['Beginner', 'Intermediate', 'Advanced'];
const LANGUAGES: VisualLanguage[] = ['English', 'Tamil', 'Hindi', 'Telugu'];

export function AdvancedVisualStudio() {
  const saveExplanation = useAppStore((s) => s.saveExplanation);

  const [lessons, setLessons] = useState<AdvancedVisualLesson[]>(ADVANCED_VISUAL_LESSONS);
  const [selectedId, setSelectedId] = useState<string>(ADVANCED_VISUAL_LESSONS[0].id);
  const [difficulty, setDifficulty] = useState<VisualDifficulty>('Beginner');
  const [language, setLanguage] = useState<VisualLanguage>('English');
  const [speed, setSpeed] = useState<number>(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [lightweightMode, setLightweightMode] = useState(false);

  // Domain-specific interactive states
  const [activeTimelineIdx, setActiveTimelineIdx] = useState(0);
  const [activeGeoId, setActiveGeoId] = useState('torrid');
  const [traceIdx, setTraceIdx] = useState(0);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'bar' | 'line'>('bar');

  // Quiz state
  const [quizChoice, setQuizChoice] = useState<number | null>(null);

  // Student annotation drawing overlay
  const [drawMode, setDrawMode] = useState(false);
  const [strokes, setStrokes] = useState<string[]>([]);

  // Notes -> Visual Lesson generator
  const [notesInput, setNotesInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const lesson = useMemo(
    () => lessons.find((l) => l.id === selectedId) ?? lessons[0],
    [lessons, selectedId]
  );

  const safeStep = lesson.steps[Math.min(stepIdx, lesson.steps.length - 1)] ?? lesson.steps[0];

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => drawMode,
        onMoveShouldSetPanResponder: () => drawMode,
        onPanResponderGrant: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          setStrokes((prev) => [...prev, `M ${locationX.toFixed(1)} ${locationY.toFixed(1)}`]);
        },
        onPanResponderMove: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          setStrokes((prev) => {
            if (prev.length === 0) return prev;
            const last = prev[prev.length - 1];
            return [...prev.slice(0, -1), `${last} L ${locationX.toFixed(1)} ${locationY.toFixed(1)}`];
          });
        },
      }),
    [drawMode]
  );

  const selectLesson = (id: string) => {
    void Speech.stop();
    setIsSpeaking(false);
    setSelectedId(id);
    setStepIdx(0);
    setQuizChoice(null);
    setActiveTimelineIdx(0);
    setTraceIdx(0);
    setActiveNodeId(null);
    setStrokes([]);
  };

  const speakCurrent = () => {
    const text = safeStep.narration[language] || safeStep.narration.English;
    try {
      void Speech.stop();
      setIsSpeaking(true);
      Speech.speak(text, {
        language: SPEECH_LANG_MAP[language],
        rate: speed,
        onDone: () => setIsSpeaking(false),
        onStopped: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    } catch {
      setIsSpeaking(false);
      flash('Voice playback unavailable on this device.');
    }
  };

  const pauseOrStopSpeech = () => {
    void Speech.stop();
    setIsSpeaking(false);
  };

  const handleGenerateFromNotes = () => {
    if (notesInput.trim().length < 15) {
      flash('Paste at least 15 characters of notes or PDF text first.');
      return;
    }
    const generated = generateVisualLessonFromNotes(notesInput);
    setLessons((prev) => [generated, ...prev]);
    selectLesson(generated.id);
    setNotesInput('');
    flash('Generated interactive visual concept map from your notes!');
  };

  const handleSaveLesson = () => {
    saveExplanation({
      title: `[Visual] ${lesson.title} (${lesson.subject})`,
      mode: 'visual',
      content: `${lesson.formulaOrRule}\n\n${safeStep.narration[language]}\n\nLevel (${difficulty}): ${safeStep.noteByLevel[difficulty]}`,
    });
    flash('Visual lesson saved for revision!');
  };

  const renderVisualCanvas = () => {
    if (lesson.kind === 'timeline' && lesson.timelineEvents) {
      const events = lesson.timelineEvents;
      const active = events[Math.min(activeTimelineIdx, events.length - 1)];
      return (
        <View>
          <Svg width="100%" height={120} viewBox="0 0 320 120">
            <Line x1={22} y1={58} x2={298} y2={58} stroke="#FF3B5C" strokeWidth={3} />
            {events.map((ev, idx) => {
              const cx = 28 + (idx * 264) / Math.max(1, events.length - 1);
              const isSel = idx === activeTimelineIdx;
              return (
                <React.Fragment key={ev.year}>
                  <Circle
                    cx={cx}
                    cy={58}
                    r={isSel ? 11 : 7}
                    fill={isSel ? '#FF3B5C' : '#1E1B3A'}
                    stroke="#A78BFA"
                    strokeWidth={2}
                    onPress={() => setActiveTimelineIdx(idx)}
                  />
                  <SvgText x={cx} y={36} fontSize={10} fill={isSel ? '#FFFFFF' : '#94A3B8'} textAnchor="middle">
                    {ev.year}
                  </SvgText>
                  <SvgText x={cx} y={88} fontSize={8} fill={isSel ? '#FCD34D' : '#CBD5E1'} textAnchor="middle">
                    {ev.title.split(' ')[0]}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>{active.year} — {active.title}</Text>
            <Text style={styles.detailText}>{active.detail}</Text>
            <Text style={styles.impactText}>Impact: {active.impact}</Text>
          </View>
        </View>
      );
    }

    if (lesson.kind === 'geography' && lesson.geoZones) {
      const activeZone = lesson.geoZones.find((z) => z.id === activeGeoId) ?? lesson.geoZones[2];
      return (
        <View>
          <Svg width="100%" height={185} viewBox="0 0 320 185">
            {lesson.geoZones.map((zone, idx) => {
              const y = 14 + idx * 31;
              const isSel = zone.id === activeZone.id;
              return (
                <React.Fragment key={zone.id}>
                  <Rect
                    x={30}
                    y={y}
                    width={260}
                    height={27}
                    rx={6}
                    fill={zone.color}
                    opacity={isSel ? 0.85 : 0.38}
                    stroke={isSel ? '#FFFFFF' : 'transparent'}
                    strokeWidth={1.5}
                    onPress={() => setActiveGeoId(zone.id)}
                  />
                  <SvgText x={160} y={y + 17} fontSize={10} fontWeight="bold" fill="#0B0F1A" textAnchor="middle">
                    {zone.name} ({zone.latitudeRange})
                  </SvgText>
                </React.Fragment>
              );
            })}
            <Line x1={16} y1={92} x2={304} y2={92} stroke="#FF3B5C" strokeWidth={1.2} strokeDasharray="4 3" />
          </Svg>
          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>{activeZone.name} · {activeZone.latitudeRange}</Text>
            <Text style={styles.detailText}>{activeZone.climate}</Text>
          </View>
        </View>
      );
    }

    if (lesson.kind === 'programming' && lesson.traceFrames) {
      const frame = lesson.traceFrames[Math.min(traceIdx, lesson.traceFrames.length - 1)];
      const maxVal = Math.max(...frame.arrayState, 1);
      return (
        <View>
          <Svg width="100%" height={140} viewBox="0 0 320 140">
            {frame.arrayState.map((val, idx) => {
              const barH = (val / maxVal) * 86;
              const x = 44 + idx * 62;
              const highlighted = frame.highlightIndices.includes(idx);
              return (
                <React.Fragment key={`${idx}-${val}`}>
                  <Rect
                    x={x}
                    y={108 - barH}
                    width={42}
                    height={barH}
                    rx={6}
                    fill={highlighted ? '#FF3B5C' : '#5B21B6'}
                  />
                  <SvgText x={x + 21} y={102 - barH} fontSize={12} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">
                    {val}
                  </SvgText>
                  <SvgText x={x + 21} y={126} fontSize={10} fill="#94A3B8" textAnchor="middle">
                    [{idx}]
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
          <View style={styles.detailCard}>
            <Text style={styles.codeLine}>Step {frame.step}/{lesson.traceFrames.length}: {frame.line}</Text>
            <Text style={styles.detailText}>
              Vars: {Object.entries(frame.variables).map(([k, v]) => `${k}=${v}`).join(' · ')}
            </Text>
            <Text style={styles.impactText}>{frame.explanation}</Text>
          </View>
          <View style={styles.controlRow}>
            <Pressable style={styles.smallBtn} onPress={() => setTraceIdx((i) => Math.max(0, i - 1))}>
              <Text style={styles.smallBtnText}>Prev Step</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={() => setTraceIdx((i) => Math.min(lesson.traceFrames!.length - 1, i + 1))}>
              <Text style={styles.smallBtnText}>Next Step</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    if (lesson.kind === 'concept_map' && lesson.conceptNodes && lesson.conceptEdges) {
      const activeNode =
        lesson.conceptNodes.find((n) => n.id === activeNodeId) ?? lesson.conceptNodes[0];
      return (
        <View>
          <Svg width="100%" height={205} viewBox="0 0 320 205">
            {lesson.conceptEdges.map((edge, idx) => {
              const a = lesson.conceptNodes!.find((n) => n.id === edge.from);
              const b = lesson.conceptNodes!.find((n) => n.id === edge.to);
              if (!a || !b) return null;
              return (
                <Line
                  key={`${edge.from}-${edge.to}-${idx}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="rgba(167,139,250,0.55)"
                  strokeWidth={2}
                />
              );
            })}
            {lesson.conceptNodes.map((node) => {
              const isSel = node.id === activeNode.id;
              return (
                <React.Fragment key={node.id}>
                  <Rect
                    x={node.x - 42}
                    y={node.y - 16}
                    width={84}
                    height={32}
                    rx={12}
                    fill={isSel ? node.accent : '#141526'}
                    stroke={node.accent}
                    strokeWidth={2}
                    onPress={() => setActiveNodeId(node.id)}
                  />
                  <SvgText
                    x={node.x}
                    y={node.y + 4}
                    fontSize={9.5}
                    fontWeight="bold"
                    fill={isSel ? '#0B0F1A' : '#FFFFFF'}
                    textAnchor="middle">
                    {node.label}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>{activeNode.label}</Text>
            <Text style={styles.detailText}>{activeNode.definition}</Text>
            <Text style={styles.impactText}>Example: {activeNode.example}</Text>
          </View>
        </View>
      );
    }

    if (lesson.kind === 'chart' && lesson.chartPoints) {
      const pts = lesson.chartPoints;
      const maxV = Math.max(...pts.map((p) => p.value), 1);
      const polylineStr = pts
        .map((p, i) => {
          const x = 32 + (i * 256) / Math.max(1, pts.length - 1);
          const y = 115 - (p.value / maxV) * 86;
          return `${x},${y}`;
        })
        .join(' ');
      return (
        <View>
          <View style={styles.controlRow}>
            <Pressable style={[styles.chip, chartMode === 'bar' && styles.chipActive]} onPress={() => setChartMode('bar')}>
              <Text style={styles.chipText}>Bar Chart</Text>
            </Pressable>
            <Pressable style={[styles.chip, chartMode === 'line' && styles.chipActive]} onPress={() => setChartMode('line')}>
              <Text style={styles.chipText}>Line Curve</Text>
            </Pressable>
          </View>
          <Svg width="100%" height={145} viewBox="0 0 320 145">
            <Line x1={22} y1={115} x2={300} y2={115} stroke="#475569" strokeWidth={1.5} />
            {chartMode === 'bar' ? (
              pts.map((p, i) => {
                const h = (p.value / maxV) * 86;
                const x = 28 + i * 39;
                return (
                  <React.Fragment key={p.label}>
                    <Rect x={x} y={115 - h} width={26} height={h} rx={4} fill="#FF3B5C" />
                    <SvgText x={x + 13} y={108 - h} fontSize={9} fill="#fff" textAnchor="middle">{p.value}</SvgText>
                    <SvgText x={x + 13} y={130} fontSize={9} fill="#94A3B8" textAnchor="middle">x={p.label}</SvgText>
                  </React.Fragment>
                );
              })
            ) : (
              <>
                <Polyline points={polylineStr} fill="none" stroke="#38BDF8" strokeWidth={3} />
                {pts.map((p, i) => {
                  const x = 32 + (i * 256) / Math.max(1, pts.length - 1);
                  const y = 115 - (p.value / maxV) * 86;
                  return (
                    <React.Fragment key={p.label}>
                      <Circle cx={x} cy={y} r={4.5} fill="#FF3B5C" />
                      <SvgText x={x} y={130} fontSize={9} fill="#94A3B8" textAnchor="middle">{p.label}</SvgText>
                    </React.Fragment>
                  );
                })}
              </>
            )}
          </Svg>
        </View>
      );
    }

    return null;
  };

  return (
    <View style={styles.root}>
      {toast ? (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={15} color="#fff" />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      <GlowingCard variant="purple" pulse={!lightweightMode} animated={!lightweightMode} style={styles.card}>
        <View style={styles.headerRow}>
          <SectionTitle title="Advanced Visual Learning Studio" />
          <View style={styles.liteToggle}>
            <Text style={styles.meta}>Lite</Text>
            <Switch value={lightweightMode} onValueChange={setLightweightMode} trackColor={{ true: '#10B981', false: '#334155' }} />
          </View>
        </View>

        {/* Lesson selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {lessons.map((l) => (
            <Pressable
              key={l.id}
              onPress={() => selectLesson(l.id)}
              style={[styles.chip, lesson.id === l.id && styles.chipActive]}>
              <Text style={styles.chipText}>{l.subject}: {l.title.split(' ')[0]}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.title}>{lesson.title}</Text>
        <Text style={styles.meta}>{lesson.subtitle}</Text>
        <View style={styles.formulaPill}>
          <Text style={styles.formulaText}>{lesson.formulaOrRule}</Text>
        </View>

        {/* Interactive SVG Stage + Student Drawing Overlay */}
        <View style={styles.canvasWrap} {...panResponder.panHandlers}>
          {renderVisualCanvas()}
          {strokes.length > 0 ? (
            <Svg pointerEvents="none" style={StyleSheet.absoluteFill} viewBox="0 0 320 205">
              {strokes.map((d, i) => (
                <Path key={i} d={d} stroke="#FCD34D" strokeWidth={2.5} fill="none" strokeLinecap="round" />
              ))}
            </Svg>
          ) : null}
        </View>

        {/* Drawing & Revision Controls */}
        <View style={styles.controlRow}>
          <Pressable style={[styles.smallBtn, drawMode && styles.chipActive]} onPress={() => setDrawMode((v) => !v)}>
            <Ionicons name="pencil" size={13} color="#fff" />
            <Text style={styles.smallBtnText}>{drawMode ? 'Annotating' : 'Annotate'}</Text>
          </Pressable>
          {strokes.length > 0 ? (
            <Pressable style={styles.smallBtn} onPress={() => setStrokes([])}>
              <Text style={styles.smallBtnText}>Clear Ink</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.smallBtn} onPress={handleSaveLesson}>
            <Ionicons name="bookmark-outline" size={13} color="#fff" />
            <Text style={styles.smallBtnText}>Save</Text>
          </Pressable>
        </View>

        {/* Difficulty & Language */}
        <View style={styles.chipRow}>
          {DIFFICULTIES.map((d) => (
            <Pressable key={d} style={[styles.miniChip, difficulty === d && styles.miniChipActive]} onPress={() => setDifficulty(d)}>
              <Text style={styles.miniChipText}>{d}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.chipRow}>
          {LANGUAGES.map((lang) => (
            <Pressable key={lang} style={[styles.miniChip, language === lang && styles.miniChipActive]} onPress={() => setLanguage(lang)}>
              <Text style={styles.miniChipText}>{lang}</Text>
            </Pressable>
          ))}
        </View>

        {/* Synchronized Voice Narration + Speed */}
        <View style={styles.narrationBox}>
          <Text style={styles.detailTitle}>Step {stepIdx + 1}/{lesson.steps.length}: {safeStep.title}</Text>
          <Text style={styles.detailText}>{safeStep.narration[language] || safeStep.narration.English}</Text>
          <Text style={styles.impactText}>{difficulty}: {safeStep.noteByLevel[difficulty]}</Text>
          <View style={styles.controlRow}>
            <Pressable style={styles.voiceBtn} onPress={isSpeaking ? pauseOrStopSpeech : speakCurrent}>
              <Ionicons name={isSpeaking ? 'pause' : 'play'} size={15} color="#fff" />
              <Text style={styles.smallBtnText}>{isSpeaking ? 'Pause' : 'Play Voice'}</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={speakCurrent}>
              <Ionicons name="refresh" size={13} color="#fff" />
              <Text style={styles.smallBtnText}>Replay</Text>
            </Pressable>
            {SPEEDS.map((sp) => (
              <Pressable key={sp} style={[styles.miniChip, speed === sp && styles.miniChipActive]} onPress={() => setSpeed(sp)}>
                <Text style={styles.miniChipText}>{sp}x</Text>
              </Pressable>
            ))}
          </View>
          {lesson.steps.length > 1 ? (
            <View style={styles.controlRow}>
              <Pressable style={styles.smallBtn} onPress={() => setStepIdx((i) => Math.max(0, i - 1))}>
                <Text style={styles.smallBtnText}>Prev</Text>
              </Pressable>
              <Pressable style={styles.smallBtn} onPress={() => setStepIdx((i) => Math.min(lesson.steps.length - 1, i + 1))}>
                <Text style={styles.smallBtnText}>Next</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Interactive Checkpoint Quiz */}
        <View style={styles.quizBox}>
          <Text style={styles.detailTitle}>Checkpoint Quiz</Text>
          <Text style={styles.detailText}>{lesson.quiz.question}</Text>
          {lesson.quiz.options.map((opt, idx) => {
            const chosen = quizChoice === idx;
            const correct = idx === lesson.quiz.correctIndex;
            return (
              <Pressable
                key={opt}
                onPress={() => setQuizChoice(idx)}
                style={[
                  styles.quizOpt,
                  chosen && { borderColor: correct ? '#10B981' : '#EF4444', backgroundColor: correct ? 'rgba(16,185,129,0.18)' : 'rgba(239,68,68,0.18)' },
                ]}>
                <Text style={styles.detailText}>{opt}</Text>
              </Pressable>
            );
          })}
          {quizChoice !== null ? (
            <Text style={[styles.impactText, { color: quizChoice === lesson.quiz.correctIndex ? '#34D399' : '#F87171' }]}>
              {quizChoice === lesson.quiz.correctIndex ? 'Correct! ' : 'Try again — '}
              {lesson.quiz.explanation}
            </Text>
          ) : null}
        </View>
      </GlowingCard>

      {/* Notes / PDF-Text to Visual Lesson Generator */}
      <GlassCard style={styles.card}>
        <SectionTitle title="Notes to Visual Lesson Generator" />
        <TextInput
          value={notesInput}
          onChangeText={setNotesInput}
          placeholder="Paste study notes or extracted PDF text to build an interactive concept map..."
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.notesInput}
          multiline
        />
        <PrimaryButton title="Generate Visual Concept Map" onPress={handleGenerateFromNotes} />
        <SecondaryButton
          title="Reset Built-In Lessons"
          onPress={() => {
            setLessons(ADVANCED_VISUAL_LESSONS);
            selectLesson(ADVANCED_VISUAL_LESSONS[0].id);
          }}
        />
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12, marginTop: 12 },
  card: { padding: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liteToggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { color: '#fff', fontSize: 17, fontWeight: '700', marginTop: 6 },
  meta: { color: THEME.colors.textMuted, fontSize: 12 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: 10, backgroundColor: '#059669' },
  toastText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 16, backgroundColor: 'rgba(26,24,44,0.9)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.28)' },
  chipActive: { backgroundColor: '#C81E3A', borderColor: '#FF3B5C' },
  chipText: { color: '#fff', fontSize: 11.5, fontWeight: '600' },
  miniChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(30,32,48,0.85)' },
  miniChipActive: { backgroundColor: '#5B21B6' },
  miniChipText: { color: '#E2E8F0', fontSize: 11, fontWeight: '600' },
  formulaPill: { marginTop: 8, padding: 8, borderRadius: 8, backgroundColor: 'rgba(91,33,182,0.22)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.3)' },
  formulaText: { color: '#DDD6FE', fontSize: 12, fontFamily: 'monospace', textAlign: 'center' },
  canvasWrap: { marginTop: 10, padding: 8, borderRadius: 12, backgroundColor: '#090A14', borderWidth: 1, borderColor: 'rgba(148,163,184,0.2)' },
  detailCard: { marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.04)' },
  detailTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  detailText: { color: THEME.colors.textSecondary, fontSize: 12, marginTop: 3, lineHeight: 18 },
  impactText: { color: '#FCD34D', fontSize: 11.5, marginTop: 4 },
  codeLine: { color: '#38BDF8', fontFamily: 'monospace', fontSize: 11.5, fontWeight: '700' },
  controlRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 8 },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: 'rgba(30,41,59,0.9)' },
  voiceBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#C81E3A' },
  smallBtnText: { color: '#fff', fontSize: 11.5, fontWeight: '700' },
  narrationBox: { marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: 'rgba(9,10,18,0.65)', borderWidth: 1, borderColor: 'rgba(255,59,92,0.22)' },
  quizBox: { marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: 'rgba(9,10,18,0.65)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.25)' },
  quizOpt: { padding: 9, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(148,163,184,0.25)', marginTop: 6 },
  notesInput: { backgroundColor: 'rgba(9,10,18,0.85)', borderWidth: 1, borderColor: 'rgba(148,163,184,0.25)', borderRadius: 10, color: '#fff', padding: 10, minHeight: 80, textAlignVertical: 'top', fontSize: 13, marginBottom: 10 },
});
