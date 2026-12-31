import { aiService } from '@/services/api/aiService';
import { apiRequest } from '@/services/api/client';
import {
  curriculumService,
  type ChapterGroup,
  type SubjectSummary,
} from '@/services/api/curriculumService';
import { firestoreService } from '@/services/firebase/firestoreService';

import type {
  FocusCheckpointQuestion,
  FocusCheckpointResult,
  FocusGuardIntegrationContracts,
  StudySessionPlan,
} from '../types';
import {
  buildLessonGroundedFallbackQuestions,
  CHUNIN_DESIGN_SEQUENCE,
  CHUNIN_TIER_SEQUENCE,
  shuffleOptions,
  validateChuninQuestion,
} from '../utils/chuninExamEngine';

export interface RinneganStudyMetrics {
  totalStudySeconds: number;
  completedSessions: number;
  subjectSeconds: Record<string, number>;
  lessonSeconds: Record<string, number>;
}

const reportedAnalyticsSessionIds = new Set<string>();

export async function fetchCurriculumSubjects(
  grade: string,
  board: string
): Promise<SubjectSummary[]> {
  const res = await curriculumService.getSubjects(grade, board);
  return res.subjects ?? [];
}

export async function fetchCurriculumChapters(
  grade: string,
  board: string,
  subject: string
): Promise<ChapterGroup[]> {
  const res = await curriculumService.getChapters(grade, board, subject);
  return res.chapters ?? [];
}

export async function persistFocusSession(
  uid: string | null,
  session: StudySessionPlan,
  history: StudySessionPlan[]
): Promise<{ persistedTo: 'firestore' | 'backend' | 'session_memory' }> {
  const payload = {
    lastSession: session,
    history: history.slice(0, 30),
    updatedAt: new Date().toISOString(),
  };

  if (uid && firestoreService.isReady()) {
    await firestoreService.setUserDoc('learningProgress', `focus_guard_${uid}`, uid, payload);
    return { persistedTo: 'firestore' };
  }

  try {
    await apiRequest('/central/modules/focus-guard/state', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return { persistedTo: 'backend' };
  } catch {
    // Graceful fallback when unauthenticated or offline
    return { persistedTo: 'session_memory' };
  }
}

export async function loadFocusHistory(uid: string | null): Promise<StudySessionPlan[]> {
  if (uid && firestoreService.isReady()) {
    const doc = (await firestoreService.getUserDoc('learningProgress', `focus_guard_${uid}`)) as {
      history?: unknown;
    } | null;
    if (doc && Array.isArray(doc.history)) {
      return doc.history as StudySessionPlan[];
    }
  }

  try {
    const res = await apiRequest<{ state: { history?: StudySessionPlan[] } | null }>(
      '/central/modules/focus-guard/state'
    );
    if (res.state && Array.isArray(res.state.history)) {
      return res.state.history;
    }
  } catch {
    // Unauthenticated/offline: return empty history cleanly without fake data
  }

  return [];
}

export function aggregateRinneganStudyMetrics(history: StudySessionPlan[]): RinneganStudyMetrics {
  const subjectSeconds: Record<string, number> = {};
  const lessonSeconds: Record<string, number> = {};
  let totalStudySeconds = 0;
  let completedSessions = 0;

  for (const s of history) {
    totalStudySeconds += s.accumulatedSeconds;
    if (s.status === 'completed') {
      completedSessions++;
    }
    subjectSeconds[s.subjectName] = (subjectSeconds[s.subjectName] ?? 0) + s.accumulatedSeconds;
    lessonSeconds[s.lessonTitle] = (lessonSeconds[s.lessonTitle] ?? 0) + s.accumulatedSeconds;
  }

  return {
    totalStudySeconds,
    completedSessions,
    subjectSeconds,
    lessonSeconds,
  };
}

export const focusGuardIntegrationPlan: FocusGuardIntegrationContracts = {
  async fetchLessonContext(subjectId: string, lessonId: string) {
    return {
      subjectName: subjectId,
      chapterTitle: 'Selected Chapter',
      lessonTitle: lessonId,
    };
  },

  async generateCheckpointQuestions(_params: {
    subjectName: string;
    lessonTitle: string;
    count: 10;
  }): Promise<FocusCheckpointQuestion[]> {
    // Phase 4: AI Checkpoint runner
    return [];
  },

  async reportStudyAnalytics(session: StudySessionPlan, _checkpoint?: FocusCheckpointResult) {
    if (session.analyticsSynced || reportedAnalyticsSessionIds.has(session.id)) {
      return; // Prevent duplicate analytics events
    }
    reportedAnalyticsSessionIds.add(session.id);

    try {
      await apiRequest('/central/modules/rinnegan/state', {
        method: 'PUT',
        body: JSON.stringify({
          lastFocusSessionId: session.id,
          subjectName: session.subjectName,
          lessonTitle: session.lessonTitle,
          studySeconds: session.accumulatedSeconds,
          status: session.status,
          syncedAt: new Date().toISOString(),
        }),
      });
    } catch {
      // Safe no-op when offline or unauthenticated
    }
  },

  async claimOptionalMissionReward(_sessionId: string, _uid: string) {
    // Optional Shinobi Missions reward integration
  },
};

export async function generateChuninExamQuestions(params: {
  subjectName: string;
  chapterTitle: string;
  lessonTitle: string;
}): Promise<{ questions: FocusCheckpointQuestion[]; source: 'sharingan_ai' | 'structured_fallback' }> {
  const fallback = buildLessonGroundedFallbackQuestions(params);

  try {
    const prompt = [
      `Generate exactly 10 challenging SHINOBI CHUNIN EXAM questions strictly about:`,
      `Subject: ${params.subjectName}`,
      `Chapter: ${params.chapterTitle}`,
      `Lesson: ${params.lessonTitle}`,
      `Distribution: 2 conceptual, 3 multi_step, 3 application, 2 tricky_distractor.`,
      `Return ONLY a JSON array of 10 objects with keys: type ("mcq"|"short_answer"|"assertion_reason"|"incorrect_statement"|"scenario"), difficultyTier, designTag, prompt, options (4 strings for non-short_answer), correctAnswer, keywords (array of strings for short_answer), explanation, topicTag.`,
    ].join('\n');

    const res = await aiService.sendChat({
      message: prompt,
      mode: 'exam',
      language: 'English',
      subject: params.subjectName,
      tool: 'practice_questions',
    });

    const jsonMatch = res.reply.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as Array<Partial<FocusCheckpointQuestion>>;
      const seenPrompts = new Set<string>();
      const valid: FocusCheckpointQuestion[] = [];

      for (let i = 0; i < parsed.length && valid.length < 10; i++) {
        const item = parsed[i];
        const candidate: Partial<FocusCheckpointQuestion> = {
          ...item,
          id: `chunin_ai_${valid.length + 1}`,
          difficultyTier: item.difficultyTier ?? CHUNIN_TIER_SEQUENCE[valid.length],
          designTag: item.designTag ?? CHUNIN_DESIGN_SEQUENCE[valid.length],
          options: item.options ? shuffleOptions(item.options) : undefined,
        };
        if (
          validateChuninQuestion(candidate) &&
          !seenPrompts.has(candidate.prompt.toLowerCase())
        ) {
          seenPrompts.add(candidate.prompt.toLowerCase());
          valid.push(candidate);
        }
      }

      if (valid.length === 10) {
        return { questions: valid, source: 'sharingan_ai' };
      }
    }
  } catch {
    // Fall back cleanly to lesson-grounded Chunin reasoning questions
  }

  return { questions: fallback, source: 'structured_fallback' };
}

export interface BackendBreakUnlockResponse {
  breakUnlocked: boolean;
  sessionId?: string;
  unlockedBreakMinutes?: number;
  accuracyPercent?: number;
  unlockToken?: string;
  expiresAt?: string;
  message?: string;
}

export async function verifyBreakUnlockWithBackend(params: {
  sessionId: string;
  plannedBreakMinutes: number;
  questionsCount: number;
  answeredCount: number;
  earnedPoints: number;
  maxPoints: number;
  accessibilityAccommodationUsed?: boolean;
}): Promise<BackendBreakUnlockResponse> {
  return apiRequest<BackendBreakUnlockResponse>('/central/focus-guard/verify-break-unlock', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
