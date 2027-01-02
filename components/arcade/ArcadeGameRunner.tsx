import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard, GlowingCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  ArcadeDifficulty,
  ArcadeGameDef,
  type RoundItem,
  shinobiArcadeService,
} from '@/services/api/shinobiArcadeService';

import { CodingArcadeBoard, MazeRoboticsBoard } from './MazeCodingGames';
import { MemoryMatchBoard, SequenceMasterBoard } from './MemorySequenceGames';

export interface ArcadeGameRunnerProps {
  game: ArcadeGameDef;
  recommendedDifficulty: ArcadeDifficulty;
  isDailyChallenge: boolean;
  onFinished: () => void;
  onExit: () => void;
}

export function ArcadeGameRunner({
  game,
  recommendedDifficulty,
  isDailyChallenge,
  onFinished,
  onExit,
}: ArcadeGameRunnerProps) {
  const [level, setLevel] = useState(1);
  const [difficulty, setDifficulty] = useState<ArcadeDifficulty>(recommendedDifficulty);
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Challenge mode state
  const [count, setCount] = useState<10 | 50>(10);
  const [items, setItems] = useState<RoundItem[]>([]);
  const loadingRound = game.engine === 'challenge' && !items.length;
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; explanation: string } | null>(null);

  // Completion state
  const [completedSummary, setCompletedSummary] = useState<{
    score: number;
    maxScore: number;
    xpAwarded: number;
    unlockedNextLevel: boolean;
    newBadge: string | null;
    newCosmetic: string | null;
  } | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    if (game.engine !== 'challenge') return;
    let active = true;
    const start = setTimeout(() => {
      shinobiArcadeService.getRound(game.id, count).then(data => {
        if (!data.items?.length) throw new Error('No questions available. Tap Restart.');
        if (active) setItems(data.items);
      }).catch(() => {
        if (active) setErrorText('Could not load questions. Check your connection and tap Restart.');
      });
    }, 40);
    return () => { active = false; clearTimeout(start); };
  }, [game.engine, game.id, runKey, count]);

  useEffect(() => {
    if (paused || completedSummary || loadingRound) return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [paused, completedSummary, loadingRound]);

  const submitResult = async (finalScore: number, maxScore: number) => {
    setErrorText(null);
    try {
      const res = await shinobiArcadeService.submitRun({
        gameId: game.id,
        difficulty,
        level,
        score: finalScore,
        maxScore,
        durationSeconds: Math.max(2, elapsedSec),
        isDailyChallenge,
      });
      setCompletedSummary({
        score: finalScore,
        maxScore,
        xpAwarded: res.xpAwarded,
        unlockedNextLevel: res.unlockedNextLevel,
        newBadge: res.newBadge,
        newCosmetic: res.newCosmetic,
      });
      onFinished();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to record score.');
    }
  };

  const handleRestart = () => {
    setErrorText(null);
    setItems([]);
    setPaused(false);
    setElapsedSec(0);
    setQIdx(0);
    setScore(0);
    setFeedback(null);
    setCompletedSummary(null);
    setRunKey((k) => k + 1);
  };

  const handleAnswerOption = (opt: string) => {
    if (paused || feedback || !items[qIdx]) return;
    const current = items[qIdx];
    const correct = opt === current.answer;
    const nextScore = correct ? score + 1 : score;
    setScore(nextScore);
    setFeedback({ correct, explanation: current.explanation });
  };

  const handleNextChallenge = () => {
    if (qIdx + 1 >= items.length) {
      void submitResult(score, Math.max(1, items.length));
    } else {
      setQIdx((i) => i + 1);
      setFeedback(null);
    }
  };

  const remaining = Math.max(0, (game.engine === 'challenge' ? Math.max(game.timeLimitSeconds, count * 20) : game.timeLimitSeconds) - elapsedSec);

  return (
    <GlowingCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>
            {game.category.toUpperCase()} • LV.{level} ({difficulty.toUpperCase()})
          </Text>
          <Text style={styles.title}>{game.title}</Text>
        </View>
        <View style={styles.timerBox}>
          <Ionicons name="timer-outline" size={14} color={THEME.colors.crimsonGlow} />
          <Text style={styles.timerText}>{remaining}s</Text>
        </View>
      </View>

      {/* Level & Difficulty Bar */}
      <View style={styles.ctrlRow}>
        {Array.from({ length: Math.min(5, game.unlockedLevel) }, (_, i) => i + 1).map((lv) => (
          <Pressable
            key={lv}
            onPress={() => {
              setLevel(lv);
              handleRestart();
            }}
            style={[styles.miniChip, level === lv && styles.miniChipActive]}
          >
            <Text style={styles.miniTxt}>Lv.{lv}</Text>
          </Pressable>
        ))}
        {(['beginner', 'intermediate', 'advanced'] as const).map((d) => (
          <Pressable
            key={d}
            onPress={() => setDifficulty(d)}
            style={[styles.miniChip, difficulty === d && styles.miniChipPurple]}
          >
            <Text style={styles.miniTxt}>{d.slice(0, 3).toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>

      {game.engine === 'challenge' ? (
        <View style={styles.ctrlRow}>
          {([10, 50] as const).map(size => (
            <Pressable key={size} accessibilityRole="button" accessibilityState={{selected: size === count}}
              onPress={() => {
                if (size === count) return;
                setCount(size);
                handleRestart();
              }}
              style={[styles.miniChip, size === count && styles.miniChipActive]}>
              <Text style={styles.miniTxt}>{size} questions</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Pause / Restart / Exit Controls */}
      <View style={styles.ctrlRow}>
        <Pressable onPress={() => setPaused((p) => !p)} style={styles.ctrlBtn}>
          <Ionicons name={paused ? 'play' : 'pause'} size={14} color={THEME.colors.textPrimary} />
          <Text style={styles.miniTxt}>{paused ? 'Resume' : 'Pause'}</Text>
        </Pressable>
        <Pressable onPress={handleRestart} style={styles.ctrlBtn}>
          <Ionicons name="refresh" size={14} color={THEME.colors.textPrimary} />
          <Text style={styles.miniTxt}>Restart</Text>
        </Pressable>
        <Pressable onPress={onExit} style={styles.ctrlBtn}>
          <Ionicons name="exit-outline" size={14} color={THEME.colors.textMuted} />
          <Text style={styles.miniTxt}>Arcade</Text>
        </Pressable>
      </View>

      {errorText ? <ErrorMessage message={errorText} /> : null}

      {loadingRound ? (
        errorText ? null : <Text style={styles.qCount}>Preparing {count} questions…</Text>
      ) : paused ? (
        <GlassCard style={styles.pauseBox}>
          <Text style={styles.pauseTitle}>GAME PAUSED</Text>
          <PrimaryButton title="Resume Game" onPress={() => setPaused(false)} />
        </GlassCard>
      ) : completedSummary ? (
        <GlassCard style={styles.completeBox}>
          <Text style={styles.completeTitle}>CHALLENGE COMPLETE!</Text>
          <Text style={styles.scoreBig}>
            Score: {completedSummary.score} / {completedSummary.maxScore}
          </Text>
          <Text style={styles.rewardTxt}>
            +{completedSummary.xpAwarded} XP Earned
            {completedSummary.unlockedNextLevel ? ' • Next Level Unlocked!' : ''}
          </Text>
          {completedSummary.newBadge ? (
            <Text style={styles.badgeTxt}>Badge Unlocked: {completedSummary.newBadge}</Text>
          ) : null}
          {completedSummary.newCosmetic ? (
            <Text style={styles.badgeTxt}>Cosmetic Unlocked: {completedSummary.newCosmetic}</Text>
          ) : null}
          <View style={styles.ctrlRow}>
            <PrimaryButton title="Play Again" onPress={handleRestart} style={{ flex: 1 }} />
            <SecondaryButton title="Back to Arcade" onPress={onExit} style={{ flex: 1 }} />
          </View>
        </GlassCard>
      ) : (
        <View key={runKey}>
          {game.engine === 'challenge' && items[qIdx] ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.qCount}>
                Question {qIdx + 1} of {items.length} • Score: {score}
                {items[qIdx].generated ? ' • Gemini' : ''}
              </Text>
              <Text style={styles.qPrompt}>{items[qIdx].prompt}</Text>
              {items[qIdx].options.map((opt) => (
                <Pressable
                  key={opt}
                  onPress={() => handleAnswerOption(opt)}
                  style={[
                    styles.optBtn,
                    feedback && opt === items[qIdx].answer && styles.optCorrect,
                  ]}
                >
                  <Text style={styles.optTxt}>{opt}</Text>
                </Pressable>
              ))}
              {feedback ? (
                <GlassCard style={styles.expBox}>
                  <Text
                    style={{
                      color: feedback.correct ? THEME.colors.success : THEME.colors.crimsonGlow,
                      fontFamily: THEME.fonts.displayBold,
                    }}
                  >
                    {feedback.correct ? 'Correct!' : 'Not Quite'}
                  </Text>
                  <Text style={styles.expTxt}>{feedback.explanation}</Text>
                  <PrimaryButton
                    title={qIdx + 1 >= items.length ? 'Finish & Claim Rewards' : 'Next Round'}
                    onPress={handleNextChallenge}
                  />
                </GlassCard>
              ) : null}
            </View>
          ) : null}

          {game.engine === 'memory_match' ? (
            <MemoryMatchBoard
              paused={paused}
              onComplete={(s, m) => void submitResult(s, m)}
            />
          ) : null}

          {game.engine === 'sequence' ? (
            <SequenceMasterBoard
              paused={paused}
              onComplete={(s, m) => void submitResult(s, m)}
            />
          ) : null}

          {game.engine === 'maze' ? (
            <MazeRoboticsBoard
              paused={paused}
              onComplete={(s, m) => void submitResult(s, m)}
            />
          ) : null}

          {game.engine === 'coding' ? (
            <CodingArcadeBoard onComplete={(s, m) => void submitResult(s, m)} />
          ) : null}
        </View>
      )}
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  title: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.lg },
  timerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: THEME.colors.crimsonMuted,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
  },
  timerText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  ctrlRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  miniChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniChipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  miniChipPurple: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  miniTxt: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
  },
  pauseBox: { padding: 18, gap: 10, alignItems: 'center' },
  pauseTitle: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  completeBox: { padding: 16, gap: 8 },
  completeTitle: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  scoreBig: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.xl },
  rewardTxt: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.sm },
  badgeTxt: { color: THEME.colors.success, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.xs },
  qCount: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: 11 },
  qPrompt: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.md, lineHeight: 22 },
  optBtn: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  optCorrect: { borderColor: THEME.colors.success, backgroundColor: THEME.colors.successMuted },
  optTxt: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.sm },
  expBox: { padding: 12, gap: 8 },
  expTxt: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
});
