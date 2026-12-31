import { create } from 'zustand';

import {
  dashboardService,
  type DashboardLesson,
  type DashboardMission,
} from '@/services/api/dashboardService';
import {
  onboardingService,
  type OnboardingData,
} from '@/services/auth/onboardingService';

interface StudentProfile {
  fullName: string;
  displayName: string;
  username: string;
  shinobiRank: string;
  xp: number;
  level: number;
  xpForNextLevel: number;
  learningStreak: number;
  overallProgress: number;
  photoURL?: string | null;
  classGrade?: string;
  schoolName?: string;
  educationBoard?: string;
  country?: string;
  preferredLanguage?: string;
  favouriteSubjects?: string[];
  learningGoals?: string[];
}

export interface SavedExplanation {
  id: string;
  title: string;
  content: string;
  mode: string;
  savedAt: string;
}

interface AppState {
  hasEnteredAcademy: boolean;
  onboardingCompleted: boolean;
  student: StudentProfile;
  onboarding: OnboardingData | null;
  dailyMission: DashboardMission;
  recentLessons: DashboardLesson[];
  notificationsCount: number;
  dashboardLoading: boolean;
  dashboardError: string | null;
  savedExplanations: SavedExplanation[];
  setHasEnteredAcademy: (entered: boolean) => void;
  saveOnboarding: (data: OnboardingData) => Promise<void>;
  fetchDashboard: () => Promise<void>;
  saveExplanation: (item: Omit<SavedExplanation, 'id' | 'savedAt'>) => void;
  removeSavedExplanation: (id: string) => void;
  clearProtectedSessionState: () => void;
}

const DEFAULT_MISSION: DashboardMission = {
  id: 'daily-default',
  title: 'Complete 3 Focused Study Tasks',
  tasksCompleted: 0,
  totalTasks: 3,
  progressPercent: 0,
  remainingTasks: 3,
  xpReward: 150,
  rewardClaimed: false,
};

export const useAppStore = create<AppState>((set) => ({
  hasEnteredAcademy: true,
  onboardingCompleted: false,
  student: {
    fullName: 'Shinobi Student',
    displayName: 'Shinobi Student',
    username: 'shinobi',
    shinobiRank: 'Academy Student',
    xp: 0,
    level: 1,
    xpForNextLevel: 500,
    learningStreak: 0,
    overallProgress: 0,
  },
  onboarding: null,
  dailyMission: DEFAULT_MISSION,
  recentLessons: [],
  notificationsCount: 0,
  dashboardLoading: false,
  dashboardError: null,
  savedExplanations: [],

  setHasEnteredAcademy: (entered) => set({ hasEnteredAcademy: entered }),

  saveOnboarding: async (data) => {
    try {
      const res = await onboardingService.saveOnboarding(data);
      set({
        onboarding: res.onboarding ?? data,
        onboardingCompleted: true,
      });
    } catch {
      set({
        onboarding: data,
        onboardingCompleted: true,
      });
    }
  },

  fetchDashboard: async () => {
    set({ dashboardLoading: true, dashboardError: null });
    try {
      const data = await dashboardService.getDashboard();
      set({
        student: {
          ...data.student,
          displayName: data.student.displayName || data.student.fullName,
        },
        onboarding: data.onboarding ?? null,
        onboardingCompleted: Boolean(data.onboarding),
        dailyMission: data.dailyMission,
        recentLessons: data.recentLessons,
        notificationsCount: data.notificationsCount,
        dashboardLoading: false,
      });
    } catch {
      // Keep honest current state without inventing fake progress
      set({ dashboardLoading: false });
    }
  },

  saveExplanation: (item) =>
    set((state) => ({
      savedExplanations: [
        {
          ...item,
          id: `saved-${Date.now()}`,
          savedAt: new Date().toISOString(),
        },
        ...state.savedExplanations,
      ],
    })),

  removeSavedExplanation: (id) =>
    set((state) => ({
      savedExplanations: state.savedExplanations.filter((item) => item.id !== id),
    })),

  clearProtectedSessionState: () =>
    set({
      onboardingCompleted: false,
      onboarding: null,
      recentLessons: [],
      notificationsCount: 0,
      savedExplanations: [],
      dashboardError: null,
      student: {
        fullName: 'Shinobi Student',
        displayName: 'Shinobi Student',
        username: 'shinobi',
        shinobiRank: 'Academy Student',
        xp: 0,
        level: 1,
        xpForNextLevel: 500,
        learningStreak: 0,
        overallProgress: 0,
      },
    }),
}));
