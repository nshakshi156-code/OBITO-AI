import type { ArenaDifficulty } from './arenaScoring';
import { computeGameAnalytics, type GameAttemptRecord } from './gameAnalyticsEngine';

export type LearningPath = 'beginner' | 'intermediate' | 'advanced' | 'revision';
export type LearningStyle = 'visual' | 'practice' | 'flashcards' | 'story';

export interface FocusRecommendation {
  chapter: string;
  accuracyPercent: number;
  recommendedGameType: 'flashcards' | 'mcq' | 'fill_blank' | 'formula' | 'true_false';
  recommendedDifficulty: ArenaDifficulty;
  reason: string;
}

export interface PersonalizationPlan {
  learningPath: LearningPath;
  learningStyle: LearningStyle;
  adaptiveDifficulty: ArenaDifficulty;
  recommendedMode: 'flashcards' | 'mcq' | 'fill_blank' | 'match' | 'true_false';
  dailyChallengeTitle: string;
  encouragingSummary: string;
  focusTopics: FocusRecommendation[];
}

const STYLE_TO_GAME: Record<LearningStyle, PersonalizationPlan['recommendedMode']> = {
  visual: 'match',
  practice: 'mcq',
  flashcards: 'flashcards',
  story: 'true_false',
};

export function recommendDifficulty(
  accuracyPercent: number,
  path: LearningPath,
  totalGamesPlayed: number
): ArenaDifficulty {
  if (path === 'revision') return 'easy';
  if (totalGamesPlayed === 0) {
    return path === 'advanced' ? 'medium' : 'easy';
  }
  if (path === 'beginner') return accuracyPercent >= 85 ? 'medium' : 'easy';
  if (path === 'advanced') return accuracyPercent >= 65 ? 'hard' : 'medium';
  // intermediate
  if (accuracyPercent >= 82) return 'hard';
  if (accuracyPercent < 55) return 'easy';
  return 'medium';
}

export function buildPersonalizationPlan(
  records: GameAttemptRecord[],
  learningPath: LearningPath = 'intermediate',
  learningStyle: LearningStyle = 'practice'
): PersonalizationPlan {
  const analytics = computeGameAnalytics(records);
  const adaptiveDifficulty = recommendDifficulty(
    analytics.accuracyPercent,
    learningPath,
    analytics.totalGamesPlayed
  );
  const recommendedMode = STYLE_TO_GAME[learningStyle];

  if (records.length === 0) {
    return {
      learningPath,
      learningStyle,
      adaptiveDifficulty,
      recommendedMode,
      dailyChallengeTitle: 'Start your first 3-question warm-up from any uploaded chapter.',
      encouragingSummary:
        'Upload notes and complete one quick game to unlock personalized topic recommendations.',
      focusTopics: [],
    };
  }

  const focusTopics: FocusRecommendation[] = analytics.chapterStats
    .filter((c) => c.accuracyPercent < 70)
    .slice(0, 3)
    .map((c) => ({
      chapter: c.name,
      accuracyPercent: c.accuracyPercent,
      recommendedGameType: c.accuracyPercent < 50 ? 'flashcards' : 'mcq',
      recommendedDifficulty: c.accuracyPercent < 50 ? 'easy' : 'medium',
      reason: `You answered ${c.correct}/${c.total} correctly (${c.accuracyPercent}%). A short focused review builds strong recall here.`,
    }));

  const dailyChallengeTitle =
    focusTopics.length > 0
      ? `Complete a ${focusTopics[0].recommendedGameType} review on "${focusTopics[0].chapter}".`
      : `Keep your momentum with a ${adaptiveDifficulty.toUpperCase()} ${recommendedMode.toUpperCase()} session.`;

  const encouragingSummary =
    analytics.accuracyPercent >= 80
      ? `Strong consistency (${analytics.accuracyPercent}% overall accuracy). Ready for higher-challenge questions.`
      : analytics.accuracyPercent >= 60
        ? `Steady progress (${analytics.accuracyPercent}% accuracy). Targeted practice on 1–2 chapters will boost mastery.`
        : `Building foundations (${analytics.accuracyPercent}% accuracy). Flashcard reviews make difficult terms click faster.`;

  return {
    learningPath,
    learningStyle,
    adaptiveDifficulty,
    recommendedMode,
    dailyChallengeTitle,
    encouragingSummary,
    focusTopics,
  };
}
