import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type {
  CompanionAnimationIntensity,
  CompanionAvatarVariant,
  CompanionLanguage,
  CompanionParticleDensity,
  CompanionPreferences,
  CompanionVoiceMode,
  CompanionVoiceProfile,
} from '@/types/companion.types';

const memoryStore = new Map<string, string>();

const companionStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(name);
      }
      if (Platform.OS !== 'web') {
        return await SecureStore.getItemAsync(name);
      }
    } catch {
      // fallback
    }
    return memoryStore.get(name) ?? null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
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
    memoryStore.set(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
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
    memoryStore.delete(name);
  },
};

export interface CompanionStoreState extends CompanionPreferences {
  voiceMode: CompanionVoiceMode;
  voiceProfile: CompanionVoiceProfile;
  autoSpeak: boolean;
  setLanguage: (language: CompanionLanguage) => void;
  setAvatarVariant: (avatarVariant: CompanionAvatarVariant) => void;
  setBackgroundEffects: (value: boolean) => void;
  setParticleDensity: (density: CompanionParticleDensity) => void;
  setAnimationIntensity: (intensity: CompanionAnimationIntensity) => void;
  setSubtitlesVisible: (value: boolean) => void;
  setFloatingEnabled: (value: boolean) => void;
  setReducedMotion: (value: boolean) => void;
  setBatterySaver: (value: boolean) => void;
  setSaveHistory: (value: boolean) => void;
  setFloatingPosition: (x: number, y: number) => void;
  setVoiceMode: (mode: CompanionVoiceMode) => void;
  setVoiceProfile: (profile: CompanionVoiceProfile) => void;
  setAutoSpeak: (value: boolean) => void;
  resetCompanionPreferences: () => void;
}

const DEFAULT_COMPANION_PREFS: CompanionPreferences & {
  voiceMode: CompanionVoiceMode;
  voiceProfile: CompanionVoiceProfile;
  autoSpeak: boolean;
} = {
  language: 'English',
  avatarVariant: 'obsidian-mask',
  backgroundEffects: true,
  particleDensity: 'medium',
  animationIntensity: 'normal',
  subtitlesVisible: true,
  floatingEnabled: false,
  reducedMotion: false,
  batterySaver: false,
  saveHistory: true,
  floatingX: 0,
  floatingY: 0,
  voiceMode: 'push-to-talk',
  voiceProfile: 'shinobi_mentor',
  autoSpeak: true,
};

export const useCompanionStore = create<CompanionStoreState>()(
  persist(
    (set) => ({
      ...DEFAULT_COMPANION_PREFS,
      setLanguage: (language) => set({ language }),
      setAvatarVariant: (avatarVariant) => set({ avatarVariant }),
      setBackgroundEffects: (backgroundEffects) => set({ backgroundEffects }),
      setParticleDensity: (particleDensity) => set({ particleDensity }),
      setAnimationIntensity: (animationIntensity) => set({ animationIntensity }),
      setSubtitlesVisible: (subtitlesVisible) => set({ subtitlesVisible }),
      setFloatingEnabled: (floatingEnabled) => set({ floatingEnabled }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      setBatterySaver: (batterySaver) => set({ batterySaver }),
      setSaveHistory: (saveHistory) => set({ saveHistory }),
      setFloatingPosition: (floatingX, floatingY) => set({ floatingX, floatingY }),
      setVoiceMode: (voiceMode) => set({ voiceMode }),
      setVoiceProfile: (voiceProfile) => set({ voiceProfile }),
      setAutoSpeak: (autoSpeak) => set({ autoSpeak }),
      resetCompanionPreferences: () => set({ ...DEFAULT_COMPANION_PREFS }),
    }),
    {
      name: 'obito-live-preferences-v1',
      storage: createJSONStorage(() => companionStorage),
      partialize: (s) => ({
        language: s.language,
        avatarVariant: s.avatarVariant,
        backgroundEffects: s.backgroundEffects,
        particleDensity: s.particleDensity,
        animationIntensity: s.animationIntensity,
        subtitlesVisible: s.subtitlesVisible,
        floatingEnabled: s.floatingEnabled,
        reducedMotion: s.reducedMotion,
        batterySaver: s.batterySaver,
        saveHistory: s.saveHistory,
        floatingX: s.floatingX,
        floatingY: s.floatingY,
        voiceMode: s.voiceMode,
        voiceProfile: s.voiceProfile,
        autoSpeak: s.autoSpeak,
      }),
    }
  )
);
