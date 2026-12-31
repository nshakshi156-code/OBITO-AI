import { apiRequest } from './client';

export type AchievementCategory =
  | 'Learning'
  | 'Examination'
  | 'Laboratory'
  | 'Quest'
  | 'Consistency';

export type RewardSlot =
  | 'accessory'
  | 'frame'
  | 'emblem'
  | 'theme'
  | 'background'
  | 'effect'
  | 'badge'
  | 'collectible';

export interface RankDefinitionView {
  id: string;
  order: number;
  name: string;
  emblemIcon: string;
  description: string;
  xpThreshold: number;
  unlockRewardIds: string[];
  unlocked: boolean;
}

export interface AchievementView {
  id: string;
  category: AchievementCategory;
  name: string;
  description: string;
  icon: string;
  targetCount: number;
  xpReward: number;
  coinReward: number;
  progress: number;
  completed: boolean;
  completedAt: string | null;
}

export interface RewardInventoryItem {
  id: string;
  name: string;
  slot: RewardSlot;
  description: string;
  coinPrice: number;
  shopAvailable: boolean;
  unlocked: boolean;
  equipped: boolean;
}

export interface XpTransactionView {
  id: string;
  idempotencyKey: string;
  sourceModule: string;
  activityType: string;
  xpAmount: number;
  description: string;
  createdAt: string;
}

export interface CoinTransactionView {
  id: string;
  idempotencyKey: string;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface RankHistoryItem {
  rankId: string;
  rankName: string;
  xpThreshold: number;
  unlockedAt: string | null;
}

export interface RankWorkspace {
  profile: {
    totalXp: number;
    coins: number;
    level: number;
    xpIntoLevel: number;
    xpNeededForNext: number;
    nextLevelXp: number;
    currentRank: RankDefinitionView;
    nextRank: RankDefinitionView | null;
    currentStreak: number;
    longestStreak: number;
    activeDates: string[];
    equippedCosmetics: Partial<Record<RewardSlot, string>>;
  };
  ranks: RankDefinitionView[];
  rankHistory?: RankHistoryItem[];
  achievements: AchievementView[];
  inventory: RewardInventoryItem[];
  xpTransactions: XpTransactionView[];
  coinTransactions: CoinTransactionView[];
}

export const rankEngineService = {
  getWorkspace: (): Promise<RankWorkspace> =>
    apiRequest<RankWorkspace>('/ranks/workspace'),

  purchaseReward: (rewardId: string): Promise<{ coins: number; reward: RewardInventoryItem }> =>
    apiRequest('/ranks/shop/purchase', {
      method: 'POST',
      body: JSON.stringify({ rewardId }),
    }),

  equipReward: (
    rewardId: string
  ): Promise<{ equippedCosmetics: Partial<Record<RewardSlot, string>> }> =>
    apiRequest('/ranks/inventory/equip', {
      method: 'POST',
      body: JSON.stringify({ rewardId }),
    }),
};
