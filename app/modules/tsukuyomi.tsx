import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ScreenContainer,
  SectionTitle,
} from '@/components/common';
import { ExamRunnerView } from '@/components/tsukuyomi/ExamRunnerView';
import { ResultAnalyticsView } from '@/components/tsukuyomi/ResultAnalyticsView';
import { THEME } from '@/constants/theme';
import {
  ExamMode,
  ExamQuestion,
  QuestionDifficulty,
  QuestionType,
  TestAnalyticsReport,
  TestCategory,
  tsukuyomiService,
  TsukuyomiTestSession,
  TsukuyomiWorkspace,
} from '@/services/api/tsukuyomiService';
import { useAppStore } from '@/stores/useAppStore';

type ScreenView = 'command' | 'generator' | 'exam' | 'analytics' | 'history';

const COMMAND_TILES: {
  id: TestCategory;
  label: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  defaultMode: ExamMode;
}[] = [
  { id: 'quick_practice', label: 'Quick Practice', desc: 'Instant explanations', icon: 'flash-outline', defaultMode: 'practice' },
  { id: 'chapter', label: 'Chapter-wise Tests', desc: 'Target one chapter', icon: 'book-outline', defaultMode: 'practice' },
  { id: 'subject', label: 'Subject-wise Tests', desc: 'Full subject drill', icon: 'layers-outline', defaultMode: 'exam' },
  { id: 'mock', label: 'Full-Length Mock', desc: 'Timed exam simulation', icon: 'stopwatch-outline', defaultMode: 'exam' },
  { id: 'pyq', label: 'Previous-Year Practice', desc: 'Verified past samples', icon: 'document-text-outline', defaultMode: 'exam' },
  { id: 'daily_challenge', label: 'Daily Challenge', desc: 'Bonus daily XP test', icon: 'flame-outline', defaultMode: 'adaptive' },
  { id: 'custom', label: 'Custom Test', desc: 'Pick types & difficulty', icon: 'options-outline', defaultMode: 'practice' },
];

const QUESTION_TYPE_OPTIONS: { id: QuestionType; label: string }[] = [
  { id: 'mcq', label: 'MCQ' },
  { id: 'multiple_select', label: 'Multi-Select' },
  { id: 'true_false', label: 'True/False' },
  { id: 'fill_blank', label: 'Fill Blank' },
  { id: 'match', label: 'Match' },
  { id: 'assertion_reason', label: 'Assertion-Reason' },
  { id: 'numerical', label: 'Numerical' },
  { id: 'passage', label: 'Passage' },
  { id: 'image_based', label: 'Diagram' },
];

export default function TsukuyomiScreen() {
  const onboarding = useAppStore((s) => s.onboarding);
  const [view, setView] = useState<ScreenView>('command');
  const [workspace, setWorkspace] = useState<TsukuyomiWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingTest, setStartingTest] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Active exam & analytics state
  const [activeTest, setActiveTest] = useState<TsukuyomiTestSession | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<ExamQuestion[]>([]);
  const [activeReport, setActiveReport] = useState<TestAnalyticsReport | null>(null);
  const [newAchievements, setNewAchievements] = useState<string[]>([]);

  // Generator state
  const [category, setCategory] = useState<TestCategory>('custom');
  const [mode, setMode] = useState<ExamMode>('practice');
  const [grade, setGrade] = useState(onboarding?.educationLevel || 'All');
  const [board, setBoard] = useState(onboarding?.educationBoard || 'CBSE');
  const [subject, setSubject] = useState('All');
  const [chapter, setChapter] = useState('');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | 'mixed'>('mixed');
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([]);
  const [questionCount, setQuestionCount] = useState('6');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState('15');
  const [includeAi, setIncludeAi] = useState(false);

  const loadWorkspace = useCallback(() => {
    setErrorText(null);
    return tsukuyomiService
      .getWorkspace()
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Infinite Tsukuyomi.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    tsukuyomiService
      .getWorkspace()
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Infinite Tsukuyomi.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const launchTest = async (override?: { category: TestCategory; mode: ExamMode }) => {
    setStartingTest(true);
    setErrorText(null);
    try {
      const cat = override?.category ?? category;
      const m = override?.mode ?? mode;
      const res = await tsukuyomiService.createTest({
        category: cat,
        mode: m,
        grade: grade === 'All' ? undefined : grade,
        board,
        subject: subject === 'All' ? undefined : subject,
        chapter: chapter.trim() || undefined,
        difficulty,
        questionTypes: selectedTypes.length > 0 ? selectedTypes : undefined,
        questionCount: Math.max(1, Math.min(25, Number(questionCount) || 6)),
        timeLimitMinutes: Math.max(3, Math.min(180, Number(timeLimitMinutes) || 15)),
        includeAiQuestions: includeAi,
      });
      setActiveTest(res.test);
      setActiveQuestions(res.questions);
      setActiveReport(null);
      setNewAchievements([]);
      setView('exam');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to start test.');
    } finally {
      setStartingTest(false);
    }
  };

  const handleResumeTest = async (testId: string) => {
    setLoading(true);
    setErrorText(null);
    try {
      const res = await tsukuyomiService.getTest(testId);
      setActiveTest(res.test);
      setActiveQuestions(res.questions);
      if (res.report) {
        setActiveReport(res.report);
        setView('analytics');
      } else {
        setView('exam');
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to load test.');
    } finally {
      setLoading(false);
    }
  };

  const toggleType = (t: QuestionType) => {
    setSelectedTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="study" />
      <CustomHeader
        title="INFINITE TSUKUYOMI"
        subtitle="Advanced Quiz & Examination Engine"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {view !== 'exam' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
            {(
              [
                { id: 'command', label: 'Exam Centre', icon: 'planet-outline' },
                { id: 'generator', label: 'Smart Generator', icon: 'options-outline' },
                { id: 'history', label: 'My Test History', icon: 'time-outline' },
              ] as const
            ).map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setView(t.id)}
                style={[styles.tabChip, view === t.id && styles.tabChipActive]}
              >
                <Ionicons name={t.icon} size={14} color={THEME.colors.textPrimary} />
                <Text style={styles.tabChipText}>{t.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {errorText ? <ErrorMessage message={errorText} onRetry={() => void loadWorkspace()} /> : null}
        {(loading && !workspace) || startingTest ? (
          <LoadingAnimation label={startingTest ? 'Constructing Tsukuyomi Realm...' : 'Loading Exam Engine...'} />
        ) : null}

        {/* EXAM COMMAND CENTRE */}
        {view === 'command' && workspace ? (
          <View style={{ gap: 14 }}>
            <GlowingCard style={styles.heroCard}>
              <Text style={styles.eyebrow}>TSUKUYOMI ARENA</Text>
              <Text style={styles.heroTitle}>
                {workspace.stats.totalXp} XP • Best Accuracy: {workspace.stats.bestScorePercent}%
              </Text>
              <Text style={styles.heroMeta}>
                Verified Question Bank: {workspace.questionBankSummary.totalQuestions} Questions (
                {workspace.questionBankSummary.previousYearCount} PYQ Samples) •{' '}
                {workspace.stats.achievements.length} Achievements
              </Text>
            </GlowingCard>

            {workspace.inProgressTests.length > 0 ? (
              <>
                <SectionTitle title="Resume Interrupted Tests" />
                {workspace.inProgressTests.map((t) => (
                  <Pressable key={t.id} onPress={() => void handleResumeTest(t.id)}>
                    <GlassCard style={styles.resumeCard}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.resumeTitle}>{t.title}</Text>
                        <Text style={styles.resumeMeta}>
                          {t.mode.toUpperCase()} • {Object.keys(t.answers).length}/{t.questionIds.length} answered
                        </Text>
                      </View>
                      <Text style={styles.resumeBtn}>Resume →</Text>
                    </GlassCard>
                  </Pressable>
                ))}
              </>
            ) : null}

            <SectionTitle title="Examination Modes & Tests" />
            <View style={styles.tileGrid}>
              {COMMAND_TILES.map((tile) => (
                <Pressable
                  key={tile.id}
                  onPress={() => {
                    setCategory(tile.id);
                    setMode(tile.defaultMode);
                    if (tile.id === 'quick_practice' || tile.id === 'daily_challenge') {
                      void launchTest({ category: tile.id, mode: tile.defaultMode });
                    } else {
                      setView('generator');
                    }
                  }}
                  style={styles.tilePress}
                >
                  <GlassCard style={styles.tileCard}>
                    <Ionicons name={tile.icon} size={20} color={THEME.colors.crimsonGlow} />
                    <Text style={styles.tileTitle}>{tile.label}</Text>
                    <Text style={styles.tileDesc}>{tile.desc}</Text>
                  </GlassCard>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {/* SMART TEST GENERATOR */}
        {view === 'generator' && workspace ? (
          <GlassCard style={styles.genCard}>
            <Text style={styles.eyebrow}>SMART TEST GENERATOR</Text>

            <Text style={styles.label}>Examination Mode</Text>
            <View style={styles.wrapRow}>
              {(['practice', 'exam', 'revision', 'adaptive'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setMode(m)}
                  style={[styles.chip, mode === m && styles.chipActive]}
                >
                  <Text style={styles.chipText}>{m.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Subject</Text>
            <View style={styles.wrapRow}>
              {['All', ...workspace.questionBankSummary.subjects].map((sub) => (
                <Pressable
                  key={sub}
                  onPress={() => setSubject(sub)}
                  style={[styles.chip, subject === sub && styles.chipPurple]}
                >
                  <Text style={styles.chipText}>{sub}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.label}>Grade</Text>
                <TextInput
                  value={grade}
                  onChangeText={setGrade}
                  placeholder="All or Grade 10"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={styles.input}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>Board</Text>
                <TextInput
                  value={board}
                  onChangeText={setBoard}
                  placeholder="CBSE"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={styles.label}>Chapter / Topic Filter (optional)</Text>
            <TextInput
              value={chapter}
              onChangeText={setChapter}
              placeholder="e.g., Quadratic Equations"
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>Difficulty</Text>
            <View style={styles.wrapRow}>
              {(['mixed', 'easy', 'medium', 'hard'] as const).map((d) => (
                <Pressable
                  key={d}
                  onPress={() => setDifficulty(d)}
                  style={[styles.chip, difficulty === d && styles.chipActive]}
                >
                  <Text style={styles.chipText}>{d.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Question Types (leave empty for all 9 types)</Text>
            <View style={styles.wrapRow}>
              {QUESTION_TYPE_OPTIONS.map((qt) => (
                <Pressable
                  key={qt.id}
                  onPress={() => toggleType(qt.id)}
                  style={[styles.chip, selectedTypes.includes(qt.id) && styles.chipPurple]}
                >
                  <Text style={styles.chipText}>{qt.label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.label}>Questions</Text>
                <TextInput
                  value={questionCount}
                  onChangeText={setQuestionCount}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>Time Limit (min)</Text>
                <TextInput
                  value={timeLimitMinutes}
                  onChangeText={setTimeLimitMinutes}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
            </View>

            <Pressable
              onPress={() => setIncludeAi((v) => !v)}
              style={[styles.aiToggle, includeAi && styles.chipPurple]}
            >
              <Ionicons
                name={includeAi ? 'checkbox' : 'square-outline'}
                size={18}
                color={THEME.colors.purpleGlow}
              />
              <Text style={styles.chipText}>
                Include 2 extra Sharingan AI curriculum-grounded MCQs
              </Text>
            </Pressable>

            <PrimaryButton title="Enter Infinite Tsukuyomi" onPress={() => void launchTest()} />
          </GlassCard>
        ) : null}

        {/* EXAM RUNNER */}
        {view === 'exam' && activeTest && activeQuestions.length > 0 ? (
          <ExamRunnerView
            session={activeTest}
            questions={activeQuestions}
            onSubmitted={(test, report, achievements) => {
              setActiveTest(test);
              setActiveReport(report);
              setNewAchievements(achievements);
              void loadWorkspace();
              setView('analytics');
            }}
            onExit={() => {
              void loadWorkspace();
              setView('command');
            }}
          />
        ) : null}

        {/* RESULT ANALYTICS */}
        {view === 'analytics' && activeReport ? (
          <ResultAnalyticsView
            report={activeReport}
            newAchievements={newAchievements}
            onBackToCommand={() => setView('command')}
          />
        ) : null}

        {/* TEST HISTORY */}
        {view === 'history' && workspace ? (
          workspace.testHistory.length === 0 ? (
            <EmptyState
              title="No Completed Tests Yet"
              description="Complete a Quick Practice or Mock Test to view score analytics and AI performance breakdowns."
            />
          ) : (
            <View style={{ gap: 10 }}>
              {workspace.testHistory.map((h) => (
                <Pressable key={h.id} onPress={() => void handleResumeTest(h.id)}>
                  <GlassCard style={styles.resumeCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resumeTitle}>{h.title}</Text>
                      <Text style={styles.resumeMeta}>
                        {h.mode.toUpperCase()} • {h.score}/{h.maxScore} ({h.accuracyPercent}%) • +{h.xpEarned} XP
                      </Text>
                    </View>
                    <Text style={styles.resumeBtn}>Analytics →</Text>
                  </GlassCard>
                </Pressable>
              ))}
            </View>
          )
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  tabStrip: { maxHeight: 42 },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  tabChipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  tabChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  heroCard: { padding: 16, gap: 6 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  heroTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.lg },
  heroMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  resumeCard: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  resumeTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.sm },
  resumeMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, marginTop: 2 },
  resumeBtn: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tilePress: { width: '48%' },
  tileCard: { padding: 14, gap: 6 },
  tileTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  tileDesc: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  genCard: { padding: 14, gap: 10 },
  label: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  chipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  chipPurple: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  row: { flexDirection: 'row', gap: 8 },
  col: { flex: 1, gap: 4 },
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
  aiToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
});
