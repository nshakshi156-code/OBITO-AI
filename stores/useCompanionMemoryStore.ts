import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

export type CompanionPersonalityMode =
  | 'shinobi_mentor'
  | 'best_friend'
  | 'professional_teacher'
  | 'strict_trainer'
  | 'exam_coach'
  | 'creative_partner';

export type CompanionMemoryCategory = 'preference' | 'goal' | 'exam' | 'subject' | 'note';

export interface CompanionMemoryRecord {
  id: string;
  category: CompanionMemoryCategory;
  content: string;
  createdAt: number;
  updatedAt: number;
  confirmed: boolean;
}

const memoryFallback = new Map<string, string>();
const MAX_MEMORIES = 60;

const memoryStorage: StateStorage = {
  getItem: async (name) => {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(name);
      }
      if (Platform.OS !== 'web') return await SecureStore.getItemAsync(name);
    } catch {
      // fallback
    }
    return memoryFallback.get(name) ?? null;
  },
  setItem: async (name, value) => {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(name, value);
        return;
      }
      if (Platform.OS !== 'web') {
        await SecureStore.setItemAsync(name, value);
        return;
      }
    } catch {
      // fallback
    }
    memoryFallback.set(name, value);
  },
  removeItem: async (name) => {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(name);
        return;
      }
      if (Platform.OS !== 'web') {
        await SecureStore.deleteItemAsync(name);
        return;
      }
    } catch {
      // fallback
    }
    memoryFallback.delete(name);
  },
};

export interface CompanionMemoryState {
  memoryEnabled: boolean;
  temporaryMode: boolean;
  personality: CompanionPersonalityMode;
  memories: CompanionMemoryRecord[];

  setMemoryEnabled: (value: boolean) => void;
  setTemporaryMode: (value: boolean) => void;
  setPersonality: (mode: CompanionPersonalityMode) => void;
  addMemory: (content: string, category?: CompanionMemoryCategory) => boolean;
  deleteMemory: (id: string) => void;
  clearAllMemories: () => void;
}

export const useCompanionMemoryStore = create<CompanionMemoryState>()(
  persist(
    (set, get) => ({
      memoryEnabled: true,
      temporaryMode: false,
      personality: 'shinobi_mentor',
      memories: [],

      setMemoryEnabled: (memoryEnabled) => set({ memoryEnabled }),
      setTemporaryMode: (temporaryMode) => set({ temporaryMode }),
      setPersonality: (personality) => set({ personality }),

      addMemory: (rawContent, category = 'note') => {
        const state = get();
        if (!state.memoryEnabled || state.temporaryMode) return false;
        const content = rawContent.trim().slice(0, 240);
        if (content.length < 3) return false;

        // Prevent duplicates (case-insensitive)
        const exists = state.memories.some(
          (m) => m.content.toLowerCase() === content.toLowerCase()
        );
        if (exists) return false;

        const now = Date.now();
        const record: CompanionMemoryRecord = {
          id: `mem-${now}-${Math.random().toString(36).slice(2, 6)}`,
          category,
          content,
          createdAt: now,
          updatedAt: now,
          confirmed: true,
        };
        set({ memories: [record, ...state.memories].slice(0, MAX_MEMORIES) });
        return true;
      },

      deleteMemory: (id) =>
        set((state) => ({
          memories: state.memories.filter((m) => m.id !== id),
        })),

      clearAllMemories: () => set({ memories: [] }),
    }),
    {
      name: 'obito-live-memory-v1',
      storage: createJSONStorage(() => memoryStorage),
      partialize: (s) => ({
        memoryEnabled: s.memoryEnabled,
        temporaryMode: s.temporaryMode,
        personality: s.personality,
        memories: s.memories,
      }),
    }
  )
);
