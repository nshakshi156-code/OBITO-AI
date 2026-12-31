export type FocusSessionStatus =
  | 'idle'
  | 'active'
  | 'paused'
  | 'checkpoint_pending'
  | 'break_unlocked'
  | 'completed'
  | 'ended_early';

export type FocusQuestionType =
  | 'mcq'
  | 'short_answer'
  | 'assertion_reason'
  | 'incorrect_statement'
  | 'scenario';

export type ChuninDifficultyTier =
  | 'conceptual'
  | 'multi_step'
  | 'application'
  | 'tricky_distractor';

export type ChuninQuestionDesignTag =
  | 'conceptual_trap'
  | 'multi_step'
  | 'assertion_reason'
  | 'find_incorrect'
  | 'real_world_scenario'
  | 'cross_concept'
  | 'hidden_assumption'
  | 'plausible_distractors';

export interface DistractingAppSelection {
  packageName: string;
  appName: string;
  category: 'social' | 'video' | 'gaming' | 'entertainment' | 'other';
  selected: boolean;
}

export interface StudySessionPlan {
  id: string;
  uid: string | null;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  lessonId: string;
  lessonTitle: string;
  studyDurationMinutes: number;
  plannedBreakMinutes: number;
  selectedApps: DistractingAppSelection[];
  status: FocusSessionStatus;
  startedAt: string | null;
  endedAt: string | null;
  accumulatedSeconds: number;
  activeSegmentStartedAtMs: number | null;
  analyticsSynced: boolean;
  emergencyBypassUsed: boolean;
}

export interface FocusCheckpointQuestion {
  id: string;
  type: FocusQuestionType;
  difficultyTier: ChuninDifficultyTier;
  designTag: ChuninQuestionDesignTag;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  keywords?: string[];
  explanation: string;
  topicTag: string;
}

export interface ChuninQuestionEvaluation {
  questionId: string;
  topicTag: string;
  difficultyTier: ChuninDifficultyTier;
  userAnswer: string;
  correctAnswer: string;
  pointsEarned: number;
  maxPoints: number;
  isCorrect: boolean;
  isPartialCredit: boolean;
  explanation: string;
}

export interface FocusCheckpointResult {
  sessionId: string;
  totalQuestions: 10;
  answeredCount: number;
  correctCount: number;
  earnedPoints: number;
  maxPoints: number;
  accuracyPercent: number;
  passed: boolean;
  breakUnlocked: boolean;
  strongTopics: string[];
  weakTopics: string[];
  revisionRecommendations: string[];
  breakdown: ChuninQuestionEvaluation[];
  completedAt: string;
}

export interface AndroidUsagePermissionState {
  platform: 'android' | 'ios' | 'web';
  isExpoGo: boolean;
  requiresDevBuild: boolean;
  usageStatsGranted: boolean;
  overlayPermissionGranted: boolean;
  supportsAppUsageDetection: boolean;
  supportsHardAppBlocking: boolean;
}

export interface FocusGuardIntegrationContracts {
  fetchLessonContext: (subjectId: string, lessonId: string) => Promise<{
    subjectName: string;
    chapterTitle: string;
    lessonTitle: string;
  } | null>;
  generateCheckpointQuestions: (params: {
    subjectName: string;
    lessonTitle: string;
    count: 10;
  }) => Promise<FocusCheckpointQuestion[]>;
  reportStudyAnalytics: (session: StudySessionPlan, checkpoint?: FocusCheckpointResult) => Promise<void>;
  claimOptionalMissionReward: (sessionId: string, uid: string) => Promise<void>;
}
