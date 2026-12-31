import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ProgressBar,
  RichAiMessageText,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  DateRangeOption,
  ReportType,
  rinneganService,
  RinneganWorkspace,
  SubjectMasteryDetail,
} from '@/services/api/rinneganService';

type RinneganTab = 'overview' | 'subjects' | 'exams' | 'ai' | 'reports';

const REPORT_TYPES: { id: ReportType; label: string }[] = [
  { id: 'daily', label: 'Daily Summary' },
  { id: 'weekly', label: 'Weekly Report' },
  { id: 'monthly', label: 'Monthly Progress' },
  { id: 'subject', label: 'Subject Report' },
  { id: 'exam_prep', label: 'Exam Readiness' },
  { id: 'achievements', label: 'Achievements' },
];

export default function RinneganScreen() {
  const [tab, setTab] = useState<RinneganTab>('overview');
  const [range, setRange] = useState<DateRangeOption>('30d');
  const [workspace, setWorkspace] = useState<RinneganWorkspace | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<SubjectMasteryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  // AI Analyst & Goal inputs
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [goalTitle, setGoalTitle] = useState('');
  const [goalSubject, setGoalSubject] = useState('Mathematics');
  const [selectedXpPoint, setSelectedXpPoint] = useState<{ date: string; xp: number } | null>(null);
  const [selectedTimePoint, setSelectedTimePoint] = useState<{ date: string; minutes: number } | null>(null);
  const [selectedExamPoint, setSelectedExamPoint] = useState<{ label: string; accuracyPercent: number } | null>(null);

  const loadWorkspace = useCallback((r = range, force = true) => {
    setErrorText(null);
    return rinneganService
      .getWorkspace(r, force)
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Rinnegan Analytics.');
        setLoading(false);
      });
  }, [range]);

  useEffect(() => {
    let active = true;
    rinneganService
      .getWorkspace(range)
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Rinnegan Analytics.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const handleRunAi = async () => {
    setAiLoading(true);
    setErrorText(null);
    try {
      const res = await rinneganService.runAiAnalysis(aiQuestion.trim() || undefined);
      setAiAnalysis(res.analysis);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'AI Analyst failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateGoal = async () => {
    if (!goalTitle.trim()) {
      setErrorText('Enter a personal learning goal.');
      return;
    }
    setErrorText(null);
    try {
      await rinneganService.createGoal({
        title: goalTitle.trim(),
        subject: goalSubject.trim() || 'General',
        targetCount: 1,
      });
      setGoalTitle('');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to create goal.');
    }
  };

  const handleGenerateReport = async (type: ReportType) => {
    setErrorText(null);
    try {
      await rinneganService.generateReport(type, selectedSubject?.subject);
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to generate report.');
    }
  };

  const summary = workspace?.summary;
  const xpPoints = workspace?.trends.xpTrend ?? [];
  const timePoints = workspace?.trends.learningTimeTrend ?? [];
  const examPoints = workspace?.trends.quizAccuracyTrend ?? [];
  const maxTrendXp = Math.max(10, ...xpPoints.map((p) => p.xp));
  const maxTrendMin = Math.max(15, ...timePoints.map((p) => p.minutes));

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="analytics" />
      <CustomHeader
        title="RINNEGAN ANALYTICS"
        subtitle="Intelligent Learning Intelligence Centre"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
          {(
            [
              { id: 'overview', label: 'Dashboard', icon: 'pie-chart-outline' },
              { id: 'subjects', label: 'Subject Mastery', icon: 'layers-outline' },
              { id: 'exams', label: 'Exam Readiness', icon: 'ribbon-outline' },
              { id: 'ai', label: 'AI Analyst', icon: 'sparkles-outline' },
              { id: 'reports', label: 'Reports & Goals', icon: 'document-text-outline' },
            ] as const
          ).map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[styles.tabChip, tab === t.id && styles.tabChipActive]}
            >
              <Ionicons name={t.icon} size={14} color={THEME.colors.textPrimary} />
              <Text style={styles.tabChipText}>{t.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {errorText ? <ErrorMessage message={errorText} onRetry={() => void loadWorkspace()} /> : null}
        {loading && !workspace ? <LoadingAnimation label="Synchronizing Rinnegan Intelligence..." /> : null}

        {/* OVERVIEW TAB */}
        {tab === 'overview' && workspace && summary ? (
          <View style={{ gap: 12 }}>
            <GlowingCard style={styles.heroCard}>
              <Text style={styles.eyebrow}>
                {summary.shinobiRank.toUpperCase()} • LV.{summary.level} • PRIVATE BY DEFAULT
              </Text>
              <Text style={styles.heroBig}>
                {summary.overallProgressPercent}% Mastery • {summary.totalXp} XP
              </Text>
              <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{summary.quizAverageAccuracy}%</Text>
                  <Text style={styles.kpiLbl}>Quiz Avg</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{summary.totalLearningMinutes ?? 0}m</Text>
                  <Text style={styles.kpiLbl}>Study Time</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{summary.lessonsCompleted ?? summary.questLessonsCompleted}</Text>
                  <Text style={styles.kpiLbl}>Lessons</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{summary.chaptersCompleted ?? 0}</Text>
                  <Text style={styles.kpiLbl}>Chapters</Text>
                </View>
              </View>
              <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{summary.dailyProgressCount ?? 0}</Text>
                  <Text style={styles.kpiLbl}>Today</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{summary.weeklyProgressCount ?? 0}</Text>
                  <Text style={styles.kpiLbl}>This Week</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{summary.missionsCompleted}</Text>
                  <Text style={styles.kpiLbl}>Missions</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{summary.currentStreak}d</Text>
                  <Text style={styles.kpiLbl}>Streak</Text>
                </View>
              </View>
              <Text style={styles.metaText}>
                Quest Stages: {summary.questLessonsCompleted} • Coding Runs: {summary.codingRuns} • Robotics: {summary.roboticsRuns} • Revision: {summary.revisionMasteryPercent}% • Achievements: {summary.achievementsUnlocked}/{summary.totalAchievements}
              </Text>
            </GlowingCard>

            {/* Date Range & Interactive Weekly / Activity XP Chart */}
            <GlassCard style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.eyebrow}>ACTIVITY & XP TRENDS</Text>
                <View style={styles.row}>
                  {(['7d', '30d', '90d'] as const).map((r) => (
                    <Pressable
                      key={r}
                      onPress={() => setRange(r)}
                      style={[styles.rangeChip, range === r && styles.rangeActive]}
                      accessibilityLabel={`Select ${r} date range`}
                    >
                      <Text style={styles.rangeText}>{r.toUpperCase()}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {selectedXpPoint ? (
                <View style={styles.tooltipPill}>
                  <Text style={styles.tooltipText}>
                    {selectedXpPoint.date} • {selectedXpPoint.xp} XP earned
                  </Text>
                </View>
              ) : null}

              {xpPoints.length === 0 ? (
                <EmptyState
                  title="No Trend Data in Selected Window"
                  description="Complete a quiz, quest, lab, or mission to plot real XP & accuracy trends."
                />
              ) : (
                <View
                  style={styles.chartBox}
                  accessibilityLabel={`Weekly activity XP bar chart with ${xpPoints.slice(-7).length} data points`}
                >
                  <View style={styles.barChartRow}>
                    {xpPoints.slice(-7).map((pt) => {
                      const pct = Math.max(12, Math.round((pt.xp / maxTrendXp) * 100));
                      const active = selectedXpPoint?.date === pt.date;
                      return (
                        <Pressable
                          key={pt.date}
                          onPress={() => setSelectedXpPoint(pt)}
                          style={styles.barCol}
                          accessibilityLabel={`${pt.date}: ${pt.xp} XP`}
                        >
                          <View
                            style={[
                              styles.barFill,
                              { height: `${pct}%` },
                              active && styles.barFillActive,
                            ]}
                          />
                          <Text style={styles.barLbl}>{pt.date.slice(5)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
              <Text style={styles.metaText}>{workspace.trends.metricFormulaNote}</Text>
            </GlassCard>

            {/* Learning Time Trends & Exam Performance Trends */}
            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>LEARNING TIME TRENDS (MINUTES)</Text>
              {selectedTimePoint ? (
                <View style={styles.tooltipPill}>
                  <Text style={styles.tooltipText}>
                    {selectedTimePoint.date} • {selectedTimePoint.minutes} min studied
                  </Text>
                </View>
              ) : null}
              {timePoints.length === 0 ? (
                <Text style={styles.metaText}>No timed learning activity recorded in this window yet.</Text>
              ) : (
                <View
                  style={styles.chartBox}
                  accessibilityLabel={`Learning time chart with ${timePoints.slice(-7).length} days`}
                >
                  <View style={styles.barChartRow}>
                    {timePoints.slice(-7).map((pt) => {
                      const pct = Math.max(12, Math.round((pt.minutes / maxTrendMin) * 100));
                      const active = selectedTimePoint?.date === pt.date;
                      return (
                        <Pressable
                          key={pt.date}
                          onPress={() => setSelectedTimePoint(pt)}
                          style={styles.barCol}
                          accessibilityLabel={`${pt.date}: ${pt.minutes} minutes`}
                        >
                          <View
                            style={[
                              styles.barFillCrimson,
                              { height: `${pct}%` },
                              active && styles.barFillActive,
                            ]}
                          />
                          <Text style={styles.barLbl}>{pt.date.slice(5)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </GlassCard>

            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>EXAM PERFORMANCE & GOAL COMPLETION</Text>
              {selectedExamPoint ? (
                <View style={styles.tooltipPill}>
                  <Text style={styles.tooltipText}>
                    {selectedExamPoint.label}: {selectedExamPoint.accuracyPercent}% Accuracy
                  </Text>
                </View>
              ) : null}
              {examPoints.length > 0 ? (
                <View
                  style={styles.chartBox}
                  accessibilityLabel={`Exam performance chart across ${examPoints.length} quizzes`}
                >
                  <View style={styles.barChartRow}>
                    {examPoints.slice(0, 7).map((pt, idx) => (
                      <Pressable
                        key={`${pt.label}-${idx}`}
                        onPress={() => setSelectedExamPoint(pt)}
                        style={styles.barCol}
                        accessibilityLabel={`${pt.label}: ${pt.accuracyPercent} percent accuracy`}
                      >
                        <View
                          style={[
                            styles.barFillGold,
                            { height: `${Math.max(12, pt.accuracyPercent)}%` },
                            selectedExamPoint?.label === pt.label && styles.barFillActive,
                          ]}
                        />
                        <Text style={styles.barLbl} numberOfLines={1}>
                          #{idx + 1}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : (
                <Text style={styles.metaText}>Complete an Infinite Tsukuyomi quiz to plot exam performance.</Text>
              )}
              <ProgressBar
                progress={(summary.goalCompletion?.percent ?? 0) / 100}
                label={`Personal Goals Completed: ${summary.goalCompletion?.completed ?? 0}/${summary.goalCompletion?.total ?? 0} (${summary.goalCompletion?.percent ?? 0}%)`}
              />
            </GlassCard>

            <SectionTitle title="9-Module Performance Breakdown" />
            {workspace.modulePerformance.map((mp) => (
              <GlassCard key={mp.module} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{mp.module}</Text>
                  <Text style={styles.badgeNum}>{mp.activeCount} events</Text>
                </View>
                <Text style={styles.descText}>{mp.metric}</Text>
              </GlassCard>
            ))}
          </View>
        ) : null}

        {/* SUBJECT MASTERY TAB */}
        {tab === 'subjects' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle
              title="Subject Mastery Analysis"
              subtitle="Calculated from assessment accuracy, quests & flashcard mastery"
            />
            {workspace.subjectMastery.map((sub) => (
              <Pressable key={sub.subject} onPress={() => setSelectedSubject(sub)}>
                <GlassCard style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{sub.subject}</Text>
                    <Text style={styles.badgeNum}>{sub.masteryPercent}%</Text>
                  </View>
                  <ProgressBar progress={sub.masteryPercent / 100} />
                  <Text style={styles.metaText}>
                    Strong: {sub.strongTopics.join(', ') || 'None yet'} • Needs Revision:{' '}
                    {sub.topicsNeedingRevision.join(', ') || 'None flagged'}
                  </Text>
                </GlassCard>
              </Pressable>
            ))}

            {selectedSubject ? (
              <GlowingCard style={styles.heroCard}>
                <Text style={styles.eyebrow}>{selectedSubject.subject.toUpperCase()} DRILL-DOWN</Text>
                <Text style={styles.descText}>
                  Recent Quiz Accuracy: {selectedSubject.recentAccuracyPercent ?? 'No subject quizzes yet'}%
                </Text>
                <Text style={styles.descText}>
                  Active Topics: {selectedSubject.topicsInProgress.join(', ') || 'None'}
                </Text>
                <Text style={styles.metaText}>{selectedSubject.calculationBasis}</Text>
              </GlowingCard>
            ) : null}
          </View>
        ) : null}

        {/* EXAM READINESS TAB */}
        {tab === 'exams' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle title="Entrance Exam Readiness" subtitle="Connected to Hokage Exam Hall & Infinite Tsukuyomi" />
            {workspace.examReadiness.length === 0 ? (
              <EmptyState
                title="No Target Exams Selected"
                description="Select target entrance exams inside Hokage Exam Hall to track readiness here."
              />
            ) : (
              workspace.examReadiness.map((er) => (
                <GlassCard key={er.examId} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{er.examName}</Text>
                    <Text style={styles.badgeNum}>
                      {er.daysRemaining !== null ? `${er.daysRemaining}d left` : 'No date set'}
                    </Text>
                  </View>
                  <ProgressBar
                    progress={er.syllabusCompletionPercent / 100}
                    label={`Syllabus: ${er.syllabusCompletionPercent}% • Mock Avg: ${er.averageMockAccuracy}% (${er.mockCount} mocks)`}
                  />
                  <Text style={styles.metaText}>
                    Weak Areas: {er.weakAreas.join(', ') || 'None flagged yet'}
                  </Text>
                  <Text style={styles.metaText}>{er.note}</Text>
                </GlassCard>
              ))
            )}
          </View>
        ) : null}

        {/* AI LEARNING ANALYST & RECOMMENDATIONS TAB */}
        {tab === 'ai' && workspace ? (
          <View style={{ gap: 12 }}>
            <SectionTitle title="Personalized Recommendations" subtitle="Turn insights into Shinobi Missions" />
            {workspace.recommendations.length === 0 ? (
              <EmptyState
                title="All Caught Up!"
                description="No urgent weak areas detected. Explore any module or create a custom goal."
              />
            ) : (
              workspace.recommendations.map((rec) => (
                <GlassCard key={rec.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{rec.title}</Text>
                  <Text style={styles.descText}>{rec.reason}</Text>
                  <SecondaryButton
                    title="Turn into Shinobi Mission"
                    onPress={() =>
                      router.push({
                        pathname: '/modules/shinobi-missions',
                        params: {
                          title: rec.title,
                          subject: rec.subject,
                          sourceModule: 'rinnegan',
                        },
                      })
                    }
                  />
                </GlassCard>
              ))
            )}

            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>RINNEGAN AI LEARNING ANALYST</Text>
              <TextInput
                value={aiQuestion}
                onChangeText={setAiQuestion}
                placeholder="Ask about your real progress, weak topics, or weekly focus..."
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              {aiLoading ? (
                <LoadingAnimation label="Analyzing Recorded Learning Data..." />
              ) : (
                <PrimaryButton title="Generate Grounded AI Analysis" onPress={() => void handleRunAi()} />
              )}
              {aiAnalysis ? (
                <View style={styles.aiBox}>
                  <RichAiMessageText content={aiAnalysis} />
                </View>
              ) : null}
            </GlassCard>
          </View>
        ) : null}

        {/* REPORTS, GOALS & PRIVACY TAB */}
        {tab === 'reports' && workspace ? (
          <View style={{ gap: 12 }}>
            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>LEARNING REPORT GENERATOR</Text>
              <View style={styles.wrapRow}>
                {REPORT_TYPES.map((rt) => (
                  <Pressable
                    key={rt.id}
                    onPress={() => void handleGenerateReport(rt.id)}
                    style={styles.reportBtn}
                  >
                    <Text style={styles.rangeText}>{rt.label}</Text>
                  </Pressable>
                ))}
              </View>
              {workspace.reports.map((rep) => (
                <View key={rep.id} style={styles.reportBox}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{rep.title}</Text>
                    <Pressable onPress={() => void Share.share({ message: rep.contentText })}>
                      <Ionicons name="share-outline" size={18} color={THEME.colors.crimsonGlow} />
                    </Pressable>
                  </View>
                  <Text style={styles.descText}>{rep.contentText}</Text>
                </View>
              ))}
            </GlassCard>

            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>PERSONAL LEARNING GOALS</Text>
              <View style={styles.row}>
                <TextInput
                  value={goalTitle}
                  onChangeText={setGoalTitle}
                  placeholder="e.g., Master Quadratic Equations"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={[styles.input, { flex: 1.4 }]}
                />
                <TextInput
                  value={goalSubject}
                  onChangeText={setGoalSubject}
                  placeholder="Subject"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={[styles.input, { flex: 0.9 }]}
                />
              </View>
              <PrimaryButton title="Add Personal Goal" onPress={() => void handleCreateGoal()} />
              {workspace.goals.map((g) => (
                <View key={g.id} style={styles.goalRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{g.title}</Text>
                    <Text style={styles.metaText}>
                      {g.subject} • {g.currentProgress}/{g.targetCount} {g.completed ? '✓' : ''}
                    </Text>
                  </View>
                  {!g.completed ? (
                    <SecondaryButton
                      title="+1"
                      onPress={() =>
                        void rinneganService.incrementGoal(g.id).then(() => loadWorkspace())
                      }
                    />
                  ) : null}
                </View>
              ))}
            </GlassCard>

            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>ANALYTICS PRIVACY CONTROLS</Text>
              <SecondaryButton
                title={`Private Mode: ${workspace.privacy.analyticsPrivate ? 'ON' : 'OFF'}`}
                onPress={() =>
                  void rinneganService
                    .updatePrivacy({ analyticsPrivate: !workspace.privacy.analyticsPrivate })
                    .then(() => loadWorkspace())
                }
              />
              <SecondaryButton
                title={`AI Analysis: ${workspace.privacy.aiAnalysisEnabled ? 'ENABLED' : 'DISABLED'}`}
                onPress={() =>
                  void rinneganService
                    .updatePrivacy({ aiAnalysisEnabled: !workspace.privacy.aiAnalysisEnabled })
                    .then(() => loadWorkspace())
                }
              />
            </GlassCard>
          </View>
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
  tabChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  tabChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  heroCard: { padding: 16, gap: 10 },
  eyebrow: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  heroBig: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.xl },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: { flex: 1, padding: 10, borderRadius: 10, backgroundColor: THEME.colors.charcoal, alignItems: 'center' },
  kpiVal: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  kpiLbl: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  metaText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11, lineHeight: 16 },
  card: { padding: 14, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', gap: 6 },
  rangeChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  rangeActive: { borderColor: THEME.colors.crimsonGlow, backgroundColor: THEME.colors.crimsonMuted },
  rangeText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  chartBox: {
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 10,
  },
  barChartRow: {
    height: 110,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    gap: 6,
  },
  barCol: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 4,
  },
  barFill: {
    width: '68%',
    minHeight: 8,
    borderRadius: 6,
    backgroundColor: THEME.colors.purpleGlow,
  },
  barFillCrimson: {
    width: '68%',
    minHeight: 8,
    borderRadius: 6,
    backgroundColor: THEME.colors.crimsonGlow,
  },
  barFillGold: {
    width: '68%',
    minHeight: 8,
    borderRadius: 6,
    backgroundColor: THEME.colors.gold,
  },
  barFillActive: {
    borderWidth: 2,
    borderColor: THEME.colors.textPrimary,
  },
  barLbl: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 10,
  },
  tooltipPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.crimsonMuted,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
  },
  tooltipText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  cardTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  badgeNum: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  descText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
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
  aiBox: { padding: 10, borderRadius: 10, backgroundColor: THEME.colors.charcoal },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  reportBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  reportBox: { padding: 10, borderRadius: 10, backgroundColor: THEME.colors.charcoal, gap: 6 },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
  },
});
