import { apiRequest } from '@/services/api/client';
import type { OnboardingData } from '@/services/auth/onboardingService';

export interface DashboardStudent {
  fullName: string;
  displayName?: string;
  username: string;
  shinobiRank: string;
  xp: number;
  level: number;
  xpForNextLevel: number;
  learningStreak: number;
  overallProgress: number;
}

export interface DashboardMission {
  id: string;
  title: string;
  tasksCompleted: number;
  totalTasks: number;
  progressPercent: number;
  remainingTasks: number;
  xpReward: number;
  rewardClaimed: boolean;
}

export interface DashboardLesson {
  id: string;
  subject: string;
  chapterTitle: string;
  progressPercent: number;
  lastOpenedAt: string;
}

export interface DashboardPayload {
  student: DashboardStudent;
  onboarding: OnboardingData | null;
  dailyMission: DashboardMission;
  recentLessons: DashboardLesson[];
  notificationsCount: number;
}

export const dashboardService = {
  getDashboard(): Promise<DashboardPayload> {
    return apiRequest<DashboardPayload>('/dashboard');
  },
};
