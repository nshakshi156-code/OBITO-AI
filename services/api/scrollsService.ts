import { apiRequest } from './client';

export interface ScrollAttachment {
  name: string;
  type: string;
}

export interface ScrollNote {
  id: string;
  ownerKey: string;
  title: string;
  content: string;
  grade: string;
  board: string;
  subject: string;
  chapter: string;
  attachments: ScrollAttachment[];
  isFavourite: boolean;
  isBookmarked: boolean;
  lastViewedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type SummaryType =
  | 'short'
  | 'detailed'
  | 'chapter'
  | 'exam'
  | 'important_points'
  | 'definitions'
  | 'formula_sheet'
  | 'revision_notes';

export interface ScrollSummary {
  id: string;
  ownerKey: string;
  title: string;
  summaryType: SummaryType;
  content: string;
  sourceLabel: string;
  grade: string;
  subject: string;
  chapter: string;
  createdAt: string;
}

export type FlashcardDifficulty = 'easy' | 'medium' | 'difficult';
export type FlashcardStatus = 'unseen' | 'understood' | 'needs_revision';

export interface ScrollFlashcard {
  id: string;
  ownerKey: string;
  deckTitle: string;
  question: string;
  answer: string;
  difficulty: FlashcardDifficulty;
  status: FlashcardStatus;
  grade: string;
  subject: string;
  chapter: string;
  createdAt: string;
}

export interface MindMapNode {
  id: string;
  label: string;
  parentId: string | null;
  x: number;
  y: number;
  collapsed?: boolean;
}

export interface ScrollMindMap {
  id: string;
  ownerKey: string;
  title: string;
  centralTopic: string;
  nodes: MindMapNode[];
  grade: string;
  subject: string;
  chapter: string;
  createdAt: string;
  updatedAt: string;
}

export interface CurriculumSourceOption {
  id: string;
  label: string;
  grade: string;
  subject: string;
  chapter: string;
}

export interface ScrollsWorkspace {
  notes: ScrollNote[];
  summaries: ScrollSummary[];
  flashcards: ScrollFlashcard[];
  mindmaps: ScrollMindMap[];
  bookmarks: ScrollNote[];
  recentlyViewed: ScrollNote[];
  curriculumSources: CurriculumSourceOption[];
}

export interface NotePayload {
  title: string;
  content: string;
  grade?: string;
  board?: string;
  subject?: string;
  chapter?: string;
  attachments?: ScrollAttachment[];
  isFavourite?: boolean;
  isBookmarked?: boolean;
}

export interface GenerateSummaryPayload {
  summaryType: SummaryType;
  language?: string;
  curriculumId?: string;
  noteId?: string;
  documentText?: string;
  documentName?: string;
}

export interface GenerateFlashcardsPayload {
  language?: string;
  curriculumId?: string;
  noteId?: string;
  documentText?: string;
  documentName?: string;
}

export interface SaveMindMapPayload {
  id?: string;
  title: string;
  centralTopic: string;
  nodes: MindMapNode[];
  grade?: string;
  subject?: string;
  chapter?: string;
}

export const scrollsService = {
  getWorkspace: (query?: string): Promise<ScrollsWorkspace> => {
    const qs = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    return apiRequest<ScrollsWorkspace>(`/scrolls/workspace${qs}`);
  },

  createNote: (payload: NotePayload): Promise<{ note: ScrollNote }> =>
    apiRequest<{ note: ScrollNote }>('/scrolls/notes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateNote: (id: string, payload: Partial<NotePayload>): Promise<{ note: ScrollNote }> =>
    apiRequest<{ note: ScrollNote }>(`/scrolls/notes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteNote: (id: string): Promise<{ message: string }> =>
    apiRequest<{ message: string }>(`/scrolls/notes/${id}`, {
      method: 'DELETE',
    }),

  generateSummary: (payload: GenerateSummaryPayload): Promise<{ summary: ScrollSummary }> =>
    apiRequest<{ summary: ScrollSummary }>('/scrolls/summaries/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateFlashcards: (payload: GenerateFlashcardsPayload): Promise<{ flashcards: ScrollFlashcard[] }> =>
    apiRequest<{ flashcards: ScrollFlashcard[] }>('/scrolls/flashcards/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFlashcardStatus: (id: string, status: FlashcardStatus): Promise<{ card: ScrollFlashcard }> =>
    apiRequest<{ card: ScrollFlashcard }>(`/scrolls/flashcards/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),

  saveMindMap: (payload: SaveMindMapPayload): Promise<{ mindmap: ScrollMindMap }> =>
    apiRequest<{ mindmap: ScrollMindMap }>('/scrolls/mindmaps', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteMindMap: (id: string): Promise<{ message: string }> =>
    apiRequest<{ message: string }>(`/scrolls/mindmaps/${id}`, {
      method: 'DELETE',
    }),
};
