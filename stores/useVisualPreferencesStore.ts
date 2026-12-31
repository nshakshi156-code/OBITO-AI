import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import {
  ACCENT_PRESETS,
  type AccentPreset,
  type AccentPresetKey,
  type IntensityMode,
  type TextScaleMode,
  type VisualQuality,
} from '@/constants/kamuiNightfall';

const memoryFallback = new Map<string, string>();

const crossPlatformStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(name);
      }
      if (Platform.OS !== 'web') {
        return await SecureStore.getItemAsync(name);
      }
    } catch {
      // fall through to memory fallback
    }
    return memoryFallback.get(name) ?? null;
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
      // fall through to memory fallback
    }
    memoryFallback.set(name, value);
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
      // fall through to memory fallback
    }
    memoryFallback.delete(name);
  },
};

export type LobbyTimePreference = 'AUTO' | 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';

export interface VisualPreferencesState {
  backgroundAnimations: boolean;
  particlesEnabled: boolean;
  reducedMotionOverride: boolean;
  visualQuality: VisualQuality;
  hapticsEnabled: boolean;
  textScale: TextScaleMode;
  intensityMode: IntensityMode;
  accentPreset: AccentPresetKey;
  lobbyTimeMode: LobbyTimePreference;
  showStreakStrip: boolean;
  showFeaturedModules: boolean;

  setBackgroundAnimations: (value: boolean) => void;
  setParticlesEnabled: (value: boolean) => void;
  setReducedMotionOverride: (value: boolean) => void;
  setVisualQuality: (quality: VisualQuality) => void;
  setHapticsEnabled: (value: boolean) => void;
  setTextScale: (scale: TextScaleMode) => void;
  setIntensityMode: (mode: IntensityMode) => void;
  setAccentPreset: (preset: AccentPresetKey) => void;
  setLobbyTimeMode: (mode: LobbyTimePreference) => void;
  setShowStreakStrip: (value: boolean) => void;
  setShowFeaturedModules: (value: boolean) => void;
  resetPreferences: () => void;
}

const DEFAULT_PREFS = {
  backgroundAnimations: true,
  particlesEnabled: true,
  reducedMotionOverride: false,
  visualQuality: 'MEDIUM' as VisualQuality,
  hapticsEnabled: true,
  textScale: 'NORMAL' as TextScaleMode,
  intensityMode: 'IMMERSIVE' as IntensityMode,
  accentPreset: 'CRIMSON_SHADOW' as AccentPresetKey,
  lobbyTimeMode: 'AUTO' as LobbyTimePreference,
  showStreakStrip: true,
  showFeaturedModules: true,
};

export const useVisualPreferencesStore = create<VisualPreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFS,

      setBackgroundAnimations: (backgroundAnimations) => set({ backgroundAnimations }),
      setParticlesEnabled: (particlesEnabled) => set({ particlesEnabled }),
      setReducedMotionOverride: (reducedMotionOverride) => set({ reducedMotionOverride }),
      setVisualQuality: (visualQuality) => set({ visualQuality }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setTextScale: (textScale) => set({ textScale }),
      setIntensityMode: (intensityMode) => set({ intensityMode }),
      setAccentPreset: (accentPreset) => set({ accentPreset }),
      setLobbyTimeMode: (lobbyTimeMode) => set({ lobbyTimeMode }),
      setShowStreakStrip: (showStreakStrip) => set({ showStreakStrip }),
      setShowFeaturedModules: (showFeaturedModules) => set({ showFeaturedModules }),
      resetPreferences: () => set({ ...DEFAULT_PREFS }),
    }),
    {
      name: 'obito-visual-preferences-v1',
      storage: createJSONStorage(() => crossPlatformStorage),
      partialize: (state) => ({
        backgroundAnimations: state.backgroundAnimations,
        particlesEnabled: state.particlesEnabled,
        reducedMotionOverride: state.reducedMotionOverride,
        visualQuality: state.visualQuality,
        hapticsEnabled: state.hapticsEnabled,
        textScale: state.textScale,
        intensityMode: state.intensityMode,
        accentPreset: state.accentPreset,
        lobbyTimeMode: state.lobbyTimeMode,
        showStreakStrip: state.showStreakStrip,
        showFeaturedModules: state.showFeaturedModules,
      }),
    }
  )
);

export function useActiveAccentPreset(): AccentPreset {
  const key = useVisualPreferencesStore((s) => s.accentPreset);
  return ACCENT_PRESETS[key] ?? ACCENT_PRESETS.CRIMSON_SHADOW;
}
