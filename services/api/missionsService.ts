import { apiRequest } from './client';

export type MissionDifficulty = 'easy' | 'medium' | 'hard';
export type MissionPriority = 'low' | 'medium' | 'high';
export type MissionStatus = 'pending' | 'in_progress' | 'completed';

export interface StudyMission {
  id: string;
  ownerKey: string;
  planId: string | null;
  title: string;
  subject: string;
  chapter: string;
  topic: string;
  description: string;
  durationMinutes: number;
  difficulty: MissionDifficulty;
  priority: MissionPriority;
  dueDate: string;
  startTime: string;
  endTime: string;
  status: MissionStatus;
  xpReward: number;
  xpAwarded: boolean;
  sourceModule: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlan {
  id: string;
  ownerKey: string;
  title: string;
  grade: string;
  board: string;
  subjects: string[];
  topics: string[];
  goals: string;
  availableDailyMinutes: number;
  preferredDays: string[];
  examDates: string;
  revisionNeeds: string;
  aiSummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSessionRecord {
  id: string;
  ownerKey: string;
  missionId: string | null;
  missionTitle: string;
  durationMinutes: number;
  actualSeconds: number;
  completed: boolean;
  startedAt: string;
  endedAt: string;
}

export interface MissionPreferences {
  breakIntervalMinutes: number;
  breakDurationMinutes: number;
  dailyLimitMinutes: number;
}

export interface AdaptiveInsights {
  unfinishedCount: number;
  missedCount: number;
  difficultTopics: string[];
  masteredTopics: string[];
  recommendation: string;
}

export interface SubjectProgressItem {
  subject: string;
  completed: number;
  total: number;
  percent: number;
}

export interface ProgressOverview {
  totalXp: number;
  level: number;
  shinobiRank: string;
  missionsCompleted: number;
  totalMissions: number;
  focusSessionsCompleted: number;
  totalFocusMinutes: number;
  weeklyConsistencyDays: number;
  subjectProgress: SubjectProgressItem[];
}

export interface MissionsWorkspace {
  missions: StudyMission[];
  todayMissions: StudyMission[];
  upcomingMissions: StudyMission[];
  missedMissions: StudyMission[];
  completedMissions: StudyMission[];
  studyPlans: StudyPlan[];
  focusSessions: FocusSessionRecord[];
  preferences: MissionPreferences;
  adaptiveInsights: AdaptiveInsights;
  progressOverview: ProgressOverview;
}

export interface CreateMissionPayload {
  title: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  description?: string;
  durationMinutes?: number;
  difficulty?: MissionDifficulty;
  priority?: MissionPriority;
  dueDate?: string;
  startTime?: string;
  xpReward?: number;
  sourceModule?: string;
}

export interface GeneratePlanPayload {
  grade: string;
  board: string;
  subjects: string[];
  topics: string[];
  goals: string;
  availableDailyMinutes: number;
  preferredDays: string[];
  examDates?: string;
  revisionNeeds?: string;
}

export const missionsService = {
  getWorkspace: (): Promise<MissionsWorkspace> =>
    apiRequest<MissionsWorkspace>('/missions/workspace'),

  createMission: (payload: CreateMissionPayload): Promise<{ mission: StudyMission }> =>
    apiRequest<{ mission: StudyMission }>('/missions/missions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMission: (
    id: string,
    payload: Partial<CreateMissionPayload> & { status?: MissionStatus }
  ): Promise<{ mission: StudyMission }> =>
    apiRequest<{ mission: StudyMission }>(`/missions/missions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteMission: (id: string): Promise<{ message: string }> =>
    apiRequest<{ message: string }>(`/missions/missions/${id}`, {
      method: 'DELETE',
    }),

  completeMission: (
    id: string
  ): Promise<{ mission: StudyMission; xpAwardedNow: number; totalXp: number }> =>
    apiRequest<{ mission: StudyMission; xpAwardedNow: number; totalXp: number }>(
      `/missions/missions/${id}/complete`,
      { method: 'POST' }
    ),

  rescheduleMission: (
    id: string,
    dueDate: string,
    startTime: string
  ): Promise<{ mission: StudyMission }> =>
    apiRequest<{ mission: StudyMission }>(`/missions/missions/${id}/reschedule`, {
      method: 'POST',
      body: JSON.stringify({ dueDate, startTime }),
    }),

  generateStudyPlan: (
    payload: GeneratePlanPayload
  ): Promise<{ plan: StudyPlan; missions: StudyMission[] }> =>
    apiRequest<{ plan: StudyPlan; missions: StudyMission[] }>('/missions/plans/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  applyAdaptiveReplan: (): Promise<{
    rescheduled: StudyMission[];
    addedRevision: StudyMission | null;
  }> =>
    apiRequest<{ rescheduled: StudyMission[]; addedRevision: StudyMission | null }>(
      '/missions/adaptive/replan',
      { method: 'POST' }
    ),

  recordFocusSession: (payload: {
    missionId?: string | null;
    missionTitle: string;
    durationMinutes: number;
    actualSeconds: number;
    completed: boolean;
  }): Promise<{ session: FocusSessionRecord }> =>
    apiRequest<{ session: FocusSessionRecord }>('/missions/focus-sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePreferences: (
    payload: Partial<MissionPreferences>
  ): Promise<{ preferences: MissionPreferences }> =>
    apiRequest<{ preferences: MissionPreferences }>('/missions/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
