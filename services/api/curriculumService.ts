import { apiRequest } from '@/services/api/client';

export type VerificationStatus = 'verified' | 'pending_verification';

export interface GradeSummary {
  grade: string;
  description: string;
  verifiedTopicsCount: number;
  completedCount: number;
  progressPercent: number;
  verificationStatus: VerificationStatus;
}

export interface SubjectSummary {
  subject: string;
  verifiedTopicsCount: number;
  completedCount: number;
  progressPercent: number;
  verificationStatus: VerificationStatus;
}

export interface CurriculumTopic {
  id: string;
  grade: string;
  board: string;
  academicYear: string;
  subject: string;
  chapter: string;
  topic: string;
  subtopics: string[];
  learningObjectives: string[];
  importantConcepts: string[];
  keyDefinitions: string[];
  formulas: string[];
  simpleExplanation: string;
  detailedExplanation: string;
  examples: string[];
  visualSummary: string;
  practiceQuestions: { question: string; answer: string }[];
  revisionSummary: string;
  source: string;
  verificationStatus: VerificationStatus;
  completed: boolean;
}

export interface ChapterGroup {
  chapter: string;
  topics: CurriculumTopic[];
}

export const curriculumService = {
  getGrades(): Promise<{ grades: GradeSummary[]; boards: string[] }> {
    return apiRequest('/curriculum/grades');
  },

  getSubjects(
    grade: string,
    board: string
  ): Promise<{ grade: string; board: string; subjects: SubjectSummary[] }> {
    return apiRequest(
      `/curriculum/subjects?grade=${encodeURIComponent(grade)}&board=${encodeURIComponent(board)}`
    );
  },

  getChapters(
    grade: string,
    board: string,
    subject: string
  ): Promise<{
    grade: string;
    board: string;
    subject: string;
    verificationStatus: VerificationStatus;
    chapters: ChapterGroup[];
  }> {
    return apiRequest(
      `/curriculum/chapters?grade=${encodeURIComponent(grade)}&board=${encodeURIComponent(board)}&subject=${encodeURIComponent(subject)}`
    );
  },

  getTopic(id: string): Promise<{ topic: CurriculumTopic }> {
    return apiRequest(`/curriculum/topics/${encodeURIComponent(id)}`);
  },

  toggleComplete(id: string): Promise<{ topicId: string; completed: boolean }> {
    return apiRequest(`/curriculum/topics/${encodeURIComponent(id)}/complete`, {
      method: 'POST',
    });
  },
};
