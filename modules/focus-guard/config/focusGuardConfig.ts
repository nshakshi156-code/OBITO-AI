import { THEME } from '@/constants/theme';

export const FOCUS_GUARD_CONFIG = {
  moduleKey: 'focus-guard',
  displayName: 'SHINOBI FOCUS GUARD',
  subtitle: 'Distraction Shield & AI Checkpoint',
  route: '/modules/focus-guard',
  checkpointQuestionCount: 10 as const,
  defaultStudyMinutes: 25,
  defaultBreakMinutes: 5,
  supportedBreakPresetsMinutes: [5, 10, 15, 20] as const,
  nonPunitivePolicy: {
    allowEmergencyBypass: true,
    neverBlockEmergencyCallsOrEssentialComms: true,
    neverUseAccessibilityServiceWorkaround: true,
    neverImplementHiddenMonitoring: true,
  },
  visualTokens: {
    background: THEME.colors.deepBlack,
    charcoal: THEME.colors.charcoal,
    glassSurface: THEME.colors.glassSurface,
    crimsonAccent: THEME.colors.crimson,
    crimsonGlow: THEME.colors.crimsonGlow,
    purpleAccent: '#812BDB',
  },
} as const;
