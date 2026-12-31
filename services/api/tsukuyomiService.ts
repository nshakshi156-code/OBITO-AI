import { apiRequest } from './client';

export type QuestionType =
  | 'mcq'
  | 'multiple_select'
  | 'true_false'
  | 'fill_blank'
  | 'match'
  | 'assertion_reason'
  | 'numerical'
  | 'passage'
  | 'image_based';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type TestCategory =
  | 'quick_practice'
  | 'chapter'
  | 'subject'
  | 'mock'
  | 'pyq'
  | 'daily_challenge'
  | 'custom';
export type ExamMode = 'practice' | 'exam' | 'revision' | 'adaptive';

export type AnswerValue = string | string[] | number | Record<string, string>;

export interface ExamQuestion {
  id: string;
  grade: string;
  board: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  prompt: string;
  passage?: string;
  imageDiagramKey?: 'right_triangle' | 'ray_optics' | 'plant_cell';
  imageCaption?: string;
  options?: string[];
  matchPairs?: { left: string; right: string }[];
  source: string;
  isPreviousYear?: boolean;
  verificationStatus: 'verified' | 'pending_verification';
}

export interface TsukuyomiTestSession {
  id: string;
  ownerKey: string;
  title: string;
  category: TestCategory;
  mode: ExamMode;
  grade: string;
  board: string;
  subject: string;
  chapter: string;
  difficulty: QuestionDifficulty | 'mixed';
  timeLimitMinutes: number;
  questionIds: string[];
  answers: Record<string, AnswerValue>;
  markedForReview: string[];
  status: 'in_progress' | 'submitted';
  elapsedSeconds: number;
  score: number;
  maxScore: number;
  xpAwarded: boolean;
  xpEarned: number;
  startedAt: string;
  submittedAt: string | null;
  updatedAt: string;
}

export interface BreakdownStat {
  label: string;
  correct: number;
  total: number;
  accuracyPercent: number;
}

export interface QuestionResultDetail {
  questionId: string;
  prompt: string;
  questionType: QuestionType;
  subject: string;
  topic: string;
  difficulty: QuestionDifficulty;
  userAnswer: AnswerValue | null;
  correctAnswer: AnswerValue;
  isCorrect: boolean;
  isUnanswered: boolean;
  explanation: string;
}

export interface TestAnalyticsReport {
  testId: string;
  title: string;
  mode: ExamMode;
  totalScore: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercent: number;
  timeTakenSeconds: number;
  xpEarned: number;
  subjectBreakdown: BreakdownStat[];
  topicBreakdown: BreakdownStat[];
  difficultyBreakdown: BreakdownStat[];
  questionResults: QuestionResultDetail[];
}

export interface TestHistorySummary {
  id: string;
  title: string;
  category: TestCategory;
  mode: ExamMode;
  subject: string;
  score: number;
  maxScore: number;
  accuracyPercent: number;
  xpEarned: number;
  submittedAt: string | null;
}

export interface TsukuyomiWorkspace {
  inProgressTests: TsukuyomiTestSession[];
  testHistory: TestHistorySummary[];
  stats: {
    totalXp: number;
    bestScorePercent: number;
    achievements: string[];
    difficultTopics: string[];
    dailyChallengeCompletedToday: boolean;
  };
  questionBankSummary: {
    totalQuestions: number;
    previousYearCount: number;
    subjects: string[];
    grades: string[];
    chaptersBySubject: Record<string, string[]>;
  };
}

export interface CreateTestPayload {
  title?: string;
  category: TestCategory;
  mode: ExamMode;
  grade?: string;
  board?: string;
  subject?: string;
  chapter?: string;
  difficulty?: QuestionDifficulty | 'mixed';
  questionTypes?: QuestionType[];
  questionCount?: number;
  timeLimitMinutes?: number;
  includeAiQuestions?: boolean;
}

export interface InstantFeedback {
  questionId: string;
  isCorrect: boolean;
  correctAnswer: AnswerValue;
  explanation: string;
}

export const tsukuyomiService = {
  getWorkspace: (): Promise<TsukuyomiWorkspace> =>
    apiRequest<TsukuyomiWorkspace>('/tsukuyomi/workspace'),

  listQuestions: (params?: Record<string, string>): Promise<{ questions: ExamQuestion[] }> => {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return apiRequest<{ questions: ExamQuestion[] }>(`/tsukuyomi/questions${qs}`);
  },

  createTest: (
    payload: CreateTestPayload
  ): Promise<{ test: TsukuyomiTestSession; questions: ExamQuestion[] }> =>
    apiRequest<{ test: TsukuyomiTestSession; questions: ExamQuestion[] }>('/tsukuyomi/tests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTest: (
    id: string
  ): Promise<{
    test: TsukuyomiTestSession;
    questions: ExamQuestion[];
    report: TestAnalyticsReport | null;
  }> =>
    apiRequest<{
      test: TsukuyomiTestSession;
      questions: ExamQuestion[];
      report: TestAnalyticsReport | null;
    }>(`/tsukuyomi/tests/${id}`),

  saveProgress: (
    id: string,
    payload: {
      answers?: Record<string, AnswerValue>;
      markedForReview?: string[];
      elapsedSeconds?: number;
      checkQuestionId?: string;
    }
  ): Promise<{
    test: TsukuyomiTestSession;
    instantFeedback: InstantFeedback | null;
    adaptiveHint: string | null;
  }> =>
    apiRequest<{
      test: TsukuyomiTestSession;
      instantFeedback: InstantFeedback | null;
      adaptiveHint: string | null;
    }>(`/tsukuyomi/tests/${id}/progress`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  submitTest: (
    id: string,
    payload: {
      answers?: Record<string, AnswerValue>;
      markedForReview?: string[];
      elapsedSeconds?: number;
    }
  ): Promise<{
    test: TsukuyomiTestSession;
    report: TestAnalyticsReport;
    newAchievements: string[];
  }> =>
    apiRequest<{
      test: TsukuyomiTestSession;
      report: TestAnalyticsReport;
      newAchievements: string[];
    }>(`/tsukuyomi/tests/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeTest: (
    id: string
  ): Promise<{ analysis: string; recommendedTopics: string[] }> =>
    apiRequest<{ analysis: string; recommendedTopics: string[] }>(
      `/tsukuyomi/tests/${id}/analyze`,
      { method: 'POST' }
    ),
};
