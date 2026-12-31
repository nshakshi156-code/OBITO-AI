import { Platform } from 'react-native';

import { apiRequest } from '@/services/api/client';
import { firebaseAuthService } from '@/services/firebase/authService';
import { tokenStorage } from '@/services/storage/tokenStorage';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:4000/api';

export type GameForgeFileType = 'pdf' | 'docx' | 'pptx' | 'txt' | 'paste';
export type GameType =
  | 'mcq'
  | 'true_false'
  | 'fill_blank'
  | 'match'
  | 'flashcards'
  | 'memory_match'
  | 'formula'
  | 'arrange_steps';
export type GameDifficulty = 'easy' | 'medium' | 'hard';

export interface GameForgeChapter {
  id: string;
  index: number;
  title: string;
  content: string;
  preview: string;
  wordCount: number;
  topics: string[];
}

export interface GameForgeDocument {
  id: string;
  userId: string;
  title: string;
  fileName: string;
  fileType: GameForgeFileType;
  byteSize: number;
  wordCount: number;
  previewText: string;
  chapters: GameForgeChapter[];
  createdAt: string;
}

export interface GameQuestion {
  id: string;
  type: GameType;
  prompt: string;
  options?: string[];
  pairs?: { left: string; right: string }[];
  steps?: string[];
  answer: string;
  explanation: string;
  sourceChapter: string;
}

export interface GeneratedGame {
  id: string;
  userId: string;
  documentId: string;
  title: string;
  subject: string;
  gameType: GameType;
  difficulty: GameDifficulty;
  chapterIds: string[];
  questions: GameQuestion[];
  sourceMode: 'ai' | 'grounded-fallback';
  createdAt: string;
}

export const gameForgeApi = {
  async listDocuments(): Promise<GameForgeDocument[]> {
    const res = await apiRequest<{ documents: GameForgeDocument[] }>('/game-forge/documents');
    return res.documents ?? [];
  },

  async pasteNotes(title: string, text: string): Promise<GameForgeDocument> {
    const res = await apiRequest<{ document: GameForgeDocument }>('/game-forge/paste', {
      method: 'POST',
      body: { title, text },
    });
    return res.document;
  },

  async deleteDocument(id: string): Promise<void> {
    await apiRequest(`/game-forge/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async uploadFile(asset: {
    uri: string;
    name: string;
    mimeType?: string;
    file?: File;
  }): Promise<GameForgeDocument> {
    const formData = new FormData();
    if (Platform.OS === 'web' && asset.file) {
      formData.append('file', asset.file, asset.name);
    } else if (Platform.OS === 'web') {
      const resp = await fetch(asset.uri);
      const blob = await resp.blob();
      formData.append('file', blob, asset.name);
    } else {
      formData.append('file', {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'application/octet-stream',
      } as unknown as Blob);
    }

    const firebaseToken = await firebaseAuthService.getIdToken();
    const authToken = firebaseToken ?? (await tokenStorage.getToken());

    const response = await fetch(`${API_BASE_URL}/game-forge/upload`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    });
    const payload = (await response.json().catch(() => ({}))) as {
      document?: GameForgeDocument;
      error?: string;
    };
    if (!response.ok || !payload.document) {
      throw new Error(payload.error ?? `Upload failed (${response.status}).`);
    }
    return payload.document;
  },

  async generateGame(params: {
    documentId: string;
    chapterIds?: string[];
    subject: string;
    gameType: GameType;
    difficulty: GameDifficulty;
    questionCount: number;
  }): Promise<GeneratedGame> {
    const res = await apiRequest<{ game: GeneratedGame }>('/game-forge/generate', {
      method: 'POST',
      body: params,
      timeoutMs: 25000,
    });
    return res.game;
  },

  async saveGame(game: GeneratedGame): Promise<GeneratedGame> {
    const res = await apiRequest<{ game: GeneratedGame }>('/game-forge/games', {
      method: 'POST',
      body: { game },
    });
    return res.game;
  },

  async listSavedGames(): Promise<GeneratedGame[]> {
    const res = await apiRequest<{ games: GeneratedGame[] }>('/game-forge/games');
    return res.games ?? [];
  },
};
