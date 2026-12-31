import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard, GlowingCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  AnswerValue,
  ExamQuestion,
  InstantFeedback,
  TestAnalyticsReport,
  tsukuyomiService,
  TsukuyomiTestSession,
} from '@/services/api/tsukuyomiService';

import { QuestionRenderer } from './QuestionRenderer';

export interface ExamRunnerViewProps {
  session: TsukuyomiTestSession;
  questions: ExamQuestion[];
  onSubmitted: (
    test: TsukuyomiTestSession,
    report: TestAnalyticsReport,
    newAchievements: string[]
  ) => void;
  onExit: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function hasAnswer(v: AnswerValue | undefined): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0;
  return Object.keys(v).length > 0;
}

export function ExamRunnerView({
  session,
  questions,
  onSubmitted,
  onExit,
}: ExamRunnerViewProps) {
  const totalLimitSec = session.timeLimitMinutes * 60;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(session.answers || {});
  const [marked, setMarked] = useState<string[]>(session.markedForReview || []);
  const [elapsedSec, setElapsedSec] = useState(session.elapsedSeconds || 0);
  const [showNavGrid, setShowNavGrid] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [instantFeedback, setInstantFeedback] = useState<InstantFeedback | null>(null);
  const [adaptiveHint, setAdaptiveHint] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentQuestion = questions[currentIdx];
  const remainingSec = Math.max(0, totalLimitSec - elapsedSec);

  const persistProgress = async (checkCurrent = false, nextAnswers = answers, nextMarked = marked) => {
    try {
      const res = await tsukuyomiService.saveProgress(session.id, {
        answers: nextAnswers,
        markedForReview: nextMarked,
        elapsedSeconds: elapsedSec,
        checkQuestionId: checkCurrent && currentQuestion ? currentQuestion.id : undefined,
      });
      if (res.instantFeedback) setInstantFeedback(res.instantFeedback);
      if (res.adaptiveHint) setAdaptiveHint(res.adaptiveHint);
    } catch {
      // Non-blocking background save
    }
  };

  const handleToggleMark = () => {
    if (!currentQuestion) return;
    const exists = marked.includes(currentQuestion.id);
    const nextMarked = exists
      ? marked.filter((id) => id !== currentQuestion.id)
      : [...marked, currentQuestion.id];
    setMarked(nextMarked);
    void persistProgress(false, answers, nextMarked);
  };

  const handleClearAnswer = () => {
    if (!currentQuestion) return;
    const next = { ...answers };
    delete next[currentQuestion.id];
    setAnswers(next);
    setInstantFeedback(null);
    void persistProgress(false, next, marked);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setErrorText(null);
    try {
      const res = await tsukuyomiService.submitTest(session.id, {
        answers,
        markedForReview: marked,
        elapsedSeconds: elapsedSec,
      });
      onSubmitted(res.test, res.report, res.newAchievements);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to submit test.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!currentQuestion) return null;

  const answeredCount = questions.filter((q) => hasAnswer(answers[q.id])).length;
  const isMarked = marked.includes(currentQuestion.id);

  return (
    <View style={styles.container}>
      {/* Top Distraction-Free Exam Header */}
      <GlowingCard style={styles.topBar}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.modeTag}>{session.mode.toUpperCase()} MODE</Text>
            <Text style={styles.counterText}>
              Question {currentIdx + 1} of {questions.length}
            </Text>
          </View>
          <View style={styles.timerBadge}>
            <Ionicons name="timer-outline" size={16} color={THEME.colors.crimsonGlow} />
            <Text style={styles.timerText}>{formatClock(remainingSec)}</Text>
          </View>
          <Pressable onPress={() => setShowNavGrid((v) => !v)} style={styles.navToggle}>
            <Ionicons name="grid-outline" size={16} color={THEME.colors.textPrimary} />
            <Text style={styles.navToggleText}>
              {answeredCount}/{questions.length}
            </Text>
          </Pressable>
        </View>

        {adaptiveHint ? <Text style={styles.adaptiveBanner}>{adaptiveHint}</Text> : null}

        {showNavGrid ? (
          <View style={styles.navGrid}>
            {questions.map((q, idx) => {
              const qAnswered = hasAnswer(answers[q.id]);
              const qMarked = marked.includes(q.id);
              const isCurrent = idx === currentIdx;
              return (
                <Pressable
                  key={q.id}
                  onPress={() => {
                    setCurrentIdx(idx);
                    setInstantFeedback(null);
                    setShowNavGrid(false);
                  }}
                  style={[
                    styles.navCell,
                    qAnswered && styles.navCellAnswered,
                    qMarked && styles.navCellMarked,
                    isCurrent && styles.navCellCurrent,
                  ]}
                >
                  <Text style={styles.navCellText}>{idx + 1}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </GlowingCard>

      <QuestionRenderer
        question={currentQuestion}
        value={answers[currentQuestion.id]}
        onChange={(val) => {
          const next = { ...answers };
          if (val === undefined) delete next[currentQuestion.id];
          else next[currentQuestion.id] = val;
          setAnswers(next);
        }}
      />

      {/* Practice Mode Instant Explanation */}
      {instantFeedback && instantFeedback.questionId === currentQuestion.id ? (
        <GlassCard
          style={[
            styles.feedbackCard,
            {
              borderColor: instantFeedback.isCorrect ? THEME.colors.success : THEME.colors.crimsonGlow,
            },
          ]}
        >
          <Text
            style={[
              styles.feedbackTitle,
              { color: instantFeedback.isCorrect ? THEME.colors.success : THEME.colors.crimsonGlow },
            ]}
          >
            {instantFeedback.isCorrect ? 'Correct!' : 'Needs Review'}
          </Text>
          <Text style={styles.feedbackText}>{instantFeedback.explanation}</Text>
        </GlassCard>
      ) : null}

      {errorText ? <ErrorMessage message={errorText} /> : null}

      {/* Question Action Controls */}
      <View style={styles.actionRow}>
        <Pressable onPress={handleToggleMark} style={[styles.utilBtn, isMarked && styles.utilBtnMarked]}>
          <Ionicons
            name={isMarked ? 'bookmark' : 'bookmark-outline'}
            size={15}
            color={isMarked ? THEME.colors.gold : THEME.colors.textSecondary}
          />
          <Text style={styles.utilText}>{isMarked ? 'Marked' : 'Mark Review'}</Text>
        </Pressable>

        <Pressable onPress={handleClearAnswer} style={styles.utilBtn}>
          <Ionicons name="backspace-outline" size={15} color={THEME.colors.textSecondary} />
          <Text style={styles.utilText}>Clear</Text>
        </Pressable>

        <Pressable
          onPress={() => void persistProgress(session.mode === 'practice')}
          style={[styles.utilBtn, { borderColor: THEME.colors.purpleBorder }]}
        >
          <Ionicons name="save-outline" size={15} color={THEME.colors.purpleGlow} />
          <Text style={styles.utilText}>
            {session.mode === 'practice' ? 'Save & Check' : 'Save Answer'}
          </Text>
        </Pressable>
      </View>

      {/* Previous / Next / Submit */}
      <View style={styles.navButtons}>
        <SecondaryButton
          title="Previous"
          disabled={currentIdx === 0}
          onPress={() => {
            void persistProgress(false);
            setInstantFeedback(null);
            setCurrentIdx((i) => Math.max(0, i - 1));
          }}
          style={{ flex: 1 }}
        />
        {currentIdx < questions.length - 1 ? (
          <PrimaryButton
            title="Next"
            onPress={() => {
              void persistProgress(false);
              setInstantFeedback(null);
              setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
            }}
            style={{ flex: 1 }}
          />
        ) : (
          <PrimaryButton
            title="Submit Test"
            onPress={() => setConfirmSubmit(true)}
            style={{ flex: 1 }}
          />
        )}
      </View>

      {/* Submit Confirmation Panel */}
      {confirmSubmit ? (
        <GlassCard style={styles.confirmCard}>
          <Text style={styles.confirmTitle}>Confirm Test Submission?</Text>
          <Text style={styles.confirmText}>
            Answered: {answeredCount}/{questions.length} • Marked for Review: {marked.length}. You can still review answers before submitting.
          </Text>
          <View style={styles.navButtons}>
            <SecondaryButton title="Keep Reviewing" onPress={() => setConfirmSubmit(false)} style={{ flex: 1 }} />
            <PrimaryButton
              title={submitting ? 'Grading...' : 'Confirm Submit'}
              onPress={() => void handleSubmit()}
              style={{ flex: 1 }}
            />
          </View>
        </GlassCard>
      ) : (
        <Pressable
          onPress={() => {
            void persistProgress(false);
            onExit();
          }}
          style={styles.pauseExitBtn}
        >
          <Text style={styles.pauseExitText}>Save & Pause Test (Resume Later)</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  topBar: { padding: 12, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  modeTag: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  counterText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.crimsonMuted,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
  },
  timerText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.sm },
  navToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
  },
  navToggleText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  adaptiveBanner: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.bodyMedium, fontSize: THEME.fontSizes.xs },
  navGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 4 },
  navCell: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navCellAnswered: { backgroundColor: THEME.colors.successMuted, borderColor: THEME.colors.success },
  navCellMarked: { borderColor: THEME.colors.gold, borderWidth: 2 },
  navCellCurrent: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  navCellText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  feedbackCard: { padding: 12, gap: 4 },
  feedbackTitle: { fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  feedbackText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  actionRow: { flexDirection: 'row', gap: 8 },
  utilBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  utilBtnMarked: { borderColor: THEME.colors.gold, backgroundColor: THEME.colors.warningMuted },
  utilText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  navButtons: { flexDirection: 'row', gap: 8 },
  confirmCard: { padding: 14, gap: 10, borderColor: THEME.colors.crimsonGlow },
  confirmTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  confirmText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  pauseExitBtn: { alignItems: 'center', paddingVertical: 8 },
  pauseExitText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
});
