import { getFirebaseIdToken } from '../firebase/firebaseAuth';
import { tokenStorage } from '../storage/tokenStorage';
import { API_BASE_URL, fetchWithTimeout } from '../api/network';
import { apiRequest } from '@/services/api/client';
import type { OnboardingData } from '@/services/auth/onboardingService';

export type LearningMode =
  | 'simple'
  | 'detailed'
  | 'step_by_step'
  | 'exam'
  | 'revision'
  | 'visual';

export type StudyTool =
  | 'study_guide'
  | 'topic_explainer'
  | 'formula_explainer'
  | 'practice_questions'
  | 'chapter_summarizer'
  | 'flashcards'
  | 'important_concepts'
  | 'doubt_clarifier';

export interface AiStatusResponse {
  configured: boolean;
  provider: string;
  model: string;
}

export interface AiConversation {
  id: string;
  title: string;
  subject: string;
  learningMode: string;
  language: string;
  updatedAt: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName?: string | null;
  attachmentType?: string | null;
  learningMode?: string | null;
  createdAt?: string;
}

export interface SendChatPayload {
  conversationId?: string;
  message: string;
  mode: LearningMode;
  language: string;
  subject?: string;
  tool?: StudyTool;
  imageBase64?: string;
  imageMimeType?: string;
  documentText?: string;
  documentName?: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
  student?: Partial<OnboardingData>;
}

export interface SendChatResponse {
  reply: string;
  conversationId: string | null;
  mode: LearningMode;
  language: string;
}

export interface VisualLessonStep {
  title: string;
  narration: string;
  caption: string;
  accent: 'definition' | 'example' | 'important' | 'calculation' | 'conclusion';
  equation?: string;
  visual: {
    kind: 'text' | 'diagram' | 'graph' | 'equation';
    label?: string;
    points?: { x: number; y: number; label?: string }[];
  };
}

export interface VisualLesson {
  topic: string;
  subject: string;
  objectives: string[];
  commonMistakes: string[];
  quickRevision: string[];
  steps: VisualLessonStep[];
}


export const aiService = {
  generateVisualLesson(payload: {
    topic: string;
    subject: string;
    language: string;
    student?: Partial<OnboardingData>;
  }): Promise<{ lesson: VisualLesson }> {
    return apiRequest<{ lesson: VisualLesson }>('/ai/visual-lesson', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },
  getStatus(): Promise<AiStatusResponse> {
    return apiRequest<AiStatusResponse>('/ai/status');
  },

  listConversations(query?: string): Promise<{ conversations: AiConversation[] }> {
    const qs = query ? `?q=${encodeURIComponent(query)}` : '';
    return apiRequest<{ conversations: AiConversation[] }>(`/ai/conversations${qs}`);
  },

  createConversation(payload: {
    title?: string;
    subject?: string;
    learningMode?: LearningMode;
    language?: string;
  }): Promise<{ conversation: AiConversation }> {
    return apiRequest<{ conversation: AiConversation }>('/ai/conversations', {
      method: 'POST',
      body: payload,
    });
  },

  renameConversation(id: string, title: string): Promise<{ conversation: AiConversation }> {
    return apiRequest<{ conversation: AiConversation }>(`/ai/conversations/${id}`, {
      method: 'PATCH',
      body: { title },
    });
  },

  deleteConversation(id: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/ai/conversations/${id}`, {
      method: 'DELETE',
    });
  },

  getMessages(conversationId: string): Promise<{ messages: AiChatMessage[] }> {
    return apiRequest<{ messages: AiChatMessage[] }>(
      `/ai/conversations/${conversationId}/messages`
    );
  },

  async uploadDocument(file: {
    uri: string;
    name: string;
    mimeType?: string;
    webFile?: File;
  }): Promise<{ documentName: string; documentText: string; truncated: boolean }> {
    const formData = new FormData();
    if (file.webFile) {
      formData.append('file', file.webFile, file.name);
    } else {
      formData.append('file', {
        uri: file.uri,
        name: file.name,
        type: file.mimeType || 'application/octet-stream',
      } as unknown as Blob);
    }

    const token = (await getFirebaseIdToken()) ?? (await tokenStorage.getToken());
    const res = await fetchWithTimeout(`${API_BASE_URL}/ai/upload-document`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    }, 60000);

    const data = (await res.json()) as {
      documentName?: string;
      documentText?: string;
      truncated?: boolean;
      message?: string;
    };

    if (!res.ok || !data.documentText) {
      throw new Error(data.message || 'Unable to extract text from document.');
    }

    return {
      documentName: data.documentName || file.name,
      documentText: data.documentText,
      truncated: Boolean(data.truncated),
    };
  },

  sendChat(payload: SendChatPayload): Promise<SendChatResponse> {
    return apiRequest<SendChatResponse>('/ai/chat', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },
};
