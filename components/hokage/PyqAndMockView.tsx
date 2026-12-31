import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { EmptyState, ErrorMessage, PrimaryButton, SecondaryButton, SectionTitle } from '@/components/common';
import { ExamRunnerView } from '@/components/tsukuyomi/ExamRunnerView';
import { ResultAnalyticsView } from '@/components/tsukuyomi/ResultAnalyticsView';
import { THEME } from '@/constants/theme';
import {
  EntranceExamInfo,
  hokageExamService,
  PreviousYearQuestion,
} from '@/services/api/hokageExamService';
import {
  ExamQuestion,
  TestAnalyticsReport,
  TsukuyomiTestSession,
} from '@/services/api/tsukuyomiService';

export interface PyqAndMockViewProps {
  exam: EntranceExamInfo;
  pyqBank: PreviousYearQuestion[];
  onRefreshWorkspace: () => void;
}

export function PyqAndMockView({
  exam,
  pyqBank,
  onRefreshWorkspace,
}: PyqAndMockViewProps) {
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [launching, setLaunching] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Embedded Infinite Tsukuyomi runner state
  const [activeSession, setActiveSession] = useState<TsukuyomiTestSession | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<ExamQuestion[]>([]);
  const [activeReport, setActiveReport] = useState<TestAnalyticsReport | null>(null);
  const [achievements, setAchievements] = useState<string[]>([]);

  const handleLaunchMock = async (
    testType: 'subject' | 'chapter' | 'full_mock' | 'pyq'
  ) => {
    setLaunching(true);
    setErrorText(null);
    try {
      const res = await hokageExamService.launchMockTest({
        examId: exam.id,
        testType,
        subject: selectedSubject === 'All' ? undefined : selectedSubject,
      });
      setActiveSession(res.test);
      setActiveQuestions(res.questions);
      setActiveReport(null);
      setAchievements([]);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to launch mock test.');
    } finally {
      setLaunching(false);
    }
  };

  if (activeSession && activeQuestions.length > 0 && !activeReport) {
    return (
      <ExamRunnerView
        session={activeSession}
        questions={activeQuestions}
        onSubmitted={(test, report, newAch) => {
          setActiveSession(test);
          setActiveReport(report);
          setAchievements(newAch);
          onRefreshWorkspace();
        }}
        onExit={() => {
          setActiveSession(null);
          setActiveQuestions([]);
        }}
      />
    );
  }

  if (activeReport) {
    return (
      <ResultAnalyticsView
        report={activeReport}
        newAchievements={achievements}
        onBackToCommand={() => {
          setActiveReport(null);
          setActiveSession(null);
          setActiveQuestions([]);
        }}
      />
    );
  }

  const filteredPyqs = pyqBank.filter((p) => {
    if (p.examId !== exam.id && selectedSubject === 'All') return true;
    if (selectedSubject !== 'All' && p.subject !== selectedSubject) return false;
    return p.examId === exam.id || exam.subjects.includes(p.subject);
  });

  return (
    <View style={styles.container}>
      <GlassCard style={styles.mockCard}>
        <Text style={styles.eyebrow}>MOCK TEST CENTRE (POWERED BY INFINITE TSUKUYOMI)</Text>
        <Text style={styles.helper}>
          Launch timed mock examinations aligned to {exam.shortName} subjects and difficulty.
        </Text>

        <View style={styles.wrapRow}>
          {['All', ...exam.subjects].map((sub) => (
            <Pressable
              key={sub}
              onPress={() => setSelectedSubject(sub)}
              style={[styles.chip, selectedSubject === sub && styles.chipActive]}
            >
              <Text style={styles.chipText}>{sub}</Text>
            </Pressable>
          ))}
        </View>

        {errorText ? <ErrorMessage message={errorText} /> : null}

        {launching ? (
          <LoadingAnimation label="Summoning Tsukuyomi Mock Exam..." />
        ) : (
          <View style={styles.btnGrid}>
            <PrimaryButton
              title="Full-Length Mock"
              onPress={() => void handleLaunchMock('full_mock')}
              style={{ flex: 1 }}
            />
            <SecondaryButton
              title="Subject Mock"
              onPress={() => void handleLaunchMock('subject')}
              style={{ flex: 1 }}
            />
            <SecondaryButton
              title="PYQ Practice"
              onPress={() => void handleLaunchMock('pyq')}
              style={{ flex: 1 }}
            />
          </View>
        )}
      </GlassCard>

      <SectionTitle
        title="Previous-Year Question Bank"
        subtitle="Open & legally attributed academic practice questions"
      />

      {filteredPyqs.length === 0 ? (
        <EmptyState
          title="No PYQ Samples for This Filter"
          description="Select 'All' subjects or launch an Infinite Tsukuyomi mock test above."
        />
      ) : (
        filteredPyqs.map((pyq) => {
          const open = Boolean(revealedIds[pyq.id]);
          return (
            <GlassCard key={pyq.id} style={styles.pyqCard}>
              <View style={styles.pyqHeader}>
                <Text style={styles.pyqMeta}>
                  {pyq.examName} • {pyq.year} • {pyq.subject}
                </Text>
                <Pressable
                  onPress={() =>
                    setRevealedIds((prev) => ({ ...prev, [pyq.id]: !prev[pyq.id] }))
                  }
                >
                  <Text style={styles.revealText}>{open ? 'Hide Answer' : 'Show Solution'}</Text>
                </Pressable>
              </View>
              <Text style={styles.pyqQuestion}>{pyq.question}</Text>
              <View style={styles.optionsList}>
                {pyq.options.map((opt) => (
                  <Text key={opt} style={styles.optionLine}>
                    • {opt}
                  </Text>
                ))}
              </View>
              {open ? (
                <View style={styles.solutionBox}>
                  <Text style={styles.solAnswer}>Answer: {pyq.answer}</Text>
                  <Text style={styles.solExp}>{pyq.explanation}</Text>
                </View>
              ) : null}
              <Text style={styles.licenceText}>
                {pyq.source} • {pyq.licence}
              </Text>
            </GlassCard>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  mockCard: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  helper: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  chipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  btnGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pyqCard: { padding: 14, gap: 8 },
  pyqHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pyqMeta: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 11 },
  revealText: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  pyqQuestion: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.sm, lineHeight: 20 },
  optionsList: { gap: 3 },
  optionLine: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  solutionBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.success,
    gap: 4,
  },
  solAnswer: { color: THEME.colors.success, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.xs },
  solExp: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  licenceText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
});
