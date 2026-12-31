import crypto from 'crypto';

import {
  ARCADE_CATEGORIES,
  ARCADE_GAMES,
  ArcadeCategory,
  ArcadeDifficulty,
} from '../data/shinobiArcadeCatalog';
import { awardProgressionEvent } from './rankEngineService';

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

interface OwnerArcadeProfile {
  playerAlias: string;
  totalXp: number;
  badges: string[];
  cosmetics: string[];
  unlockedLevels: Record<string, number>;
  clearedLevelKeys: string[]; // anti-farming: `${gameId}:${level}`
  dailyChallengeDates: string[];
}

const profileStore = new Map<string, OwnerArcadeProfile>();
const scoreStore: ArcadeScoreRecord[] = [];

function getOwnerProfile(ownerKey: string): OwnerArcadeProfile {
  let profile = profileStore.get(ownerKey);
  if (!profile) {
    const hash = crypto.createHash('sha256').update(ownerKey).digest('hex').slice(0, 4).toUpperCase();
    profile = {
      playerAlias: `Shinobi-${hash}`,
      totalXp: 0,
      badges: [],
      cosmetics: ['Arcade Initiate Frame'],
      unlockedLevels: {},
      clearedLevelKeys: [],
      dailyChallengeDates: [],
    };
    profileStore.set(ownerKey, profile);
  }
  return profile;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDailyChallengeGame() {
  const dayNum = new Date().getUTCDate();
  return ARCADE_GAMES[dayNum % ARCADE_GAMES.length];
}

export function getArcadeWorkspace(ownerKey: string) {
  const profile = getOwnerProfile(ownerKey);
  const myHistory = scoreStore.filter((s) => s.ownerKey === ownerKey).slice(0, 30);

  // Privacy-preserving asynchronous leaderboard (anonymized aliases, top scores)
  const leaderboard = [...scoreStore]
    .sort((a, b) => b.score / Math.max(1, b.maxScore) - a.score / Math.max(1, a.maxScore))
    .slice(0, 15)
    .map((s) => ({
      id: s.id,
      playerAlias: s.playerAlias,
      gameTitle: s.gameTitle,
      difficulty: s.difficulty,
      level: s.level,
      score: s.score,
      maxScore: s.maxScore,
      accuracyPercent: Math.round((s.score / Math.max(1, s.maxScore)) * 100),
      playedAt: s.playedAt,
    }));

  // Adaptive difficulty recommendation based on recent accuracy
  let recommendedDifficulty: ArcadeDifficulty = 'beginner';
  if (myHistory.length > 0) {
    const recent = myHistory.slice(0, 5);
    const avgPct =
      recent.reduce((acc, r) => acc + (r.score / Math.max(1, r.maxScore)) * 100, 0) /
      recent.length;
    if (avgPct >= 85) recommendedDifficulty = 'advanced';
    else if (avgPct >= 60) recommendedDifficulty = 'intermediate';
  }

  return {
    categories: ARCADE_CATEGORIES,
    games: ARCADE_GAMES.map((g) => ({
      ...g,
      unlockedLevel: profile.unlockedLevels[g.id] ?? 1,
    })),
    dailyChallengeGame: getDailyChallengeGame(),
    dailyChallengeCompletedToday: profile.dailyChallengeDates.includes(todayIso()),
    profile: {
      playerAlias: profile.playerAlias,
      totalXp: profile.totalXp,
      badges: profile.badges,
      cosmetics: profile.cosmetics,
      unlockedLevels: profile.unlockedLevels,
      recommendedDifficulty,
    },
    history: myHistory,
    leaderboard,
  };
}

export async function submitArcadeRun(
  ownerKey: string,
  input: {
    gameId: string;
    difficulty: ArcadeDifficulty;
    level: number;
    score: number;
    maxScore: number;
    durationSeconds: number;
    isDailyChallenge?: boolean;
  },
  authUserId?: string
) {
  const game = ARCADE_GAMES.find((g) => g.id === input.gameId);
  if (!game) {
    return { error: 'Arcade game not found.', status: 404 as const };
  }

  const profile = getOwnerProfile(ownerKey);
  const safeMax = Math.max(1, input.maxScore);
  const safeScore = Math.max(0, Math.min(safeMax, input.score));
  const accuracy = safeScore / safeMax;
  const levelKey = `${game.id}:${input.level}`;

  // Anti-farming reward validation:
  // Must score >= 50%, take >= 2s, and not re-farm already-cleared (gameId, level)
  let xpAwarded = 0;
  let unlockedNextLevel = false;
  let newBadge: string | null = null;
  let newCosmetic: string | null = null;

  if (accuracy >= 0.5 && input.durationSeconds >= 2 && !profile.clearedLevelKeys.includes(levelKey)) {
    profile.clearedLevelKeys.push(levelKey);
    const diffMult =
      input.difficulty === 'advanced' ? 1.5 : input.difficulty === 'intermediate' ? 1.25 : 1;
    xpAwarded = Math.round((35 + accuracy * 45) * diffMult);
    if (input.isDailyChallenge && !profile.dailyChallengeDates.includes(todayIso())) {
      xpAwarded += 40;
      profile.dailyChallengeDates.push(todayIso());
    }
    profile.totalXp += xpAwarded;

    if (!profile.badges.includes(game.badgeReward)) {
      profile.badges.push(game.badgeReward);
      newBadge = game.badgeReward;
    }

    if (profile.badges.length >= 3 && !profile.cosmetics.includes('Crimson Arcade Aura')) {
      profile.cosmetics.push('Crimson Arcade Aura');
      newCosmetic = 'Crimson Arcade Aura';
    }
  }

  if (accuracy >= 0.6) {
    const curUnlocked = profile.unlockedLevels[game.id] ?? 1;
    if (input.level >= curUnlocked && curUnlocked < 5) {
      profile.unlockedLevels[game.id] = curUnlocked + 1;
      unlockedNextLevel = true;
    }
  }

  if (xpAwarded > 0) {
    await awardProgressionEvent(ownerKey, {
      idempotencyKey: `arcade:${game.id}:${input.level}`,
      sourceModule: 'shinobi-arcade',
      activityType: `arcade_${game.category.toLowerCase()}`,
      xpAmount: xpAwarded,
      description: `Cleared ${game.title} Lv.${input.level}`,
      accuracyPercent: Math.round(accuracy * 100),
      authUserId,
    });
  }

  const record: ArcadeScoreRecord = {
    id: crypto.randomUUID(),
    ownerKey,
    playerAlias: profile.playerAlias,
    gameId: game.id,
    gameTitle: game.title,
    category: game.category,
    difficulty: input.difficulty,
    level: input.level,
    score: safeScore,
    maxScore: safeMax,
    xpAwarded,
    durationSeconds: input.durationSeconds,
    playedAt: new Date().toISOString(),
  };
  scoreStore.unshift(record);
  if (scoreStore.length > 100) scoreStore.pop();

  return {
    status: 201 as const,
    record,
    xpAwarded,
    unlockedNextLevel,
    newBadge,
    newCosmetic,
    totalXp: profile.totalXp,
  };
}
