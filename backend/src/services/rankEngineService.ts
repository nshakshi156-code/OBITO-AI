import crypto from 'crypto';

import {
  ACHIEVEMENT_DEFINITIONS,
  computeLevelFromXp,
  computeRankFromXp,
  RANK_DEFINITIONS,
  REWARD_CATALOG,
  RewardSlot,
} from '../data/rankSystemConfig';
import { pool } from '../database/pool';
import { emitCentralNotification } from './notificationService';

export type AllowedSourceModule =
  | 'curriculum'
  | 'sharingan-ai'
  | 'obito-socrates'
  | 'kamui-library'
  | 'scrolls'
  | 'shinobi-missions'
  | 'tsukuyomi'
  | 'hokage-exam'
  | 'training-ground'
  | 'shinobi-quest'
  | 'shinobi-arcade'
  | 'akatsuki-community';

export interface XpTransaction {
  id: string;
  idempotencyKey: string;
  sourceModule: AllowedSourceModule;
  activityType: string;
  xpAmount: number;
  description: string;
  createdAt: string;
}

export interface CoinTransaction {
  id: string;
  idempotencyKey: string;
  amount: number;
  reason: string;
  createdAt: string;
}

interface OwnerProgressionState {
  totalXp: number;
  coins: number;
  activeDates: string[];
  longestStreak: number;
  processedXpKeys: Set<string>;
  processedCoinKeys: Set<string>;
  xpTransactions: XpTransaction[];
  coinTransactions: CoinTransaction[];
  achievementProgress: Record<string, { progress: number; completed: boolean; completedAt: string | null }>;
  unlockedRewards: string[];
  equippedCosmetics: Partial<Record<RewardSlot, string>>;
}

const progressionStore = new Map<string, OwnerProgressionState>();

function getOwnerState(ownerKey: string): OwnerProgressionState {
  let state = progressionStore.get(ownerKey);
  if (!state) {
    state = {
      totalXp: 0,
      coins: 0,
      activeDates: [],
      longestStreak: 0,
      processedXpKeys: new Set(),
      processedCoinKeys: new Set(),
      xpTransactions: [],
      coinTransactions: [],
      achievementProgress: {},
      unlockedRewards: ['emblem-academy', 'frame-charcoal'],
      equippedCosmetics: { emblem: 'emblem-academy', frame: 'frame-charcoal' },
    };
    progressionStore.set(ownerKey, state);
  }
  return state;
}

function computeCurrentStreak(activeDates: string[]): number {
  if (activeDates.length === 0) return 0;
  const sorted = [...activeDates].sort().reverse();
  let streak = 1;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = new Date(`${sorted[i]}T00:00:00Z`).getTime();
    const b = new Date(`${sorted[i + 1]}T00:00:00Z`).getTime();
    if (Math.round((a - b) / (1000 * 60 * 60 * 24)) === 1) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

function incrementAchievement(
  state: OwnerProgressionState,
  achId: string,
  amount = 1
): string | null {
  const def = ACHIEVEMENT_DEFINITIONS.find((a) => a.id === achId);
  if (!def) return null;
  const cur = state.achievementProgress[achId] ?? {
    progress: 0,
    completed: false,
    completedAt: null,
  };
  if (cur.completed) return null;

  cur.progress = Math.min(def.targetCount, cur.progress + amount);
  if (cur.progress >= def.targetCount) {
    cur.completed = true;
    cur.completedAt = new Date().toISOString();
    state.achievementProgress[achId] = cur;
    return def.name;
  }
  state.achievementProgress[achId] = cur;
  return null;
}

function setAchievementProgressMin(
  state: OwnerProgressionState,
  achId: string,
  value: number
): string | null {
  const def = ACHIEVEMENT_DEFINITIONS.find((a) => a.id === achId);
  if (!def) return null;
  const cur = state.achievementProgress[achId] ?? {
    progress: 0,
    completed: false,
    completedAt: null,
  };
  if (cur.completed) return null;
  cur.progress = Math.min(def.targetCount, Math.max(cur.progress, value));
  if (cur.progress >= def.targetCount) {
    cur.completed = true;
    cur.completedAt = new Date().toISOString();
    state.achievementProgress[achId] = cur;
    return def.name;
  }
  state.achievementProgress[achId] = cur;
  return null;
}

export async function awardProgressionEvent(
  ownerKey: string,
  input: {
    idempotencyKey: string;
    sourceModule: AllowedSourceModule;
    activityType: string;
    xpAmount: number;
    coinsAmount?: number;
    description: string;
    accuracyPercent?: number;
    authUserId?: string;
  }
) {
  const state = getOwnerState(ownerKey);

  // Idempotency guard: prevent duplicate XP for the exact same event key
  if (state.processedXpKeys.has(input.idempotencyKey)) {
    const lvl = computeLevelFromXp(state.totalXp);
    const rank = computeRankFromXp(state.totalXp);
    return {
      duplicate: true,
      xpAwarded: 0,
      coinsAwarded: 0,
      totalXp: state.totalXp,
      coins: state.coins,
      level: lvl.level,
      rank: rank.name,
      leveledUp: false,
      rankPromoted: false,
      unlockedAchievements: [] as string[],
      unlockedRewards: [] as string[],
    };
  }

  const clampedXp = Math.max(1, Math.min(300, Math.round(input.xpAmount)));
  const clampedCoins = Math.max(0, Math.min(200, Math.round(input.coinsAmount ?? Math.round(clampedXp / 3))));

  const prevLevel = computeLevelFromXp(state.totalXp).level;
  const prevRank = computeRankFromXp(state.totalXp).name;

  state.processedXpKeys.add(input.idempotencyKey);
  state.totalXp += clampedXp;
  state.xpTransactions.unshift({
    id: crypto.randomUUID(),
    idempotencyKey: input.idempotencyKey,
    sourceModule: input.sourceModule,
    activityType: input.activityType,
    xpAmount: clampedXp,
    description: input.description,
    createdAt: new Date().toISOString(),
  });

  if (clampedCoins > 0 && !state.processedCoinKeys.has(input.idempotencyKey)) {
    state.processedCoinKeys.add(input.idempotencyKey);
    state.coins += clampedCoins;
    state.coinTransactions.unshift({
      id: crypto.randomUUID(),
      idempotencyKey: input.idempotencyKey,
      amount: clampedCoins,
      reason: input.description,
      createdAt: new Date().toISOString(),
    });
  }

  // Update learning streak
  const today = new Date().toISOString().slice(0, 10);
  if (!state.activeDates.includes(today)) {
    state.activeDates.push(today);
  }
  const streak = computeCurrentStreak(state.activeDates);
  state.longestStreak = Math.max(state.longestStreak, streak);

  // Evaluate achievement conditions
  const unlockedAchievements: string[] = [];
  const pushIf = (name: string | null) => {
    if (name) unlockedAchievements.push(name);
  };

  if (
    input.sourceModule === 'curriculum' ||
    input.sourceModule === 'sharingan-ai' ||
    input.sourceModule === 'obito-socrates' ||
    input.sourceModule === 'kamui-library' ||
    input.sourceModule === 'scrolls'
  ) {
    pushIf(incrementAchievement(state, 'ach-first-lesson', 1));
    pushIf(incrementAchievement(state, 'ach-knowledge-seeker', 1));
    if (input.activityType.includes('chapter') || input.activityType.includes('checkpoint')) {
      pushIf(incrementAchievement(state, 'ach-chapter-master', 1));
    }
    if (input.activityType.includes('revision') || input.activityType.includes('flashcard')) {
      pushIf(incrementAchievement(state, 'ach-revision-expert', 1));
    }
  }

  if (input.sourceModule === 'tsukuyomi' || input.sourceModule === 'hokage-exam') {
    pushIf(incrementAchievement(state, 'ach-first-mock', 1));
    pushIf(incrementAchievement(state, 'ach-consistent-practitioner', 1));
    if ((input.accuracyPercent ?? 0) >= 80) {
      pushIf(incrementAchievement(state, 'ach-accuracy-master', 1));
    }
  }

  if (input.sourceModule === 'training-ground') {
    pushIf(incrementAchievement(state, 'ach-first-experiment', 1));
    if (input.activityType.includes('electronics')) pushIf(incrementAchievement(state, 'ach-circuit-engineer', 1));
    if (input.activityType.includes('robotics')) pushIf(incrementAchievement(state, 'ach-robotics-explorer', 1));
    if (input.activityType.includes('coding')) pushIf(incrementAchievement(state, 'ach-coding-apprentice', 1));
  }

  if (input.sourceModule === 'shinobi-quest') {
    pushIf(incrementAchievement(state, 'ach-first-lesson', 1));
    pushIf(incrementAchievement(state, 'ach-quest-starter', 1));
    if (input.activityType.includes('world')) {
      pushIf(incrementAchievement(state, 'ach-world-explorer', 1));
    }
  }

  if (input.sourceModule === 'shinobi-missions') {
    pushIf(incrementAchievement(state, 'ach-mission-complete', 1));
  }

  pushIf(setAchievementProgressMin(state, 'ach-learning-streak', state.activeDates.length));
  pushIf(setAchievementProgressMin(state, 'ach-weekly-progress', state.activeDates.length));
  pushIf(setAchievementProgressMin(state, 'ach-monthly-milestone', state.activeDates.length));

  // Grant rank rewards if rank promoted
  const newLevelInfo = computeLevelFromXp(state.totalXp);
  const newRankInfo = computeRankFromXp(state.totalXp);
  const unlockedRewards: string[] = [];

  for (const r of RANK_DEFINITIONS) {
    if (state.totalXp >= r.xpThreshold) {
      for (const rewardId of r.unlockRewardIds) {
        if (!state.unlockedRewards.includes(rewardId)) {
          state.unlockedRewards.push(rewardId);
          unlockedRewards.push(rewardId);
        }
      }
    }
  }

  if (input.authUserId) {
    try {
      await pool.query(
        `UPDATE profiles SET xp = $1, shinobi_rank = $2, learning_streak = $3, updated_at = NOW() WHERE user_id = $4`,
        [state.totalXp, newRankInfo.name, streak, input.authUserId]
      );
    } catch {
      // Ignore when local DB is offline.
    }
  }

  if (newRankInfo.name !== prevRank) {
    emitCentralNotification(ownerKey, {
      category: 'achievement',
      title: `Rank Promotion: ${newRankInfo.name}`,
      message: `You advanced from ${prevRank} to ${newRankInfo.name}!`,
      sourceModule: 'shinobi-rank-system',
      dedupeKey: `rank-up-${newRankInfo.name}`,
    });
  }
  for (const achName of unlockedAchievements) {
    emitCentralNotification(ownerKey, {
      category: 'achievement',
      title: `Achievement Unlocked: ${achName}`,
      message: `Earned the "${achName}" milestone.`,
      sourceModule: 'shinobi-rank-system',
      dedupeKey: `ach-${achName}`,
    });
  }

  return {
    duplicate: false,
    xpAwarded: clampedXp,
    coinsAwarded: clampedCoins,
    totalXp: state.totalXp,
    coins: state.coins,
    level: newLevelInfo.level,
    rank: newRankInfo.name,
    leveledUp: newLevelInfo.level > prevLevel,
    rankPromoted: newRankInfo.name !== prevRank,
    unlockedAchievements,
    unlockedRewards,
  };
}

export function purchaseShopReward(ownerKey: string, rewardId: string) {
  const state = getOwnerState(ownerKey);
  const item = REWARD_CATALOG.find((r) => r.id === rewardId);
  if (!item || !item.shopAvailable) {
    return { error: 'Reward item is not available in the Coin Shop.', status: 404 as const };
  }
  if (state.unlockedRewards.includes(rewardId)) {
    return { error: 'You already own this cosmetic reward.', status: 409 as const };
  }
  if (state.coins < item.coinPrice) {
    return {
      error: `Not enough coins. Need ${item.coinPrice} coins (you have ${state.coins}).`,
      status: 400 as const,
    };
  }

  state.coins -= item.coinPrice;
  state.unlockedRewards.push(rewardId);
  state.coinTransactions.unshift({
    id: crypto.randomUUID(),
    idempotencyKey: `shop:${rewardId}:${Date.now()}`,
    amount: -item.coinPrice,
    reason: `Purchased ${item.name}`,
    createdAt: new Date().toISOString(),
  });

  return { status: 200 as const, coins: state.coins, reward: item };
}

export function equipRewardCosmetic(ownerKey: string, rewardId: string) {
  const state = getOwnerState(ownerKey);
  const item = REWARD_CATALOG.find((r) => r.id === rewardId);
  if (!item) return { error: 'Reward item not found.', status: 404 as const };
  if (!state.unlockedRewards.includes(rewardId)) {
    return { error: 'Unlock this reward before equipping it.', status: 403 as const };
  }
  state.equippedCosmetics = { ...state.equippedCosmetics, [item.slot]: item.id };
  return { status: 200 as const, equippedCosmetics: state.equippedCosmetics };
}

export function getRankWorkspace(ownerKey: string) {
  const state = getOwnerState(ownerKey);
  const levelInfo = computeLevelFromXp(state.totalXp);
  const currentRank = computeRankFromXp(state.totalXp);
  const nextRank =
    RANK_DEFINITIONS.find((r) => r.order === currentRank.order + 1) ?? null;
  const currentStreak = computeCurrentStreak(state.activeDates);

  // Derive real rank promotion history from chronological XP ledger
  const rankHistory: { rankId: string; rankName: string; xpThreshold: number; unlockedAt: string | null }[] = [
    {
      rankId: RANK_DEFINITIONS[0].id,
      rankName: RANK_DEFINITIONS[0].name,
      xpThreshold: RANK_DEFINITIONS[0].xpThreshold,
      unlockedAt:
        state.xpTransactions.length > 0
          ? state.xpTransactions[state.xpTransactions.length - 1].createdAt
          : null,
    },
  ];
  let runningXp = 0;
  const chronological = [...state.xpTransactions].reverse();
  for (const tx of chronological) {
    runningXp += tx.xpAmount;
    for (const def of RANK_DEFINITIONS.slice(1)) {
      if (runningXp >= def.xpThreshold && !rankHistory.some((rh) => rh.rankId === def.id)) {
        rankHistory.push({
          rankId: def.id,
          rankName: def.name,
          xpThreshold: def.xpThreshold,
          unlockedAt: tx.createdAt,
        });
      }
    }
  }

  return {
    profile: {
      totalXp: state.totalXp,
      coins: state.coins,
      level: levelInfo.level,
      xpIntoLevel: levelInfo.xpIntoLevel,
      xpNeededForNext: levelInfo.xpNeededForNext,
      nextLevelXp: levelInfo.nextLevelXp,
      currentRank,
      nextRank,
      currentStreak,
      longestStreak: state.longestStreak,
      activeDates: state.activeDates,
      equippedCosmetics: state.equippedCosmetics,
    },
    ranks: RANK_DEFINITIONS.map((r) => ({
      ...r,
      unlocked: state.totalXp >= r.xpThreshold,
    })),
    rankHistory,
    achievements: ACHIEVEMENT_DEFINITIONS.map((a) => {
      const prog = state.achievementProgress[a.id] ?? {
        progress: 0,
        completed: false,
        completedAt: null,
      };
      return { ...a, ...prog };
    }),
    inventory: REWARD_CATALOG.map((r) => ({
      ...r,
      unlocked: state.unlockedRewards.includes(r.id),
      equipped: state.equippedCosmetics[r.slot] === r.id,
    })),
    xpTransactions: state.xpTransactions.slice(0, 25),
    coinTransactions: state.coinTransactions.slice(0, 25),
  };
}
