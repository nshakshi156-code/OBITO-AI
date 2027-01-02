import { apiRequest } from './client';

export type ArcadeCategory =
  | 'Mathematics'
  | 'Science'
  | 'Memory & Logic'
  | 'Coding'
  | 'Robotics'
  | 'Language'
  | 'General Knowledge';

export type ArcadeEngineType = 'challenge' | 'memory_match' | 'sequence' | 'maze' | 'coding';
export type ArcadeDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface ArcadeChallengeItem {
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  difficulty: ArcadeDifficulty;
}

export interface ArcadeGameDef {
  id: string;
  title: string;
  category: ArcadeCategory;
  engine: ArcadeEngineType;
  description: string;
  badgeReward: string;
  timeLimitSeconds: number;
  unlockedLevel: number;
  items?: ArcadeChallengeItem[];
}

export interface ArcadeScoreRecord {
  id: string;
  ownerKey: string;
  playerAlias: string;
  gameId: string;
  gameTitle: string;
  category: ArcadeCategory;
  difficulty: ArcadeDifficulty;
  level: number;
  score: number;
  maxScore: number;
  xpAwarded: number;
  durationSeconds: number;
  playedAt: string;
}

export interface LeaderboardEntry {
  id: string;
  playerAlias: string;
  gameTitle: string;
  difficulty: ArcadeDifficulty;
  level: number;
  score: number;
  maxScore: number;
  accuracyPercent: number;
  playedAt: string;
}

export interface ShinobiArcadeWorkspace {
  categories: ArcadeCategory[];
  games: ArcadeGameDef[];
  dailyChallengeGame: ArcadeGameDef;
  dailyChallengeCompletedToday: boolean;
  profile: {
    playerAlias: string;
    totalXp: number;
    badges: string[];
    cosmetics: string[];
    unlockedLevels: Record<string, number>;
    recommendedDifficulty: ArcadeDifficulty;
  };
  history: ArcadeScoreRecord[];
  leaderboard: LeaderboardEntry[];
}

export type RoundItem = Omit<ArcadeChallengeItem, 'difficulty'> & { generated?: boolean };

export const shinobiArcadeService = {
  getRound: (gameId: string, count: 10 | 50) =>
    apiRequest<{ items: RoundItem[] }>('/arcade/round', {
      method: 'POST',
      body: JSON.stringify({ gameId, count }),
    }),

  getWorkspace: (): Promise<ShinobiArcadeWorkspace> =>
    apiRequest<ShinobiArcadeWorkspace>('/arcade/workspace'),

  submitRun: (payload: {
    gameId: string;
    difficulty: ArcadeDifficulty;
    level: number;
    score: number;
    maxScore: number;
    durationSeconds: number;
    isDailyChallenge?: boolean;
  }): Promise<{
    record: ArcadeScoreRecord;
    xpAwarded: number;
    unlockedNextLevel: boolean;
    newBadge: string | null;
    newCosmetic: string | null;
    totalXp: number;
  }> =>
    apiRequest('/arcade/runs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
