import { apiRequest } from '@/services/api/client';

export interface ResourcePage {
  pageNumber: number;
  chapterTitle: string;
  content: string;
}

export interface LibraryResource {
  id: string;
  title: string;
  description: string;
  subject: string;
  grade: string;
  educationBoard: string;
  language: string;
  fileLocation: string;
  coverAccent: string;
  sourceUrl: string;
  authorOrOrg: string;
  licenseInfo: string;
  downloadPermitted: boolean;
  fileFormat: 'OER-TEXT' | 'PDF-LINK';
  resourceType: 'Textbook' | 'Study Guide' | 'Lab Manual' | 'Official Portal';
  publicationInfo: string;
  chapters: string[];
  keywords: string[];
  pages: ResourcePage[];
  viewCount: number;
  createdAt: string;
}

export interface UserLibraryItemState {
  resourceId: string;
  isSaved: boolean;
  isDownloaded: boolean;
  lastPage: number;
  totalPages: number;
  progressPercent: number;
  lastReadAt: string | null;
}

export interface LibraryBookmark {
  id: string;
  resourceId: string;
  pageNumber: number;
  label: string;
  createdAt: string;
}

export interface LibraryAnnotation {
  id: string;
  resourceId: string;
  pageNumber: number;
  highlightText: string;
  noteText: string;
  createdAt: string;
}

export interface MyLibraryPayload {
  savedBooks: { state: UserLibraryItemState; resource: LibraryResource }[];
  recentlyRead: { state: UserLibraryItemState; resource: LibraryResource }[];
  downloadedResources: { state: UserLibraryItemState; resource: LibraryResource }[];
  bookmarks: LibraryBookmark[];
  annotations: LibraryAnnotation[];
}

export type LibraryAiAction =
  | 'summarize'
  | 'explain_paragraph'
  | 'questions'
  | 'revision_notes'
  | 'concepts'
  | 'formulas'
  | 'flashcards'
  | 'custom';

export const libraryService = {
  searchResources(params: {
    q?: string;
    grade?: string;
    board?: string;
    subject?: string;
    resourceType?: string;
    language?: string;
    availability?: 'all' | 'downloadable' | 'online';
    sort?: 'recent' | 'alphabetical' | 'popular';
  }): Promise<{
    resources: LibraryResource[];
    total: number;
    catalogueSummary: { verifiedCount: number; note: string };
  }> {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.grade && params.grade !== 'All') query.set('grade', params.grade);
    if (params.board && params.board !== 'All') query.set('board', params.board);
    if (params.subject && params.subject !== 'All') query.set('subject', params.subject);
    if (params.resourceType && params.resourceType !== 'All') {
      query.set('resourceType', params.resourceType);
    }
    if (params.language && params.language !== 'All') query.set('language', params.language);
    if (params.availability && params.availability !== 'all') {
      query.set('availability', params.availability);
    }
    if (params.sort) query.set('sort', params.sort);

    return apiRequest(`/library/resources?${query.toString()}`);
  },

  getResource(id: string): Promise<{ resource: LibraryResource }> {
    return apiRequest(`/library/resources/${encodeURIComponent(id)}`);
  },

  getMyLibrary(): Promise<MyLibraryPayload> {
    return apiRequest('/library/my-library');
  },

  toggleSave(id: string): Promise<{ state: UserLibraryItemState }> {
    return apiRequest(`/library/resources/${encodeURIComponent(id)}/save`, {
      method: 'POST',
    });
  },

  updateProgress(id: string, pageNumber: number): Promise<{ state: UserLibraryItemState }> {
    return apiRequest(`/library/resources/${encodeURIComponent(id)}/progress`, {
      method: 'POST',
      body: { pageNumber },
    });
  },

  setDownloaded(id: string, downloaded: boolean): Promise<{ state: UserLibraryItemState }> {
    return apiRequest(`/library/resources/${encodeURIComponent(id)}/download`, {
      method: 'POST',
      body: { downloaded },
    });
  },

  addBookmark(id: string, pageNumber: number, label: string): Promise<{ bookmark: LibraryBookmark }> {
    return apiRequest(`/library/resources/${encodeURIComponent(id)}/bookmarks`, {
      method: 'POST',
      body: { pageNumber, label },
    });
  },

  deleteBookmark(bookmarkId: string): Promise<{ message: string }> {
    return apiRequest(`/library/bookmarks/${encodeURIComponent(bookmarkId)}`, {
      method: 'DELETE',
    });
  },

  addAnnotation(
    id: string,
    pageNumber: number,
    highlightText: string,
    noteText: string
  ): Promise<{ annotation: LibraryAnnotation }> {
    return apiRequest(`/library/resources/${encodeURIComponent(id)}/annotations`, {
      method: 'POST',
      body: { pageNumber, highlightText, noteText },
    });
  },

  deleteAnnotation(annotationId: string): Promise<{ message: string }> {
    return apiRequest(`/library/annotations/${encodeURIComponent(annotationId)}`, {
      method: 'DELETE',
    });
  },

  askAi(
    id: string,
    payload: {
      action: LibraryAiAction;
      pageNumber?: number;
      customPrompt?: string;
      language: string;
    }
  ): Promise<{ reply: string; pageReferenced: number | null }> {
    return apiRequest(`/library/resources/${encodeURIComponent(id)}/ai`, {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },
};
