import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import { PrimaryButton, ProgressBar, SecondaryButton } from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

import type {
  ChuninDifficultyTier,
  FocusCheckpointQuestion,
  FocusCheckpointResult,
} from '../types';
import { obitoVoiceOver } from '../services/voiceOverService';

interface ChuninExamViewProps {
  subjectName: string;
  lessonTitle: string;
  questions: FocusCheckpointQuestion[];
  source: 'sharingan_ai' | 'structured_fallback';
  loading: boolean;
  result: FocusCheckpointResult | null;
  strictMode: boolean;
  unlockError: string | null;
  onStartExam: () => void;
  onSubmitExam: (
    answers: Record<string, string>,
    accessibilityAccommodationUsed: boolean
  ) => void;
  onBackToDashboard: () => void;
}

const DIFFICULTY_LABELS: Record<ChuninDifficultyTier, { label: string; color: string }> = {
  conceptual: { label: 'CONCEPTUAL (20%)', color: THEME.colors.cyan },
  multi_step: { label: 'MULTI-STEP (30%)', color: THEME.colors.purpleGlow },
  application: { label: 'APPLICATION (30%)', color: THEME.colors.orange },
  tricky_distractor: { label: 'TRICKY TRAP (20%)', color: THEME.colors.crimsonGlow },
};

export function ChuninExamView({
  subjectName,
  lessonTitle,
  questions,
  source,
  loading,
  result,
  strictMode,
  unlockError,
  onStartExam,
  onSubmitExam,
  onBackToDashboard,
}: ChuninExamViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [accessibilityAccommodation, setAccessibilityAccommodation] = useState(false);

  if (loading) {
    return (
      <GlassCard style={styles.card}>
        <LoadingAnimation />
        <Text style={styles.loadingText}>
          Summoning 10 Chunin Exam questions for “{lessonTitle}”...
        </Text>
      </GlassCard>
    );
  }

  if (result) {
    return (
      <GlowingCard style={styles.card}>
        <Text style={styles.examHeader}>CHUNIN EXAM PERFORMANCE REPORT</Text>
        <Text style={styles.scoreHero}>
          {result.earnedPoints} / {result.maxPoints} ({result.accuracyPercent}%)
        </Text>
        <Text style={styles.passBadge}>
          {result.breakUnlocked
            ? 'BACKEND VERIFIED — PLANNED BREAK UNLOCKED'
            : 'BREAK REMAINS LOCKED — REVIEW EXPLANATIONS BELOW'}
        </Text>
        {unlockError ? <Text style={styles.recLine}>{unlockError}</Text> : null}

        {result.strongTopics.length > 0 ? (
          <View style={styles.sectionBox}>
            <Text style={styles.sectionTitle}>Topic Strengths</Text>
            {result.strongTopics.map((t) => (
              <Text key={t} style={styles.goodLine}>
                • {t}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.sectionBox}>
          <Text style={styles.sectionTitle}>Revision Recommendations</Text>
          {result.revisionRecommendations.map((rec) => (
            <Text key={rec} style={styles.recLine}>
              • {rec}
            </Text>
          ))}
        </View>

        <View style={styles.sectionBox}>
          <Text style={styles.sectionTitle}>Question-by-Question Reasoning</Text>
          {result.breakdown.map((item, idx) => (
            <View key={item.questionId} style={styles.breakdownRow}>
              <Text style={styles.breakdownTitle}>
                Q{String(idx + 1).padStart(2, '0')} • {item.topicTag} —{' '}
                {item.isCorrect
                  ? 'Correct (1.0)'
                  : item.isPartialCredit
                    ? 'Partial Credit (0.5)'
                    : 'Incorrect (0.0)'}
              </Text>
              <Text style={styles.breakdownExp}>{item.explanation}</Text>
            </View>
          ))}
        </View>

        <PrimaryButton
          title="Return to Focus Dashboard"
          onPress={onBackToDashboard}
          style={{ marginTop: 10 }}
        />
      </GlowingCard>
    );
  }

  if (questions.length === 0) {
    return (
      <GlassCard style={styles.card}>
        <Text style={styles.examHeader}>SHINOBI CHUNIN EXAM MODE</Text>
        <Text style={styles.subtitle}>
          Lesson: {subjectName} — {lessonTitle}
          {'\n'}10 reasoning questions (20% Conceptual • 30% Multi-Step • 30% Application • 20%
          Tricky Traps). Answers stay hidden until submission.
        </Text>
        <PrimaryButton title="Begin Chunin Exam (10 Questions)" onPress={onStartExam} />
        <SecondaryButton
          title="Back to Focus Dashboard"
          onPress={onBackToDashboard}
          style={{ marginTop: 10 }}
        />
      </GlassCard>
    );
  }

  const current = questions[currentIndex];
  const diffMeta = DIFFICULTY_LABELS[current.difficultyTier];
  const answeredTotal = Object.values(answers).filter((v) => v.trim().length > 0).length;
  const counterLabel = `${String(currentIndex + 1).padStart(2, '0')}/${String(
    questions.length
  ).padStart(2, '0')}`;

  return (
    <GlowingCard style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.examHeader}>CHUNIN EXAM</Text>
        <Text style={styles.counter}>{counterLabel}</Text>
      </View>

      <View style={styles.metaRow}>
        <View style={[styles.diffBadge, { borderColor: diffMeta.color }]}>
          <Text style={[styles.diffText, { color: diffMeta.color }]}>{diffMeta.label}</Text>
        </View>
        <Text style={styles.sourceTag}>
          {source === 'sharingan_ai' ? 'Sharingan AI' : 'Structured Reasoning'}
        </Text>
      </View>

      <ProgressBar progress={(currentIndex + 1) / questions.length} style={styles.progress} />

      <Text style={styles.prompt}>{current.prompt}</Text>

      {current.type === 'short_answer' ? (
        <TextInput
          value={answers[current.id] ?? ''}
          onChangeText={(text) => setAnswers((prev) => ({ ...prev, [current.id]: text }))}
          placeholder="Write your reasoning clearly (partial credit supported)..."
          placeholderTextColor={THEME.colors.textMuted}
          multiline
          style={styles.textInput}
        />
      ) : (
        <View style={styles.optionsList}>
          {(current.options ?? []).map((opt) => {
            const selected = answers[current.id] === opt;
            return (
              <Pressable
                key={opt}
                onPress={() => setAnswers((prev) => ({ ...prev, [current.id]: opt }))}
                style={[styles.optionBtn, selected && styles.optionBtnSelected]}
              >
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color={selected ? THEME.colors.crimsonGlow : THEME.colors.textMuted}
                />
                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={styles.navRow}>
        <SecondaryButton
          title="Previous"
          onPress={() => {
            setConfirmingSubmit(false);
            setCurrentIndex((i) => Math.max(0, i - 1));
            obitoVoiceOver.speak('question_begins');
          }}
          disabled={currentIndex === 0}
          style={styles.halfBtn}
        />
        {currentIndex < questions.length - 1 ? (
          <PrimaryButton
            title="Next Question"
            onPress={() => {
              obitoVoiceOver.speak('answer_submitted');
              setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
              obitoVoiceOver.speak('question_begins');
            }}
            disabled={strictMode && !accessibilityAccommodation && !(answers[current.id] ?? '').trim()}
            style={styles.halfBtn}
          />
        ) : !confirmingSubmit ? (
          <PrimaryButton
            title={`Review & Submit (${answeredTotal}/${questions.length})`}
            onPress={() => {
              obitoVoiceOver.speak('final_question_completed');
              setConfirmingSubmit(true);
            }}
            disabled={strictMode && !accessibilityAccommodation && answeredTotal < questions.length}
            style={styles.halfBtn}
          />
        ) : (
          <PrimaryButton
            title="Confirm Final Submission"
            onPress={() => onSubmitExam(answers, accessibilityAccommodation)}
            style={styles.halfBtn}
          />
        )}
      </View>

      <Pressable
        onPress={() => setAccessibilityAccommodation((v) => !v)}
        style={{ marginTop: 12 }}
      >
        <Text style={styles.sourceTag}>
          {accessibilityAccommodation ? '[✓] ' : '[ ] '}
          Accessibility Accommodation Active (No Misconduct Penalty)
        </Text>
      </Pressable>
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 20 },
  examHeader: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 16,
    color: THEME.colors.textPrimary,
    letterSpacing: 1,
  },
  loadingText: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    marginTop: 10,
  },
  subtitle: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    color: THEME.colors.textSecondary,
    lineHeight: 20,
    marginVertical: 12,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  counter: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 16, color: THEME.colors.crimsonGlow },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  diffBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  diffText: { fontFamily: FONT_FAMILIES.nav, fontSize: 10, letterSpacing: 0.6 },
  sourceTag: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: THEME.colors.textMuted },
  progress: { marginBottom: 14 },
  prompt: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 15,
    color: THEME.colors.textPrimary,
    lineHeight: 22,
    marginBottom: 14,
  },
  optionsList: { gap: 8, marginBottom: 16 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 15, 27, 0.72)',
  },
  optionBtnSelected: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: 'rgba(181, 9, 50, 0.22)',
  },
  optionText: { flex: 1, fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary },
  optionTextSelected: { color: THEME.colors.textPrimary },
  textInput: {
    minHeight: 90,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(8, 7, 13, 0.65)',
    color: THEME.colors.textPrimary,
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    padding: 12,
    marginBottom: 16,
    textAlignVertical: 'top',
  },
  navRow: { flexDirection: 'row', gap: 10 },
  halfBtn: { flex: 1 },
  scoreHero: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 26,
    color: THEME.colors.crimsonGlow,
    marginTop: 8,
  },
  passBadge: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    color: THEME.colors.success,
    marginBottom: 14,
  },
  sectionBox: { marginBottom: 12 },
  sectionTitle: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    color: THEME.colors.purpleGlow,
    marginBottom: 4,
    letterSpacing: 0.8,
  },
  goodLine: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.success },
  recLine: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.textSecondary },
  breakdownRow: {
    padding: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 15, 27, 0.6)',
    marginBottom: 6,
  },
  breakdownTitle: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 12, color: THEME.colors.textPrimary },
  breakdownExp: { fontFamily: FONT_FAMILIES.body, fontSize: 11, color: THEME.colors.textSecondary, marginTop: 2 },
});
