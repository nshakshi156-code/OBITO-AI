export const SUPPORTED_LANGUAGES = [
  { id: 'English', label: 'English', nativeLabel: 'English', speechCode: 'en-IN' },
  { id: 'Tamil', label: 'Tamil', nativeLabel: 'தமிழ்', speechCode: 'ta-IN' },
  { id: 'Hindi', label: 'Hindi', nativeLabel: 'हिन्दी', speechCode: 'hi-IN' },
  { id: 'Telugu', label: 'Telugu', nativeLabel: 'తెలుగు', speechCode: 'te-IN' },
  { id: 'Malayalam', label: 'Malayalam', nativeLabel: 'മലയാളം', speechCode: 'ml-IN' },
  { id: 'Kannada', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechCode: 'kn-IN' },
] as const;

export type SupportedLanguageId = (typeof SUPPORTED_LANGUAGES)[number]['id'];
export type AccessibleLearningMode = 'simple' | 'step_by_step' | 'detailed';

export const TEXT_SCALES = [0.9, 1.0, 1.15, 1.3, 1.5] as const;
export const EXPLANATION_SPEEDS = [0.75, 1.0, 1.25, 1.5] as const;
export const MIN_TOUCH_TARGET_DP = 48; // Android recommended minimum accessible touch target

export interface AccessibilityPreferences {
  language: SupportedLanguageId;
  textScale: number;
  highContrast: boolean;
  dyslexiaFriendly: boolean;
  reducedMotion: boolean;
  captionsEnabled: boolean;
  voiceOutputEnabled: boolean;
  explanationSpeed: number;
  preferredLearningMode: AccessibleLearningMode;
  oneHandedMode: boolean;
}

export const DEFAULT_ACCESSIBILITY_PREFS: AccessibilityPreferences = {
  language: 'English',
  textScale: 1.0,
  highContrast: false,
  dyslexiaFriendly: false,
  reducedMotion: false,
  captionsEnabled: true,
  voiceOutputEnabled: true,
  explanationSpeed: 1.0,
  preferredLearningMode: 'simple',
  oneHandedMode: false,
};

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function passesWcagAA(foregroundHex: string, backgroundHex: string, isLargeText = false): boolean {
  const ratio = computeContrastRatio(foregroundHex, backgroundHex);
  return isLargeText ? ratio >= 3.0 : ratio >= 4.5;
}

export function getAccessibleTextStyle(
  prefs: Pick<AccessibilityPreferences, 'textScale' | 'dyslexiaFriendly' | 'highContrast'>,
  baseSize = 14
) {
  return {
    fontSize: Math.round(baseSize * prefs.textScale),
    lineHeight: Math.round(baseSize * prefs.textScale * (prefs.dyslexiaFriendly ? 1.65 : 1.42)),
    letterSpacing: prefs.dyslexiaFriendly ? 0.65 : 0,
    color: prefs.highContrast ? '#FFFFFF' : '#E2E8F0',
  };
}
