import { apiRequest } from './client';

export type DateRangeOption = '7d' | '30d' | '90d';
export type ReportType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'subject'
  | 'exam_prep'
  | 'achievements';

export interface PersonalLearningGoal {
  id: string;
  ownerKey: string;
  title: string;
  subject: string;
  category: string;
  targetCount: number;
  currentProgress: number;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LearningReportRecord {
  id: string;
  reportType: ReportType;
  title: string;
  contentText: string;
  createdAt: string;
}

export interface SubjectMasteryDetail {
  subject: string;
  masteryPercent: number;
  completedChapters: string[];
  strongTopics: string[];
  topicsNeedingRevision: string[];
  topicsInProgress: string[];
  recentAccuracyPercent: number | null;
  calculationBasis: string;
}

export interface RinneganWorkspace {
  summary: {
    overallProgressPercent: number;
    totalXp: number;
    level: number;
    shinobiRank: string;
    currentStreak: number;
    missionsCompleted: number;
    questLessonsCompleted: number;
    lessonsCompleted?: number;
    chaptersCompleted?: number;
    totalLearningMinutes?: number;
    dailyProgressCount?: number;
    weeklyProgressCount?: number;
    codingRuns: number;
    roboticsRuns: number;
    labRunsTotal: number;
    revisionMasteryPercent: number;
    achievementsUnlocked: number;
    totalAchievements: number;
    quizAverageAccuracy: number;
    goalCompletion?: {
      total: number;
      completed: number;
      percent: number;
    };
  };
  modulePerformance: { module: string; metric: string; activeCount: number }[];
  subjectMastery: SubjectMasteryDetail[];
  trends: {
    range: DateRangeOption;
    xpTrend: { date: string; xp: number }[];
    learningTimeTrend?: { date: string; minutes: number }[];
    monthlyXpTrend?: { month: string; xp: number }[];
    quizAccuracyTrend: { label: string; accuracyPercent: number }[];
    metricFormulaNote: string;
  };
  examReadiness: {
    examId: string;
    examName: string;
    syllabusCompletionPercent: number;
    daysRemaining: number | null;
    mockCount: number;
    averageMockAccuracy: number;
    weakAreas: string[];
    note: string;
  }[];
  recommendations: {
    id: string;
    title: string;
    subject: string;
    reason: string;
    targetModule: string;
  }[];
  goals: PersonalLearningGoal[];
  privacy: {
    analyticsPrivate: boolean;
    aiAnalysisEnabled: boolean;
  };
  reports: LearningReportRecord[];
}

const CACHE_TTL_MS = 15_000;
const workspaceCache = new Map<DateRangeOption, { data: RinneganWorkspace; cachedAt: number }>();

export const rinneganService = {
  getWorkspace: async (range: DateRangeOption = '30d', forceRefresh = false): Promise<RinneganWorkspace> => {
    const cached = workspaceCache.get(range);
    if (!forceRefresh && cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      return cached.data;
    }
    const data = await apiRequest<RinneganWorkspace>(`/rinnegan/workspace?range=${range}`);
    workspaceCache.set(range, { data, cachedAt: Date.now() });
    return data;
  },

  invalidateCache: () => {
    workspaceCache.clear();
  },

  createGoal: async (payload: {
    title: string;
    subject?: string;
    category?: string;
    targetCount?: number;
  }): Promise<{ goal: PersonalLearningGoal }> => {
    const res = await apiRequest<{ goal: PersonalLearningGoal }>('/rinnegan/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    workspaceCache.clear();
    return res;
  },

  incrementGoal: async (id: string): Promise<{ goal: PersonalLearningGoal }> => {
    const res = await apiRequest<{ goal: PersonalLearningGoal }>(`/rinnegan/goals/${id}/progress`, { method: 'POST' });
    workspaceCache.clear();
    return res;
  },

  updatePrivacy: async (payload: {
    analyticsPrivate?: boolean;
    aiAnalysisEnabled?: boolean;
  }) => {
    const res = await apiRequest('/rinnegan/privacy', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    workspaceCache.clear();
    return res;
  },

  generateReport: async (
    reportType: ReportType,
    subjectFilter?: string
  ): Promise<{ report: LearningReportRecord }> => {
    const res = await apiRequest<{ report: LearningReportRecord }>('/rinnegan/reports/generate', {
      method: 'POST',
      body: JSON.stringify({ reportType, subjectFilter }),
    });
    workspaceCache.clear();
    return res;
  },

  runAiAnalysis: (question?: string): Promise<{ analysis: string }> =>
    apiRequest('/rinnegan/ai-analyst', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
};
