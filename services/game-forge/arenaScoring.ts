export type ArenaDifficulty = 'easy' | 'medium' | 'hard';

export interface ArenaAttempt {
  questionId: string;
  sourceChapter: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
}

export interface XpBreakdown {
  baseXp: number;
  accuracyBonusXp: number;
  streakBonusXp: number;
  totalXp: number;
  accuracyPercent: number;
  badge: string;
}

export function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function evaluateArenaAnswer(
  gameType: string,
  userAnswer: string,
  correctAnswer: string
): boolean {
  const normUser = normalizeText(userAnswer);
  const normCorrect = normalizeText(correctAnswer);
  if (!normUser) return false;

  if (gameType === 'flashcards' || gameType === 'match' || gameType === 'memory_match') {
    return normUser === 'got_it' || normUser === 'knew_it' || normUser === normCorrect;
  }

  return normUser === normCorrect;
}

export function calculateArenaXp(params: {
  correctCount: number;
  totalCount: number;
  difficulty: ArenaDifficulty;
  bestStreak: number;
}): XpBreakdown {
  const total = Math.max(1, params.totalCount);
  const correct = Math.max(0, Math.min(total, params.correctCount));
  const accuracyPercent = Math.round((correct / total) * 100);

  const perCorrect = params.difficulty === 'hard' ? 20 : params.difficulty === 'medium' ? 15 : 10;
  const baseXp = correct * perCorrect;
  // Balanced: bonus only awarded when accuracy >= 60% (no reward for random guessing)
  const accuracyBonusXp = accuracyPercent === 100 ? 25 : accuracyPercent >= 80 ? 15 : accuracyPercent >= 60 ? 5 : 0;
  const streakBonusXp = Math.min(20, Math.max(0, params.bestStreak - 1) * 4);
  const totalXp = baseXp + accuracyBonusXp + streakBonusXp;

  const badge =
    accuracyPercent === 100
      ? 'Hokage Precision'
      : accuracyPercent >= 80
        ? 'Anbu Scholar'
        : accuracyPercent >= 60
          ? 'Chunin Learner'
          : 'Academy Trainee';

  return {
    baseXp,
    accuracyBonusXp,
    streakBonusXp,
    totalXp,
    accuracyPercent,
    badge,
  };
}

export function buildWeakTopics(attempts: ArenaAttempt[]): { chapter: string; missedCount: number }[] {
  const counts = new Map<string, number>();
  for (const a of attempts) {
    if (!a.isCorrect) {
      counts.set(a.sourceChapter, (counts.get(a.sourceChapter) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([chapter, missedCount]) => ({ chapter, missedCount }))
    .sort((a, b) => b.missedCount - a.missedCount);
}

export function formatDurationMmSs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
