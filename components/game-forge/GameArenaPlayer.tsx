import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { GameQuestion, GeneratedGame } from '@/services/api/gameForgeService';
import type { GameAttemptRecord } from '@/services/game-forge/gameAnalyticsEngine';
import {
  buildWeakTopics,
  calculateArenaXp,
  evaluateArenaAnswer,
  formatDurationMmSs,
  type ArenaAttempt,
} from '@/services/game-forge/arenaScoring';

export function GameArenaPlayer({
  game,
  onExit,
  onRecordAttempt,
}: {
  game: GeneratedGame;
  onExit: () => void;
  onRecordAttempt?: (record: GameAttemptRecord) => void;
}) {
  const [activeQuestions, setActiveQuestions] = useState<GameQuestion[]>(game.questions);
  const [qIdx, setQIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [textInput, setTextInput] = useState<string>('');
  const [revealedCard, setRevealedCard] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [lastCorrect, setLastCorrect] = useState<boolean>(false);
  const [attempts, setAttempts] = useState<ArenaAttempt[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [startMs, setStartMs] = useState<number>(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);

  const currentQ = activeQuestions[qIdx];
  const progressPct = activeQuestions.length > 0 ? ((qIdx + (submitted ? 1 : 0)) / activeQuestions.length) * 100 : 0;

  const isChoiceType = currentQ?.type === 'mcq' || currentQ?.type === 'true_false';
  const isRevealType =
    currentQ?.type === 'flashcards' ||
    currentQ?.type === 'match' ||
    currentQ?.type === 'memory_match';

  const submitAnswer = (rawAnswer: string) => {
    if (!currentQ || submitted) return; // Prevent duplicate score submissions
    const isCorrect = evaluateArenaAnswer(currentQ.type, rawAnswer, currentQ.answer);
    setSubmitted(true);
    setLastCorrect(isCorrect);
    setAttempts((prev) => [
      ...prev,
      {
        questionId: currentQ.id,
        sourceChapter: currentQ.sourceChapter,
        userAnswer: rawAnswer,
        correctAnswer: currentQ.answer,
        isCorrect,
      },
    ]);
    if (isCorrect) {
      setStreak((s) => {
        const next = s + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (qIdx + 1 >= activeQuestions.length) {
      const doneMs = Date.now() - startMs;
      setElapsedMs(doneMs);
      setFinished(true);
      const finalCorrect = attempts.filter((a) => a.isCorrect).length;
      const finalIncorrect = attempts.length - finalCorrect;
      const finalXp = calculateArenaXp({
        correctCount: finalCorrect,
        totalCount: activeQuestions.length,
        difficulty: game.difficulty,
        bestStreak,
      });
      onRecordAttempt?.({
        id: `att-${Date.now()}`,
        gameId: game.id,
        subject: game.subject,
        chapter: currentQ?.sourceChapter ?? game.title,
        correctCount: finalCorrect,
        incorrectCount: finalIncorrect,
        xpEarned: finalXp.totalXp,
        bestStreak,
        completed: true,
        timestampIso: new Date().toISOString(),
      });
      return;
    }
    setQIdx((i) => i + 1);
    setSelectedOption('');
    setTextInput('');
    setRevealedCard(false);
    setSubmitted(false);
  };

  const handleRestart = (questionsToRun: GameQuestion[]) => {
    setActiveQuestions(questionsToRun);
    setQIdx(0);
    setSelectedOption('');
    setTextInput('');
    setRevealedCard(false);
    setSubmitted(false);
    setAttempts([]);
    setStreak(0);
    setBestStreak(0);
    setPaused(false);
    setFinished(false);
    setStartMs(Date.now());
    setElapsedMs(0);
  };

  const correctCount = attempts.filter((a) => a.isCorrect).length;
  const incorrectCount = attempts.length - correctCount;
  const xp = useMemo(
    () =>
      calculateArenaXp({
        correctCount,
        totalCount: activeQuestions.length,
        difficulty: game.difficulty,
        bestStreak,
      }),
    [activeQuestions.length, bestStreak, correctCount, game.difficulty]
  );
  const weakTopics = useMemo(() => buildWeakTopics(attempts), [attempts]);
  const missedQuestions = useMemo(() => {
    const missedIds = new Set(attempts.filter((a) => !a.isCorrect).map((a) => a.questionId));
    return activeQuestions.filter((q) => missedIds.has(q.id));
  }, [activeQuestions, attempts]);

  if (paused) {
    return (
      <GlassCard style={styles.arenaCard}>
        <Text style={styles.eyebrow}>GAME PAUSED</Text>
        <Text style={styles.title}>{game.title}</Text>
        <Text style={styles.sub}>
          Question {qIdx + 1} of {activeQuestions.length} • Streak: {streak}
        </Text>
        <View style={styles.row}>
          <PrimaryButton title="Resume Game" onPress={() => setPaused(false)} style={{ flex: 1 }} />
          <SecondaryButton title="Exit Game" onPress={onExit} style={{ flex: 1 }} />
        </View>
      </GlassCard>
    );
  }

  if (finished) {
    return (
      <GlassCard style={styles.arenaCard}>
        <Text style={styles.eyebrow}>MISSION COMPLETE • {xp.badge.toUpperCase()}</Text>
        <Text style={styles.title}>{game.title}</Text>

        <View style={styles.statsGrid}>
          <View style={styles.statTile}>
            <Text style={styles.statVal}>{xp.accuracyPercent}%</Text>
            <Text style={styles.statLbl}>Accuracy</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, { color: THEME.colors.goldGlow }]}>+{xp.totalXp}</Text>
            <Text style={styles.statLbl}>XP Earned</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, { color: THEME.colors.success }]}>{correctCount}</Text>
            <Text style={styles.statLbl}>Correct</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, { color: THEME.colors.error }]}>{incorrectCount}</Text>
            <Text style={styles.statLbl}>Missed</Text>
          </View>
        </View>

        <Text style={styles.sub}>
          Time Taken: {formatDurationMmSs(elapsedMs)} • Best Streak: {bestStreak} • XP Breakdown: Base {xp.baseXp} + Accuracy {xp.accuracyBonusXp} + Streak {xp.streakBonusXp}
        </Text>

        {weakTopics.length > 0 ? (
          <View style={styles.weakBox}>
            <Text style={styles.weakTitle}>TOPICS NEEDING REVISION</Text>
            {weakTopics.map((wt) => (
              <Text key={wt.chapter} style={styles.sub}>
                • {wt.chapter} ({wt.missedCount} missed)
              </Text>
            ))}
          </View>
        ) : (
          <Text style={styles.perfectText}>Flawless run! Zero topics missed.</Text>
        )}

        {missedQuestions.length > 0 ? (
          <PrimaryButton
            title={`Retry ${missedQuestions.length} Missed Question(s)`}
            onPress={() => handleRestart(missedQuestions)}
          />
        ) : null}

        <View style={styles.row}>
          <SecondaryButton
            title="Replay"
            onPress={() => handleRestart(game.questions)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title="Return to Forge"
            onPress={onExit}
            style={{ flex: 1 }}
          />
        </View>
      </GlassCard>
    );
  }

  if (!currentQ) {
    return (
      <GlassCard style={styles.arenaCard}>
        <Text style={styles.sub}>No questions available.</Text>
        <PrimaryButton title="Exit Game" onPress={onExit} />
      </GlassCard>
    );
  }

  return (
    <GlassCard style={styles.arenaCard}>
      {/* Arena Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>
            {game.subject.toUpperCase()} • {game.difficulty.toUpperCase()} • STREAK {streak}
          </Text>
          <Text style={styles.title}>
            Question {qIdx + 1} / {activeQuestions.length}
          </Text>
        </View>
        <Pressable onPress={() => setPaused(true)} style={styles.iconBtn} accessibilityLabel="Pause game">
          <Ionicons name="pause" size={16} color={THEME.colors.textPrimary} />
        </Pressable>
        <Pressable onPress={onExit} style={styles.iconBtn} accessibilityLabel="Exit game">
          <Ionicons name="close" size={18} color={THEME.colors.textPrimary} />
        </Pressable>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>

      <Text style={styles.chapterTag}>{currentQ.sourceChapter}</Text>
      <Text style={styles.qPrompt}>{currentQ.prompt}</Text>

      {/* Question Input / Interaction */}
      {isChoiceType ? (
        <View style={styles.col}>
          {(currentQ.options ?? []).map((opt) => {
            const active = selectedOption === opt;
            return (
              <Pressable
                key={opt}
                disabled={submitted}
                onPress={() => setSelectedOption(opt)}
                style={[styles.optionTile, active && styles.optionActive]}
              >
                <Text style={styles.optionText}>{opt}</Text>
              </Pressable>
            );
          })}
          {!submitted ? (
            <PrimaryButton
              title="Submit Answer"
              disabled={!selectedOption}
              onPress={() => submitAnswer(selectedOption)}
            />
          ) : null}
        </View>
      ) : null}

      {isRevealType ? (
        <View style={styles.col}>
          {currentQ.pairs?.map((p, i) => (
            <View key={i} style={styles.pairBox}>
              <Text style={styles.optionText}>{p.left}</Text>
              {revealedCard || submitted ? (
                <Text style={styles.answerText}>→ {p.right}</Text>
              ) : null}
            </View>
          ))}
          {!revealedCard && !submitted ? (
            <SecondaryButton
              title="Reveal Answer"
              onPress={() => setRevealedCard(true)}
            />
          ) : null}
          {revealedCard && !submitted ? (
            <View style={styles.row}>
              <SecondaryButton
                title="Need Review"
                onPress={() => submitAnswer('review')}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Got It ✓"
                onPress={() => submitAnswer('got_it')}
                style={{ flex: 1 }}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {!isChoiceType && !isRevealType ? (
        <View style={styles.col}>
          {currentQ.steps?.map((s, i) => (
            <Text key={i} style={styles.sub}>• {s}</Text>
          ))}
          <TextInput
            value={textInput}
            onChangeText={setTextInput}
            editable={!submitted}
            placeholder="Type your answer..."
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.input}
          />
          {!submitted ? (
            <PrimaryButton
              title="Submit Answer"
              disabled={!textInput.trim()}
              onPress={() => submitAnswer(textInput)}
            />
          ) : null}
        </View>
      ) : null}

      {/* Answer Feedback (Only shown AFTER submission) */}
      {submitted ? (
        <View style={[styles.feedbackBox, lastCorrect ? styles.feedbackOk : styles.feedbackBad]}>
          <Text style={[styles.feedbackTitle, { color: lastCorrect ? THEME.colors.success : THEME.colors.crimsonGlow }]}>
            {lastCorrect ? 'Correct! Great focus, Shinobi.' : 'Not quite — review the source below.'}
          </Text>
          {!lastCorrect ? (
            <Text style={styles.answerText}>Correct Answer: {currentQ.answer}</Text>
          ) : null}
          <Text style={styles.expText}>{currentQ.explanation}</Text>
          <PrimaryButton
            title={qIdx + 1 < activeQuestions.length ? 'NEXT QUESTION' : 'VIEW RESULTS'}
            onPress={handleNext}
          />
        </View>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  arenaCard: { padding: 14, gap: 10, borderColor: THEME.colors.crimsonGlow },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.9 },
  title: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 16 },
  sub: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.charcoal,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: THEME.colors.crimsonGlow },
  chapterTag: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  qPrompt: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: 13, lineHeight: 19 },
  col: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  optionTile: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
  },
  optionActive: { borderColor: THEME.colors.purpleGlow, backgroundColor: THEME.colors.purpleMuted },
  optionText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: 12 },
  pairBox: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 3,
  },
  input: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  feedbackBox: { padding: 12, borderRadius: 10, borderWidth: 1, gap: 6 },
  feedbackOk: { backgroundColor: 'rgba(16,185,129,0.12)', borderColor: THEME.colors.success },
  feedbackBad: { backgroundColor: 'rgba(255,23,79,0.12)', borderColor: THEME.colors.crimsonGlow },
  feedbackTitle: { fontFamily: THEME.fonts.nav, fontSize: 12 },
  answerText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 11 },
  expText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  statsGrid: { flexDirection: 'row', gap: 6 },
  statTile: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
  },
  statVal: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 16 },
  statLbl: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 9 },
  weakBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
    gap: 4,
  },
  weakTitle: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  perfectText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 12 },
});
