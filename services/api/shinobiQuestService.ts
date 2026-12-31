import { apiRequest } from './client';
import type { ExamQuestion, TsukuyomiTestSession } from './tsukuyomiService';

export type QuestNodeType = 'lesson' | 'checkpoint' | 'revision_gate' | 'boss';

export type QuestCategory =
  | 'Daily Quest'
  | 'Weekly Quest'
  | 'Subject Quest'
  | 'Chapter Quest'
  | 'Revision Quest'
  | 'Coding Quest'
  | 'Robotics Quest'
  | 'Science Quest';

export interface QuestNodeView {
  id: string;
  worldId: string;
  order: number;
  type: QuestNodeType;
  title: string;
  subject: string;
  chapter: string;
  conceptExplanation: string;
  interactiveExample: string;
  quizQuestion: string;
  quizOptions: string[];
  quizAnswer: string;
  xpReward: number;
  coinReward: number;
  linkedModule: 'curriculum' | 'scrolls' | 'training-ground' | 'tsukuyomi' | 'shinobi-missions';
  unlocked: boolean;
  completed: boolean;
}

export interface QuestWorldView {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  accentColor: string;
  learningObjective: string;
  badgeReward: string;
  collectibleReward: string;
  unlocked: boolean;
  completedCount: number;
  progressPercent: number;
  nodes: QuestNodeView[];
}

export interface QuestMissionProgress {
  id: string;
  category: QuestCategory;
  title: string;
  objective: string;
  targetCount: number;
  xpReward: number;
  coinReward: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface GearItemView {
  id: string;
  name: string;
  description: string;
  unlockWorldId: string;
  unlocked: boolean;
  equipped: boolean;
}

export interface QuestProgressSummary {
  xp: number;
  coins: number;
  level: number;
  shinobiRank: string;
  worldsUnlocked: number;
  totalWorlds: number;
  lessonsCompleted: number;
  totalNodes: number;
  achievements: string[];
  badges: string[];
  collectibles: string[];
  equippedGear: string;
  difficultTopics: string[];
  recommendedNextNode: QuestNodeView;
  subjectMastery: { subject: string; completed: number; total: number; percent: number }[];
}

export interface ShinobiQuestWorkspace {
  worlds: QuestWorldView[];
  quests: QuestMissionProgress[];
  gearCatalog: GearItemView[];
  progress: QuestProgressSummary;
  companionMessage: string;
}

export const shinobiQuestService = {
  getWorkspace: (): Promise<ShinobiQuestWorkspace> =>
    apiRequest<ShinobiQuestWorkspace>('/quest/workspace'),

  completeNode: (
    nodeId: string,
    answer?: string
  ): Promise<{
    completed: boolean;
    xpAwardedNow: number;
    coinsAwardedNow: number;
    unlockedNextWorld: string | null;
  }> =>
    apiRequest(`/quest/nodes/${nodeId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    }),

  launchBoss: (
    nodeId: string
  ): Promise<{ test: TsukuyomiTestSession; questions: ExamQuestion[] }> =>
    apiRequest(`/quest/nodes/${nodeId}/boss/launch`, {
      method: 'POST',
    }),

  verifyBoss: (
    nodeId: string,
    testId: string
  ): Promise<{
    completed: boolean;
    scorePercent: number;
    xpAwardedNow: number;
    coinsAwardedNow: number;
    unlockedNextWorld: string | null;
  }> =>
    apiRequest(`/quest/nodes/${nodeId}/boss/verify`, {
      method: 'POST',
      body: JSON.stringify({ testId }),
    }),

  claimQuest: (
    questId: string
  ): Promise<{ xpAwarded: number; coinsAwarded: number }> =>
    apiRequest(`/quest/quests/${questId}/claim`, {
      method: 'POST',
    }),

  equipGear: (itemId: string): Promise<{ equippedGear: string }> =>
    apiRequest('/quest/gear/equip', {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    }),
};
