/**
 * OBITO AI — Universal Design System V2 Tokens (Phase 22)
 * Strict 8px spacing grid, 48dp Android touch targets, 200-300ms motion timings,
 * controlled Akatsuki crimson accents, and accessible contrast defaults.
 */

export const SPACING_8PX = {
  xxs: 4,   // half-step for tight inline badges only
  xs: 8,    // 1x grid
  sm: 16,   // 2x grid
  md: 24,   // 3x grid
  lg: 32,   // 4x grid
  xl: 40,   // 5x grid
  xxl: 48,  // 6x grid / Android touch target baseline
} as const;

export const TOUCH_TARGET = {
  minimumDp: 48,
  compactDp: 44,
  primaryButtonHeight: 52,
  iconHitSlop: 8,
} as const;

export const MOTION_TIMING_MS = {
  fast: 180,
  standard: 240,
  emphasis: 300,
  reduced: 0,
} as const;

export const OBITO_PALETTE_V2 = {
  // Deep Obsidian Surfaces
  bgVoid: '#08070D',
  bgCanvas: '#0B0F1A',
  bgSurface: '#121324',
  bgElevated: '#1A1C32',

  // Controlled Accent Hierarchy (avoiding excessive glow)
  accentCrimson: '#C81E3A',
  accentCrimsonBright: '#FF3B5C',
  accentViolet: '#5B21B6',
  accentVioletSoft: '#A78BFA',

  // Semantic UI States
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#38BDF8',

  // High-Contrast Text (WCAG AA verified >= 4.5:1)
  textPrimary: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  borderSubtle: 'rgba(148, 163, 184, 0.22)',
  borderAccent: 'rgba(200, 30, 58, 0.35)',
} as const;

export const TYPOGRAPHY_V2 = {
  primaryFamily: 'System',
  monoFamily: 'monospace',
  scale: {
    hero: { fontSize: 28, lineHeight: 36, fontWeight: '800' as const },
    title: { fontSize: 20, lineHeight: 28, fontWeight: '700' as const },
    section: { fontSize: 16, lineHeight: 24, fontWeight: '700' as const },
    body: { fontSize: 14, lineHeight: 21, fontWeight: '400' as const },
    caption: { fontSize: 12, lineHeight: 17, fontWeight: '500' as const },
    badge: { fontSize: 10.5, lineHeight: 14, fontWeight: '700' as const },
  },
} as const;

export const UI_STATE_TYPES = [
  'loading',
  'empty',
  'error',
  'offline',
  'success',
  'permission_denied',
  'quota_exhausted',
] as const;

export type UiStateType = (typeof UI_STATE_TYPES)[number];

export const RADIUS_V2 = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;
