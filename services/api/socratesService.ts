import { apiRequest } from '@/services/api/client';

export type SocratesDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type SocratesMode = 'socratic' | 'direct';

export interface ReflectionReport {
  topicStudied: string;
  conceptsUnderstood: string[];
  questionsAnswered: number;
  misconceptionsIdentified: string[];
  hintsUsed: number;
  areasNeedingPractice: string[];
  suggestedNextActivity: string;
  summary: string;
}

export interface SocratesMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  hintLevel: number | null;
  mode: SocratesMode;
  createdAt: string;
}

export interface SocratesSession {
  id: string;
  grade: string;
  subject: string;
  topic: string;
  difficulty: SocratesDifficulty;
  language: string;
  objective: string;
  mode: SocratesMode;
  questionsAnswered: number;
  hintsUsed: number;
  misconceptions: string[];
  conceptsUnderstood: string[];
  status: 'active' | 'completed';
  reflectionReport: ReflectionReport | null;
  createdAt: string;
  updatedAt: string;
}

export interface SocratesStats {
  totalSessions: number;
  completedSessions: number;
  questionsAnswered: number;
  hintsUsed: number;
}

export const socratesService = {
  listSessions(): Promise<{ sessions: SocratesSession[]; stats: SocratesStats }> {
    return apiRequest<{ sessions: SocratesSession[]; stats: SocratesStats }>('/socrates/sessions');
  },

  getSession(id: string): Promise<{ session: SocratesSession; messages: SocratesMessage[] }> {
    return apiRequest<{ session: SocratesSession; messages: SocratesMessage[] }>(
      `/socrates/sessions/${id}`
    );
  },

  startSession(payload: {
    grade: string;
    subject: string;
    topic: string;
    difficulty: SocratesDifficulty;
    language: string;
    objective?: string;
  }): Promise<{ session: SocratesSession; messages: SocratesMessage[] }> {
    return apiRequest<{ session: SocratesSession; messages: SocratesMessage[] }>(
      '/socrates/sessions/start',
      { method: 'POST', body: payload, timeoutMs: 30000 }
    );
  },

  respond(
    sessionId: string,
    answer: string,
    language?: string
  ): Promise<{ session: SocratesSession; messages: SocratesMessage[]; assessment?: string }> {
    return apiRequest<{ session: SocratesSession; messages: SocratesMessage[]; assessment?: string }>(
      `/socrates/sessions/${sessionId}/respond`,
      { method: 'POST', body: { answer, language }, timeoutMs: 30000 }
    );
  },

  requestHint(
    sessionId: string,
    hintLevel: 1 | 2 | 3
  ): Promise<{ session: SocratesSession; message: SocratesMessage }> {
    return apiRequest<{ session: SocratesSession; message: SocratesMessage }>(
      `/socrates/sessions/${sessionId}/hint`,
      { method: 'POST', body: { hintLevel }, timeoutMs: 30000 }
    );
  },

  toggleMode(
    sessionId: string,
    mode: SocratesMode
  ): Promise<{ session: SocratesSession; message: SocratesMessage }> {
    return apiRequest<{ session: SocratesSession; message: SocratesMessage }>(
      `/socrates/sessions/${sessionId}/mode`,
      { method: 'POST', body: { mode }, timeoutMs: 30000 }
    );
  },

  endSession(
    sessionId: string
  ): Promise<{ session: SocratesSession; report: ReflectionReport }> {
    return apiRequest<{ session: SocratesSession; report: ReflectionReport }>(
      `/socrates/sessions/${sessionId}/end`,
      { method: 'POST', timeoutMs: 30000 }
    );
  },

  deleteSession(sessionId: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/socrates/sessions/${sessionId}`, {
      method: 'DELETE',
    });
  },
};
