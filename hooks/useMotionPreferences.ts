import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Platform, type AppStateStatus } from 'react-native';

import { useVisualPreferencesStore } from '@/stores/useVisualPreferencesStore';

export interface MotionPreferences {
  reducedMotion: boolean;
  isAppActive: boolean;
  shouldAnimate: boolean;
  particleBudget: number;
  backgroundAnimations: boolean;
  particlesEnabled: boolean;
  visualQuality: 'LOW' | 'MEDIUM' | 'HIGH';
  intensityMode: 'IMMERSIVE' | 'FOCUS';
}

/**
 * Centralized motion, reduced-motion accessibility, visual quality, and AppState lifecycle hook.
 * Pauses expensive animations when the app is backgrounded, system reduced-motion is enabled,
 * or the student chooses LOW quality / Reduced Motion inside Visual Preferences.
 */
export function useMotionPreferences(disabled = false): MotionPreferences {
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [isAppActive, setIsAppActive] = useState(AppState.currentState === 'active');

  const backgroundAnimations = useVisualPreferencesStore((s) => s.backgroundAnimations);
  const particlesEnabled = useVisualPreferencesStore((s) => s.particlesEnabled);
  const reducedMotionOverride = useVisualPreferencesStore((s) => s.reducedMotionOverride);
  const visualQuality = useVisualPreferencesStore((s) => s.visualQuality);
  const intensityMode = useVisualPreferencesStore((s) => s.intensityMode);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setSystemReducedMotion(Boolean(enabled));
      })
      .catch(() => {});

    const motionSub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setSystemReducedMotion(Boolean(enabled));
    });

    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setIsAppActive(nextState === 'active');
    });

    return () => {
      mounted = false;
      motionSub.remove();
      appStateSub.remove();
    };
  }, []);

  const reducedMotion = systemReducedMotion || reducedMotionOverride;
  const shouldAnimate =
    !disabled && !reducedMotion && isAppActive && backgroundAnimations && visualQuality !== 'LOW';

  const baseBudget =
    visualQuality === 'HIGH'
      ? Platform.OS === 'web'
        ? 12
        : 8
      : visualQuality === 'MEDIUM'
        ? Platform.OS === 'web'
          ? 8
          : 5
        : 0;

  const particleBudget =
    !shouldAnimate || !particlesEnabled || intensityMode === 'FOCUS' ? 0 : baseBudget;

  return {
    reducedMotion,
    isAppActive,
    shouldAnimate,
    particleBudget,
    backgroundAnimations,
    particlesEnabled,
    visualQuality,
    intensityMode,
  };
}
