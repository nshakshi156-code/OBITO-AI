import { apiRequest } from './client';

export type LeaderboardCategory =
  | 'weekly_learning'
  | 'monthly_achievement'
  | 'subject_mastery'
  | 'quiz_performance'
  | 'coding_challenge'
  | 'robotics_challenge'
  | 'personal_improvement'
  | 'personal_best';

export type ChallengeCategory =
  | 'Daily Knowledge'
  | 'Weekly Shinobi'
  | 'Mathematics'
  | 'Science'
  | 'Coding'
  | 'Robotics'
  | 'General Knowledge'
  | 'Subject Mastery'
  | 'Revision';

export interface LeaderboardEntryView {
  position: number;
  alias: string;
  rankBadge: string;
  score: number;
  achievementsUnlocked?: number;
  isCurrentUser: boolean;
}

export interface ShinobiChallengeView {
  id: string;
  category: ChallengeCategory;
  title: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  subject: string;
  instructions: string;
  startDate: string;
  endDate: string;
  targetCount: number;
  xpReward: number;
  coinsReward: number;
  progress: number;
  completed: boolean;
  completedAt: string | null;
}

export interface CompetitionTeamView {
  id: string;
  name: string;
  inviteCode?: string;
  memberCount: number;
  memberAliases: string[];
  groupMissionTitle: string;
  groupProgress: number;
  groupTarget: number;
  badges: string[];
  isMember: boolean;
}

export interface SeasonView {
  id: string;
  name: string;
  theme: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  badgeReward: string;
  missions: { id: string; title: string; target: number }[];
  personalProgress: { challengesCompleted: number; seasonalXp: number } | null;
}

export interface LeaderboardWorkspace {
  privacy: {
    optedIn: boolean;
    leaderboardEnabled: boolean;
    pseudonymousAlias: string;
    blockedAliases: string[];
  };
  category: LeaderboardCategory;
  entries: LeaderboardEntryView[];
  pagination?: {
    page: number;
    pageSize: number;
    totalEntries: number;
    totalPages: number;
    hasMore: boolean;
  };
  currentUserPosition: number | null;
  currentUserScore: number;
  challenges: ShinobiChallengeView[];
  personalGoals: {
    dailyTarget: number;
    dailyCompleted: number;
    weeklyTarget: number;
    weeklyCompleted: number;
    subjectGoal: string;
    encouragement: string;
  };
  teams: CompetitionTeamView[];
  seasons: SeasonView[];
  activeSeasonName: string;
}

export const leaderboardService = {
  getWorkspace: (
    category: LeaderboardCategory = 'weekly_learning',
    page = 1,
    pageSize = 10
  ): Promise<LeaderboardWorkspace> =>
    apiRequest<LeaderboardWorkspace>(
      `/leaderboards/workspace?category=${category}&page=${page}&pageSize=${pageSize}`
    ),

  updatePrivacy: (payload: { optedIn?: boolean; leaderboardEnabled?: boolean }) =>
    apiRequest('/leaderboards/privacy', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  leaveCompetition: () =>
    apiRequest('/leaderboards/leave', { method: 'POST' }),

  blockAlias: (targetAlias: string) =>
    apiRequest('/leaderboards/moderation/block', {
      method: 'POST',
      body: JSON.stringify({ targetAlias }),
    }),

  reportAlias: (targetAlias: string, reason: string) =>
    apiRequest('/leaderboards/moderation/report', {
      method: 'POST',
      body: JSON.stringify({ targetAlias, reason }),
    }),

  submitChallengeProgress: (challengeId: string, eventId: string, increment = 1) =>
    apiRequest(`/leaderboards/challenges/${challengeId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ eventId, increment }),
    }),

  createTeam: (name: string, groupMissionTitle?: string) =>
    apiRequest('/leaderboards/teams', {
      method: 'POST',
      body: JSON.stringify({ name, groupMissionTitle }),
    }),

  joinTeam: (inviteCode: string) =>
    apiRequest('/leaderboards/teams/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    }),

  contributeTeam: (teamId: string) =>
    apiRequest(`/leaderboards/teams/${teamId}/contribute`, { method: 'POST' }),
};
