import { apiRequest } from './client';
import type { ExamQuestion, TestHistorySummary, TsukuyomiTestSession } from './tsukuyomiService';

export type ExamCategory =
  | 'Engineering'
  | 'Medical'
  | 'University Admissions'
  | 'Olympiads'
  | 'Government & Other Exams';

export interface ExamSyllabusTopic {
  id: string;
  name: string;
  importantConcepts: string[];
  recommendedResource: string;
}

export interface ExamSyllabusChapter {
  chapter: string;
  topics: ExamSyllabusTopic[];
}

export interface ExamSubjectSyllabus {
  subject: string;
  chapters: ExamSyllabusChapter[];
}

export interface EntranceExamInfo {
  id: string;
  name: string;
  shortName: string;
  category: ExamCategory;
  overview: string;
  eligibility: string;
  examPattern: string;
  subjects: string[];
  markingScheme: string;
  duration: string;
  applicationInfo: string;
  officialWebsite: string;
  officialSource: string;
  importantDatesNote: string;
  lastVerifiedDate: string;
  verificationStatus: 'verified' | 'verify_on_official_portal';
  syllabus: ExamSubjectSyllabus[];
}

export interface PreviousYearQuestion {
  id: string;
  examId: string;
  examName: string;
  year: number;
  subject: string;
  chapter: string;
  topic: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  source: string;
  licence: string;
}

export interface HokageRoadmapTask {
  title: string;
  subject: string;
  durationMinutes: number;
}

export interface HokageRoadmap {
  id: string;
  ownerKey: string;
  examId: string;
  examName: string;
  grade: string;
  availableHoursPerWeek: number;
  targetDate: string;
  roadmapText: string;
  tasks: HokageRoadmapTask[];
  createdAt: string;
}

export interface ExamTrackerEntry {
  examId: string;
  examName: string;
  targetDate: string;
  daysRemaining: number | null;
  syllabusProgress: { completed: number; total: number; percent: number };
  officialWebsite: string;
  lastVerifiedDate: string;
  verificationStatus: 'verified' | 'verify_on_official_portal';
}

export interface ExamNotificationItem {
  id: string;
  examName: string;
  message: string;
  source: string;
  officialWebsite: string;
  lastVerifiedDate: string;
}

export interface HokageWorkspace {
  categories: ExamCategory[];
  exams: EntranceExamInfo[];
  targetExamIds: string[];
  customExamDates: Record<string, string>;
  completedSyllabusTopics: string[];
  syllabusProgressByExam: Record<string, { completed: number; total: number; percent: number }>;
  examTracker: ExamTrackerEntry[];
  pyqBank: PreviousYearQuestion[];
  roadmaps: HokageRoadmap[];
  mockHistory: TestHistorySummary[];
  difficultTopics: string[];
  notifications: ExamNotificationItem[];
}

export const hokageExamService = {
  getWorkspace: (): Promise<HokageWorkspace> =>
    apiRequest<HokageWorkspace>('/hokage/workspace'),

  toggleTargetExam: (examId: string): Promise<{ targetExamIds: string[] }> =>
    apiRequest<{ targetExamIds: string[] }>('/hokage/target-exams/toggle', {
      method: 'POST',
      body: JSON.stringify({ examId }),
    }),

  setExamDate: (examId: string, examDate: string): Promise<{ customExamDates: Record<string, string> }> =>
    apiRequest<{ customExamDates: Record<string, string> }>('/hokage/target-exams/date', {
      method: 'PUT',
      body: JSON.stringify({ examId, examDate }),
    }),

  toggleSyllabusTopic: (topicId: string): Promise<{ completedSyllabusTopics: string[] }> =>
    apiRequest<{ completedSyllabusTopics: string[] }>('/hokage/syllabus/toggle', {
      method: 'POST',
      body: JSON.stringify({ topicId }),
    }),

  generateRoadmap: (payload: {
    examId: string;
    grade: string;
    availableHoursPerWeek: number;
    targetDate?: string;
  }): Promise<{ roadmap: HokageRoadmap }> =>
    apiRequest<{ roadmap: HokageRoadmap }>('/hokage/roadmaps/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  launchMockTest: (payload: {
    examId: string;
    testType: 'subject' | 'chapter' | 'full_mock' | 'pyq';
    subject?: string;
    chapter?: string;
  }): Promise<{ test: TsukuyomiTestSession; questions: ExamQuestion[] }> =>
    apiRequest<{ test: TsukuyomiTestSession; questions: ExamQuestion[] }>(
      '/hokage/mock-tests/launch',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  askCoach: (payload: {
    examId: string;
    coachMode:
      | 'concepts'
      | 'mistakes'
      | 'weak_chapters'
      | 'revision_schedule'
      | 'progress_report';
    customQuestion?: string;
  }): Promise<{ response: string }> =>
    apiRequest<{ response: string }>('/hokage/coach', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
