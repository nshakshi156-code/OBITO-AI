import React, { useEffect, useState } from 'react';
import {
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { LoadingAnimation } from '@/components/animations';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  aiService,
  type VisualLesson,
  type VisualLessonStep,
} from '@/services/api/aiService';
import { firestoreService } from '@/services/firebase/firestoreService';
import { getCurrentFirebaseUser } from '@/services/firebase/firebaseAuth';
import type { OnboardingData } from '@/services/auth/onboardingService';

interface StrokePoint { x: number; y: number }
interface Stroke { points: StrokePoint[]; color: string; width: number }

export interface SharinganVisualClassroomProps {
  subject: string;
  language: string;
  student?: OnboardingData | null;
}

const ACCENT_COLORS: Record<VisualLessonStep['accent'], string> = {
  definition: THEME.colors.purpleGlow,
  example: THEME.colors.cyan,
  important: THEME.colors.orangeGlow,
  calculation: THEME.colors.crimsonGlow,
  conclusion: THEME.colors.success,
};

export function SharinganVisualClassroom({
  subject,
  language,
  student,
}: SharinganVisualClassroomProps) {
  const { width } = useWindowDimensions();
  const [topic, setTopic] = useState('');
  const [lesson, setLesson] = useState<VisualLesson | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [askText, setAskText] = useState('');
  const [answer, setAnswer] = useState('');
  const [asking, setAsking] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [tool, setTool] = useState<'pen' | 'highlight' | 'eraser'>('pen');
  const [strokes, setStrokes] = useState<Stroke[]>([]);

  const boardWidth = Math.max(300, width - (width >= 768 ? 72 : 32));
  const boardHeight = width >= 768 ? 430 : 330;

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => {
      if (tool === 'eraser') return;
      const { locationX, locationY } = event.nativeEvent;
      const stroke: Stroke = {
        points: [{ x: locationX, y: locationY }],
        color: tool === 'highlight' ? 'rgba(255, 180, 60, 0.55)' : THEME.colors.crimsonGlow,
        width: tool === 'highlight' ? 18 : 3,
      };
      setStrokes((prev) => [...prev, stroke]);
    },
    onPanResponderMove: (event) => {
      if (tool === 'eraser') {
        const { locationX, locationY } = event.nativeEvent;
        setStrokes((prev) => prev.filter((stroke) => {
          const near = stroke.points.some((point) =>
            Math.abs(point.x - locationX) < 18 && Math.abs(point.y - locationY) < 18
          );
          return !near;
        }));
        return;
      }
      const { locationX, locationY } = event.nativeEvent;
      setStrokes((prev) => {
        const copy = [...prev];
        if (copy.length === 0) return copy;
        const latest = copy[copy.length - 1];
        copy[copy.length - 1] = {
          ...latest,
          points: [...latest.points, { x: locationX, y: locationY }],
        };
        return copy;
      });
    },
    onPanResponderRelease: () => undefined,
  });

  useEffect(() => {
    return () => {
      void Speech.stop();
    };
  }, []);

  const step = lesson?.steps[stepIndex] ?? null;

  const generateLesson = async (overrideTopic?: string) => {
    const selectedTopic = (overrideTopic ?? topic).trim();
    if (!selectedTopic) {
      setErrorMsg('Enter a topic to begin the visual classroom.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setAnswer('');
    setStepIndex(0);
    setStrokes([]);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    try {
      const res = await aiService.generateVisualLesson({
        topic: selectedTopic,
        subject,
        language,
        student: student ?? undefined,
      });
      setLesson(res.lesson);
      setTopic(res.lesson.topic);
    } catch (err) {
      setLesson(null);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate this visual lesson.');
    } finally {
      setLoading(false);
    }
  };

  const speakStep = async (stepToSpeak: VisualLessonStep) => {
    await Speech.stop();
    if (muted) return;
    setSpeaking(true);
    await Speech.speak(`${stepToSpeak.title}. ${stepToSpeak.narration}`, {
      language: language === 'Tamil' ? 'ta-IN' : language === 'Hindi' ? 'hi-IN' : 'en-US',
      rate: 0.92,
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const pauseNarration = async () => {
    if (Platform.OS === 'ios' || Platform.OS === 'web') {
      await Speech.pause();
    } else {
      await Speech.stop();
    }
    setSpeaking(false);
  };

  const replayNarration = async () => {
    if (step) await speakStep(step);
  };

  const navigateStep = async (nextIndex: number) => {
    if (!lesson) return;
    const bounded = Math.max(0, Math.min(lesson.steps.length - 1, nextIndex));
    await Speech.stop();
    setSpeaking(false);
    setStepIndex(bounded);
  };

  const askCurrentLesson = async () => {
    const question = askText.trim();
    if (!lesson || !step || !question) return;
    setAsking(true);
    setAnswer('');
    setErrorMsg('');
    try {
      const res = await aiService.sendChat({
        message: `Question about the current visual lesson:\nTopic: ${lesson.topic}\nCurrent step: ${step.title}\nStep explanation: ${step.narration}\nStudent question: ${question}`,
        mode: 'visual',
        language,
        subject,
        student: student ?? undefined,
        history: answer ? [{ role: 'assistant', content: answer }] : undefined,
      });
      setAnswer(res.reply);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to answer your question.');
    } finally {
      setAsking(false);
    }
  };

  const saveBoard = async () => {
    const uid = getCurrentFirebaseUser()?.uid;
    if (!uid || !lesson) {
      setErrorMsg('Sign in and generate a lesson before saving your whiteboard.');
      return;
    }
    try {
      await firestoreService.setUserDoc('savedProjects', `sharingan-lesson-${Date.now()}`, uid, {
        id: `sharingan-lesson-${Date.now()}`,
        labType: 'sharingan_visual_lesson',
        title: lesson.topic,
        payload: {
          lesson,
          currentStep: stepIndex,
          strokes,
          zoom,
          pan,
        },
      });
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save this lesson board.');
    }
  };

  const pointsToPolyline = (points?: { x: number; y: number; label?: string }[]) =>
    (points ?? []).map((point) => `${point.x * boardWidth / 100},${point.y * boardHeight / 100}`).join(' ');

  const visualAccent = step ? ACCENT_COLORS[step.accent] : THEME.colors.purpleGlow;

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.topicRow}>
        <TextInput
          value={topic}
          onChangeText={setTopic}
          placeholder="Enter a topic: e.g. Newton's Second Law"
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.topicInput}
          onSubmitEditing={() => void generateLesson()}
        />
        <PrimaryButton
          title={loading ? 'Creating...' : 'Teach Visually'}
          icon={<Ionicons name="easel-outline" size={18} color="#fff" />}
          onPress={() => void generateLesson()}
          disabled={loading}
          style={styles.generateBtn}
        />
      </View>

      {errorMsg ? (
        <ErrorMessage
          title="Visual Classroom"
          message={errorMsg}
          onRetry={lesson ? () => void generateLesson(lesson.topic) : undefined}
        />
      ) : null}

      {loading ? (
        <GlassCard style={styles.loadingCard}>
          <LoadingAnimation size={42} label="SHARINGAN AI is preparing the visual lesson..." />
        </GlassCard>
      ) : null}

      {!loading && !lesson ? (
        <GlassCard style={styles.emptyCard}>
          <Ionicons name="easel-outline" size={48} color={THEME.colors.purpleGlow} />
          <Text style={styles.emptyTitle}>Advanced Visual Classroom</Text>
          <Text style={styles.emptyText}>
            Enter any topic to receive a structured, progressively narrated AI whiteboard lesson.
          </Text>
        </GlassCard>
      ) : null}

      {lesson && step ? (
        <>
          <GlassCard style={styles.lessonHeader}>
            <View style={styles.lessonTitleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.lessonTopic}>{lesson.topic}</Text>
                <Text style={styles.lessonMeta}>
                  {lesson.subject} • Step {stepIndex + 1} of {lesson.steps.length}
                </Text>
              </View>
              <Pressable onPress={() => void saveBoard()} style={styles.iconBtn}>
                <Ionicons name="save-outline" size={20} color={THEME.colors.orangeGlow} />
              </Pressable>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${((stepIndex + 1) / lesson.steps.length) * 100}%` },
                ]}
              />
            </View>
          </GlassCard>

          <View
            {...panResponder.panHandlers}
            style={[
              styles.board,
              {
                width: boardWidth,
                height: boardHeight,
                transform: [{ scale: zoom }, { translateX: pan.x }, { translateY: pan.y }],
              },
            ]}
          >
            <View style={[styles.accentBar, { backgroundColor: visualAccent }]} />
            <Text style={[styles.stepTitle, { color: visualAccent }]}>{step.title}</Text>
            <Text style={styles.caption}>{step.caption}</Text>

            <View style={styles.visualArea}>
              {step.visual.kind === 'equation' || step.equation ? (
                <View style={styles.equationCard}>
                  <Text style={styles.handwrittenEquation}>{step.equation || step.visual.label || 'Equation'}</Text>
                </View>
              ) : null}

              {step.visual.kind === 'diagram' ? (
                <Svg width="100%" height="100%" viewBox={`0 0 ${boardWidth} ${boardHeight * 0.55}`}>
                  <Rect x="44" y="36" width="120" height="72" rx="18" fill="rgba(129,43,219,.16)" stroke={THEME.colors.purpleGlow} />
                  <Rect x={boardWidth - 164} y="36" width="120" height="72" rx="18" fill="rgba(255,23,79,.12)" stroke={THEME.colors.crimsonGlow} />
                  <Line x1="164" y1="72" x2={boardWidth - 164} y2="72" stroke={THEME.colors.cyan} strokeWidth="3" />
                  <Circle cx={boardWidth / 2} cy="72" r="18" fill={THEME.colors.deepBlack} stroke={THEME.colors.orangeGlow} />
                  <SvgText x="104" y="78" fill="#fff" fontSize="15" textAnchor="middle">{step.visual.label || 'Concept A'}</SvgText>
                  <SvgText x={boardWidth - 104} y="78" fill="#fff" fontSize="15" textAnchor="middle">Result</SvgText>
                </Svg>
              ) : null}

              {step.visual.kind === 'graph' ? (
                <Svg width="100%" height="100%" viewBox={`0 0 ${boardWidth} ${boardHeight * 0.55}`}>
                  <Line x1="40" y1={boardHeight * 0.52} x2={boardWidth - 35} y2={boardHeight * 0.52} stroke={THEME.colors.silverMuted} strokeWidth="2" />
                  <Line x1="40" y1="20" x2="40" y2={boardHeight * 0.52} stroke={THEME.colors.silverMuted} strokeWidth="2" />
                  <Polyline
                    points={pointsToPolyline(step.visual.points)}
                    fill="none"
                    stroke={THEME.colors.cyan}
                    strokeWidth="5"
                  />
                  {(step.visual.points ?? []).map((point, index) => (
                    <Circle
                      key={`${point.x}-${point.y}-${index}`}
                      cx={point.x * boardWidth / 100}
                      cy={point.y * boardHeight * 0.55 / 100}
                      r="6"
                      fill={THEME.colors.orangeGlow}
                    />
                  ))}
                  {step.visual.label ? (
                    <SvgText x={boardWidth / 2} y="18" fill={THEME.colors.textSecondary} fontSize="13" textAnchor="middle">
                      {step.visual.label}
                    </SvgText>
                  ) : null}
                </Svg>
              ) : null}
            </View>

            <View style={styles.narrationBox}>
              <Text style={styles.narration}>{step.narration}</Text>
            </View>

            <Svg
              width="100%"
              height="100%"
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              {strokes.map((stroke, index) => (
                <Path
                  key={index}
                  d={stroke.points.map((point, i) =>
                    `${i === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
                  ).join(' ')}
                  stroke={stroke.color}
                  strokeWidth={stroke.width}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={tool === 'highlight' ? 0.7 : 1}
                />
              ))}
            </Svg>
          </View>

          <View style={styles.toolRow}>
            {(['pen', 'highlight', 'eraser'] as const).map((item) => (
              <Pressable
                key={item}
                onPress={() => setTool(item)}
                style={[styles.toolBtn, tool === item && styles.toolBtnActive]}
              >
                <Ionicons
                  name={item === 'pen' ? 'pencil-outline' : item === 'highlight' ? 'color-wand-outline' : 'trash-outline'}
                  size={17}
                  color={tool === item ? THEME.colors.textPrimary : THEME.colors.silverMuted}
                />
                <Text style={styles.toolText}>{item}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => setStrokes([])} style={styles.toolBtn}>
              <Ionicons name="close-circle-outline" size={17} color={THEME.colors.error} />
              <Text style={styles.toolText}>Clear</Text>
            </Pressable>
            <Pressable onPress={() => setZoom((v) => Math.min(1.6, v + 0.1))} style={styles.toolBtn}>
              <Ionicons name="add-circle-outline" size={17} color={THEME.colors.purpleGlow} />
              <Text style={styles.toolText}>Zoom</Text>
            </Pressable>
            <Pressable onPress={() => setZoom((v) => Math.max(0.8, v - 0.1))} style={styles.toolBtn}>
              <Ionicons name="remove-circle-outline" size={17} color={THEME.colors.purpleGlow} />
              <Text style={styles.toolText}>Out</Text>
            </Pressable>
            <Pressable onPress={() => setPan((p) => ({ ...p, x: p.x - 16 }))} style={styles.toolBtn}>
              <Ionicons name="arrow-back-circle-outline" size={17} color={THEME.colors.cyan} />
              <Text style={styles.toolText}>Left</Text>
            </Pressable>
            <Pressable onPress={() => setPan((p) => ({ ...p, x: p.x + 16 }))} style={styles.toolBtn}>
              <Ionicons name="arrow-forward-circle-outline" size={17} color={THEME.colors.cyan} />
              <Text style={styles.toolText}>Right</Text>
            </Pressable>
            <Pressable onPress={() => setPan((p) => ({ ...p, y: p.y - 16 }))} style={styles.toolBtn}>
              <Ionicons name="arrow-up-circle-outline" size={17} color={THEME.colors.cyan} />
              <Text style={styles.toolText}>Up</Text>
            </Pressable>
            <Pressable onPress={() => setPan((p) => ({ ...p, y: p.y + 16 }))} style={styles.toolBtn}>
              <Ionicons name="arrow-down-circle-outline" size={17} color={THEME.colors.cyan} />
              <Text style={styles.toolText}>Down</Text>
            </Pressable>
          </View>

          <View style={styles.transportRow}>
            <SecondaryButton
              title="Previous"
              icon={<Ionicons name="play-skip-back" size={16} color={THEME.colors.silver} />}
              onPress={() => void navigateStep(stepIndex - 1)}
              disabled={stepIndex === 0}
              style={styles.transportBtn}
            />
            {speaking ? (
              <PrimaryButton
                title="Pause"
                icon={<Ionicons name="pause" size={16} color="#fff" />}
                onPress={() => void pauseNarration()}
                style={styles.transportBtn}
              />
            ) : (
              <PrimaryButton
                title="Play"
                icon={<Ionicons name="play" size={16} color="#fff" />}
                onPress={() => void speakStep(step)}
                style={styles.transportBtn}
              />
            )}
            <SecondaryButton
              title="Replay"
              icon={<Ionicons name="refresh" size={16} color={THEME.colors.purpleGlow} />}
              onPress={() => void replayNarration()}
              style={styles.transportBtn}
            />
            <SecondaryButton
              title="Next"
              icon={<Ionicons name="play-skip-forward" size={16} color={THEME.colors.silver} />}
              onPress={() => void navigateStep(stepIndex + 1)}
              disabled={stepIndex >= lesson.steps.length - 1}
              style={styles.transportBtn}
            />
          </View>

          <View style={styles.captionRow}>
            <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={18} color={THEME.colors.cyan} />
            <Text style={styles.captionText}>{step.caption}</Text>
            <Pressable onPress={() => setMuted((value) => !value)} style={styles.muteBtn}>
              <Text style={styles.muteText}>{muted ? 'Unmute' : 'Mute'}</Text>
            </Pressable>
          </View>

          {lesson.objectives.length > 0 ? (
            <GlassCard style={styles.infoCard}>
              <Text style={styles.infoTitle}>Learning Objectives</Text>
              {lesson.objectives.map((item) => (
                <Text key={item} style={styles.infoItem}>• {item}</Text>
              ))}
            </GlassCard>
          ) : null}

          {lesson.commonMistakes.length > 0 || lesson.quickRevision.length > 0 ? (
            <View style={styles.infoGrid}>
              {lesson.commonMistakes.length > 0 ? (
                <GlassCard style={styles.infoCardSmall}>
                  <Text style={styles.infoTitle}>Common Mistakes</Text>
                  {lesson.commonMistakes.map((item) => (
                    <Text key={item} style={styles.infoItem}>• {item}</Text>
                  ))}
                </GlassCard>
              ) : null}
              {lesson.quickRevision.length > 0 ? (
                <GlassCard style={styles.infoCardSmall}>
                  <Text style={styles.infoTitle}>Quick Revision</Text>
                  {lesson.quickRevision.map((item) => (
                    <Text key={item} style={styles.infoItem}>• {item}</Text>
                  ))}
                </GlassCard>
              ) : null}
            </View>
          ) : null}

          <GlassCard style={styles.askCard}>
            <Text style={styles.infoTitle}>Ask SHARINGAN about this step</Text>
            <View style={styles.askRow}>
              <TextInput
                value={askText}
                onChangeText={setAskText}
                placeholder="Ask a question about the current explanation..."
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.askInput}
                multiline
              />
              <SecondaryButton
                title={asking ? 'Thinking...' : 'Ask'}
                onPress={() => void askCurrentLesson()}
                disabled={asking || !askText.trim()}
                style={styles.askBtn}
              />
            </View>
            {answer ? <Text style={styles.answerText}>{answer}</Text> : null}
          </GlassCard>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  topicRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
    alignItems: 'center',
  },
  topicInput: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.deepBlack,
    color: THEME.colors.textPrimary,
    paddingHorizontal: THEME.spacing.md,
  },
  generateBtn: { minHeight: 48, paddingHorizontal: THEME.spacing.md },
  loadingCard: { minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  emptyCard: { minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 20 },
  emptyText: { color: THEME.colors.silverMuted, textAlign: 'center', maxWidth: 420, lineHeight: 20 },
  lessonHeader: { gap: 10 },
  lessonTitleRow: { flexDirection: 'row', alignItems: 'center' },
  lessonTopic: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 18 },
  lessonMeta: { color: THEME.colors.silverMuted, marginTop: 3, fontSize: 12 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)', alignItems: 'center', justifyContent: 'center' },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: THEME.colors.deepBlack, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: THEME.colors.crimsonGlow, borderRadius: 3 },
  board: {
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: '#090711',
    padding: 22,
  },
  accentBar: { width: 70, height: 5, borderRadius: 3, marginBottom: 10 },
  stepTitle: { fontFamily: THEME.fonts.displayBold, fontSize: 20, marginBottom: 6 },
  caption: { color: THEME.colors.textSecondary, fontSize: 13, marginBottom: 10 },
  visualArea: { height: '46%', alignItems: 'center', justifyContent: 'center' },
  equationCard: { minWidth: '70%', alignItems: 'center', paddingVertical: 24, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,.09)', backgroundColor: 'rgba(129,43,219,.08)' },
  handwrittenEquation: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 24, letterSpacing: 1 },
  narrationBox: { maxHeight: '28%', marginTop: 8, borderLeftWidth: 3, borderLeftColor: THEME.colors.crimsonGlow, paddingHorizontal: 12, paddingVertical: 6 },
  narration: { color: THEME.colors.textPrimary, fontSize: 14, lineHeight: 21 },
  toolRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  toolBtn: { minWidth: 58, height: 42, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  toolBtnActive: { backgroundColor: THEME.colors.crimsonGlow, borderColor: THEME.colors.crimsonGlow },
  toolText: { color: THEME.colors.silverMuted, fontSize: 10, textTransform: 'capitalize' },
  transportRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  transportBtn: { minHeight: 44, minWidth: 92 },
  captionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: THEME.radius.md, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)', padding: 10 },
  captionText: { flex: 1, color: THEME.colors.textPrimary, fontSize: 12, lineHeight: 18 },
  muteBtn: { borderWidth: 1, borderColor: THEME.colors.cyan, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5 },
  muteText: { color: THEME.colors.cyan, fontSize: 11 },
  infoCard: { gap: 5 },
  infoTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 14, marginBottom: 4 },
  infoItem: { color: THEME.colors.textSecondary, fontSize: 13, lineHeight: 19 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: THEME.spacing.sm },
  infoCardSmall: { flexGrow: 1, width: '48%', minWidth: 220, gap: 5 },
  askCard: { gap: 8 },
  askRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  askInput: { flex: 1, minHeight: 54, maxHeight: 100, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)', borderRadius: THEME.radius.md, backgroundColor: THEME.colors.deepBlack, color: THEME.colors.textPrimary, paddingHorizontal: 12, paddingVertical: 10 },
  askBtn: { minHeight: 54 },
  answerText: { color: THEME.colors.textPrimary, fontSize: 13, lineHeight: 20, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.12)', paddingTop: 10 },
});
