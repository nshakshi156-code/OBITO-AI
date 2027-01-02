import { apiRequest } from './client';

export type MasteryStage = 'exploring' | 'building' | 'practicing' | 'proficient' | 'mastered';
export type AdaptiveDifficulty = 'foundations' | 'core' | 'challenge';

export interface TopicMastery {
  topicId: string;
  subject: string;
  label: string;
  masteryScore: number;
  stage: MasteryStage;
  attempts: number;
  correctCount: number;
  recommendedDifficulty: AdaptiveDifficulty;
  unlocked: boolean;
}

export interface AdaptiveGoals {
  dailyMinutes: number;
  weeklySessionsTarget: number;
  focusSubjects: string[];
  recommendationsEnabled: boolean;
}

export interface DailyPlanLesson {
  topicId: string;
  label: string;
  subject: string;
  difficulty: AdaptiveDifficulty;
  recommendedTool: 'sharingan-ai' | 'shinobi-quest' | 'study-planner';
  reason: string;
  prerequisiteHint?: string;
}

export interface WeeklyLearningSummary {
  weeklyMinutes: number;
  weeklySessionsCompleted: number;
  weeklySessionsTarget: number;
  averageMastery: number;
  masteredCount: number;
  totalTrackedTopics: number;
  mistakeBreakdown: Record<string, number>;
  summaryMessage: string;
}

export const adaptiveLearningService = {
  getProfile() {
    return apiRequest<{
      profile: {
        assessmentCompleted: boolean;
        goals: AdaptiveGoals;
        topics: Record<string, TopicMastery>;
      };
    }>('/adaptive-learning/profile');
  },

  getDailyPlan() {
    return apiRequest<{
      recommendationsEnabled: boolean;
      dailyMinutesGoal?: number;
      lessons: DailyPlanLesson[];
      message: string;
    }>('/adaptive-learning/daily-plan');
  },

  getWeeklySummary() {
    return apiRequest<WeeklyLearningSummary>('/adaptive-learning/weekly-summary');
  },

  updatePreferences(patch: Partial<AdaptiveGoals>) {
    return apiRequest<{ goals: AdaptiveGoals }>('/adaptive-learning/preferences', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
};
