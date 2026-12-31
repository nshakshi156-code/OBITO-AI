export interface GameAttemptRecord {
  id: string;
  gameId: string;
  subject: string;
  chapter: string;
  correctCount: number;
  incorrectCount: number;
  xpEarned: number;
  bestStreak: number;
  completed: boolean;
  timestampIso: string;
}

export interface GroupStat {
  name: string;
  attempts: number;
  correct: number;
  total: number;
  accuracyPercent: number;
}

export interface GameAnalyticsSummary {
  totalGamesPlayed: number;
  completedGames: number;
  totalQuestionsAnswered: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracyPercent: number;
  totalXpEarned: number;
  bestStreak: number;
  weeklyGames: number;
  monthlyGames: number;
  improvementDelta: number;
  subjectStats: GroupStat[];
  chapterStats: GroupStat[];
  strongTopics: GroupStat[];
  weakTopics: GroupStat[];
  recommendations: string[];
}

function aggregateByKey(records: GameAttemptRecord[], keyFn: (r: GameAttemptRecord) => string): GroupStat[] {
  const map = new Map<string, { attempts: number; correct: number; total: number }>();
  for (const r of records) {
    const key = keyFn(r) || 'General';
    const curr = map.get(key) ?? { attempts: 0, correct: 0, total: 0 };
    curr.attempts += 1;
    curr.correct += r.correctCount;
    curr.total += r.correctCount + r.incorrectCount;
    map.set(key, curr);
  }
  return [...map.entries()]
    .map(([name, s]) => ({
      name,
      attempts: s.attempts,
      correct: s.correct,
      total: s.total,
      accuracyPercent: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    }))
    .sort((a, b) => b.accuracyPercent - a.accuracyPercent);
}

export function computeGameAnalytics(
  records: GameAttemptRecord[],
  nowMs = Date.now()
): GameAnalyticsSummary {
  if (records.length === 0) {
    return {
      totalGamesPlayed: 0,
      completedGames: 0,
      totalQuestionsAnswered: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      accuracyPercent: 0,
      totalXpEarned: 0,
      bestStreak: 0,
      weeklyGames: 0,
      monthlyGames: 0,
      improvementDelta: 0,
      subjectStats: [],
      chapterStats: [],
      strongTopics: [],
      weakTopics: [],
      recommendations: [],
    };
  }

  let completedGames = 0;
  let correctAnswers = 0;
  let incorrectAnswers = 0;
  let totalXpEarned = 0;
  let bestStreak = 0;
  let weeklyGames = 0;
  let monthlyGames = 0;

  const DAY_MS = 24 * 60 * 60 * 1000;

  for (const r of records) {
    if (r.completed) completedGames += 1;
    correctAnswers += r.correctCount;
    incorrectAnswers += r.incorrectCount;
    totalXpEarned += r.xpEarned;
    if (r.bestStreak > bestStreak) bestStreak = r.bestStreak;

    const ts = Date.parse(r.timestampIso);
    if (Number.isFinite(ts)) {
      const ageMs = nowMs - ts;
      if (ageMs >= 0 && ageMs <= 7 * DAY_MS) weeklyGames += 1;
      if (ageMs >= 0 && ageMs <= 30 * DAY_MS) monthlyGames += 1;
    }
  }

  const totalQuestionsAnswered = correctAnswers + incorrectAnswers;
  const accuracyPercent =
    totalQuestionsAnswered > 0
      ? Math.round((correctAnswers / totalQuestionsAnswered) * 100)
      : 0;

  // Improvement delta between earliest & latest attempt (overall accuracy)
  const ordered = [...records].sort((a, b) => Date.parse(a.timestampIso) - Date.parse(b.timestampIso));
  const firstAcc = ordered[0].correctCount + ordered[0].incorrectCount > 0
    ? Math.round((ordered[0].correctCount / (ordered[0].correctCount + ordered[0].incorrectCount)) * 100)
    : 0;
  const last = ordered[ordered.length - 1];
  const lastAcc = last.correctCount + last.incorrectCount > 0
    ? Math.round((last.correctCount / (last.correctCount + last.incorrectCount)) * 100)
    : 0;
  const improvementDelta = ordered.length >= 2 ? lastAcc - firstAcc : 0;

  const subjectStats = aggregateByKey(records, (r) => r.subject);
  const chapterStats = aggregateByKey(records, (r) => r.chapter);
  const strongTopics = chapterStats.filter((c) => c.accuracyPercent >= 75);
  const weakTopics = chapterStats.filter((c) => c.accuracyPercent < 60);
  const recommendations = weakTopics.map(
    (w) => `Replay a revision quiz on "${w.name}" (current accuracy: ${w.accuracyPercent}%).`
  );

  return {
    totalGamesPlayed: records.length,
    completedGames,
    totalQuestionsAnswered,
    correctAnswers,
    incorrectAnswers,
    accuracyPercent,
    totalXpEarned,
    bestStreak,
    weeklyGames,
    monthlyGames,
    improvementDelta,
    subjectStats,
    chapterStats,
    strongTopics,
    weakTopics,
    recommendations,
  };
}
