import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  ErrorMessage,
  PrimaryButton,
  ProgressBar,
  RichAiMessageText,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import { TestAnalyticsReport, tsukuyomiService } from '@/services/api/tsukuyomiService';

export interface ResultAnalyticsViewProps {
  report: TestAnalyticsReport;
  newAchievements: string[];
  onBackToCommand: () => void;
}

export function ResultAnalyticsView({
  report,
  newAchievements,
  onBackToCommand,
}: ResultAnalyticsViewProps) {
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [recommendedTopics, setRecommendedTopics] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setErrorText(null);
    try {
      const res = await tsukuyomiService.analyzeTest(report.testId);
      setAiAnalysis(res.analysis);
      setRecommendedTopics(res.recommendedTopics);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to run Sharingan AI analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <View style={styles.container}>
      <GlowingCard style={styles.scoreCard}>
        <Text style={styles.eyebrow}>INFINITE TSUKUYOMI RESULT</Text>
        <Text style={styles.testTitle}>{report.title}</Text>
        <Text style={styles.scoreBig}>
          {report.totalScore} / {report.maxScore} ({report.accuracyPercent}%)
        </Text>

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={[styles.metricVal, { color: THEME.colors.success }]}>{report.correctCount}</Text>
            <Text style={styles.metricLabel}>Correct</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={[styles.metricVal, { color: THEME.colors.crimsonGlow }]}>{report.incorrectCount}</Text>
            <Text style={styles.metricLabel}>Incorrect</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={[styles.metricVal, { color: THEME.colors.textMuted }]}>{report.unansweredCount}</Text>
            <Text style={styles.metricLabel}>Skipped</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={[styles.metricVal, { color: THEME.colors.gold }]}>+{report.xpEarned}</Text>
            <Text style={styles.metricLabel}>XP</Text>
          </View>
        </View>

        <Text style={styles.timeText}>
          Time Taken: {Math.floor(report.timeTakenSeconds / 60)}m {report.timeTakenSeconds % 60}s
        </Text>

        {newAchievements.length > 0 ? (
          <View style={styles.achBox}>
            <Ionicons name="trophy" size={16} color={THEME.colors.gold} />
            <Text style={styles.achText}>Unlocked: {newAchievements.join(', ')}</Text>
          </View>
        ) : null}
      </GlowingCard>

      {/* Breakdowns */}
      <GlassCard style={styles.card}>
        <Text style={styles.sectionLabel}>SUBJECT PERFORMANCE</Text>
        {report.subjectBreakdown.map((s) => (
          <ProgressBar
            key={`sub-${s.label}`}
            progress={s.accuracyPercent / 100}
            label={`${s.label}: ${s.correct}/${s.total} (${s.accuracyPercent}%)`}
          />
        ))}

        <Text style={[styles.sectionLabel, { marginTop: 8 }]}>TOPIC PERFORMANCE</Text>
        {report.topicBreakdown.map((t) => (
          <ProgressBar
            key={`top-${t.label}`}
            progress={t.accuracyPercent / 100}
            label={`${t.label}: ${t.correct}/${t.total} (${t.accuracyPercent}%)`}
          />
        ))}

        <Text style={[styles.sectionLabel, { marginTop: 8 }]}>DIFFICULTY BREAKDOWN</Text>
        {report.difficultyBreakdown.map((d) => (
          <ProgressBar
            key={`dif-${d.label}`}
            progress={d.accuracyPercent / 100}
            label={`${d.label}: ${d.correct}/${d.total} (${d.accuracyPercent}%)`}
          />
        ))}
      </GlassCard>

      {/* Sharingan AI Performance Analyst */}
      <GlassCard style={styles.card}>
        <Text style={styles.sectionLabel}>SHARINGAN AI PERFORMANCE ANALYST</Text>
        <Text style={styles.helperText}>
          Analyze mistakes, identify conceptual gaps, and generate a personalized revision plan.
        </Text>
        {errorText ? <ErrorMessage message={errorText} /> : null}
        {analyzing ? (
          <LoadingAnimation label="Sharingan AI Analyzing Mistakes..." />
        ) : (
          <PrimaryButton title="Analyze Performance with Sharingan AI" onPress={() => void handleAnalyze()} />
        )}

        {aiAnalysis ? (
          <View style={styles.aiBox}>
            <RichAiMessageText content={aiAnalysis} />
            <SecondaryButton
              title="Schedule Revision in Shinobi Missions"
              onPress={() =>
                router.push({
                  pathname: '/modules/shinobi-missions',
                  params: {
                    title: `Revise ${recommendedTopics[0] || report.title}`,
                    subject: report.subjectBreakdown[0]?.label || 'General',
                    chapter: recommendedTopics[0] || '',
                    sourceModule: 'tsukuyomi',
                  },
                })
              }
            />
          </View>
        ) : null}
      </GlassCard>

      {/* Detailed Explanations */}
      <SectionTitle title="Detailed Question Explanations" />
      {report.questionResults.map((q, idx) => (
        <GlassCard key={q.questionId} style={styles.card}>
          <View style={styles.qHeader}>
            <Text style={styles.qNum}>Q{idx + 1} • {q.topic}</Text>
            <Text
              style={[
                styles.qStatus,
                {
                  color: q.isCorrect
                    ? THEME.colors.success
                    : q.isUnanswered
                      ? THEME.colors.textMuted
                      : THEME.colors.crimsonGlow,
                },
              ]}
            >
              {q.isCorrect ? 'CORRECT' : q.isUnanswered ? 'UNANSWERED' : 'INCORRECT'}
            </Text>
          </View>
          <Text style={styles.qPrompt}>{q.prompt}</Text>
          <Text style={styles.qAns}>
            Your Answer: {q.userAnswer !== null ? JSON.stringify(q.userAnswer) : 'None'}
          </Text>
          <Text style={styles.qCorrect}>Correct Answer: {JSON.stringify(q.correctAnswer)}</Text>
          <Text style={styles.qExp}>{q.explanation}</Text>
        </GlassCard>
      ))}

      <SecondaryButton title="Back to Exam Command Centre" onPress={onBackToCommand} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  scoreCard: { padding: 16, gap: 10 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  testTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  scoreBig: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.display, fontSize: 28 },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    alignItems: 'center',
  },
  metricVal: { fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.lg },
  metricLabel: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
  timeText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  achBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.warningMuted,
  },
  achText: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  card: { padding: 14, gap: 8 },
  sectionLabel: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  helperText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  aiBox: { gap: 10, marginTop: 6 },
  qHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qNum: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  qStatus: { fontFamily: THEME.fonts.nav, fontSize: 11 },
  qPrompt: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.sm },
  qAns: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  qCorrect: { color: THEME.colors.success, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.xs },
  qExp: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
});
