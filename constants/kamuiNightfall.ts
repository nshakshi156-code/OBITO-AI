import { Platform } from 'react-native';

/**
 * KAMUI NIGHTFALL — OBITO AI Centralized Visual Identity & Design System (Phase 1)
 *
 * Layered cinematic palette inspired by moonlit obsidian skies, crimson embers,
 * and dimensional Kamui violet portals — tuned for WCAG-compliant readability
 * on dark surfaces across Android, iOS, and Web.
 */

export type AccentPresetKey =
  | 'CRIMSON_SHADOW'
  | 'KAMUI_VIOLET'
  | 'ETERNAL_EMBER'
  | 'MIDNIGHT_BLUE';

export type VisualQuality = 'LOW' | 'MEDIUM' | 'HIGH';
export type IntensityMode = 'IMMERSIVE' | 'FOCUS';
export type TextScaleMode = 'NORMAL' | 'LARGE';
export type SubjectThemeKey =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'mathematics'
  | 'electronics'
  | 'robotics'
  | 'coding';

export type KamuiAtmosphere =
  | 'login'
  | 'dashboard'
  | 'study'
  | 'lab'
  | 'exam'
  | 'missions'
  | 'analytics'
  | 'default';

export const KAMUI_NIGHTFALL = {
  name: 'KAMUI NIGHTFALL',
  version: '1.0.0',

  colors: {
    // Obsidian & Midnight Surfaces (layered depth)
    voidBlack: '#07070C',
    nightBase: '#0B0B14',
    deepPanel: '#10101D',
    surface: '#151522',
    surfaceElevated: '#1D1D30',
    glassFill: 'rgba(16, 16, 29, 0.78)',
    glassFillStrong: 'rgba(11, 11, 20, 0.88)',
    glassStroke: 'rgba(248, 248, 252, 0.14)',
    glassStrokeStrong: 'rgba(248, 248, 252, 0.24)',

    // Primary Crimson Energy
    crimson: '#FF334F',
    crimsonDeep: '#B71535',
    crimsonSoft: 'rgba(255, 51, 79, 0.16)',
    crimsonBorder: 'rgba(255, 51, 79, 0.52)',

    // Ember & Flame Highlights
    ember: '#FF682D',
    emberDeep: '#FF4525',
    emberGold: '#FFB34D',
    emberSoft: 'rgba(255, 104, 45, 0.16)',
    emberBorder: 'rgba(255, 104, 45, 0.50)',

    // Dimensional Kamui Violet
    violet: '#8B5CF6',
    violetBright: '#A855F7',
    indigo: '#6366F1',
    lavender: '#C4B5FD',
    violetSoft: 'rgba(139, 92, 246, 0.18)',
    violetBorder: 'rgba(139, 92, 246, 0.52)',

    // Typography (high contrast on #07070C / #151522)
    textPrimary: '#F8F8FC',
    textSecondary: '#C2C2D2',
    textMuted: '#A1A1B5',

    // Semantic Status
    success: '#34D399',
    successSoft: 'rgba(52, 211, 153, 0.16)',
    warning: '#FBBF24',
    warningSoft: 'rgba(251, 191, 36, 0.16)',
    danger: '#FF6577',
    dangerSoft: 'rgba(255, 101, 119, 0.16)',
    info: '#60A5FA',
    infoSoft: 'rgba(96, 165, 250, 0.16)',
  },

  // Strict 8dp spacing grid (with 4dp micro-step)
  spacing: {
    micro: 4,
    xs: 8,
    sm: 16,
    md: 24,
    lg: 32,
    xl: 40,
    xxl: 48,
    section: 24,
    cardPadding: 16,
    screenPadding: 16,
  },

  radius: {
    xs: 6,
    sm: 10,
    md: 14,
    lg: 18,
    xl: 24,
    pill: 9999,
  },

  elevation: {
    none: {},
    card: Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.48,
        shadowRadius: 18,
      },
      android: { elevation: 8 },
      default: {
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.48)',
      },
    }),
    crimsonAura: Platform.select({
      ios: {
        shadowColor: '#FF334F',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.45,
        shadowRadius: 18,
      },
      android: { elevation: 10 },
      default: {
        boxShadow: '0 4px 22px rgba(255, 51, 79, 0.36)',
      },
    }),
    violetAura: Platform.select({
      ios: {
        shadowColor: '#8B5CF6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.42,
        shadowRadius: 18,
      },
      android: { elevation: 10 },
      default: {
        boxShadow: '0 4px 22px rgba(139, 92, 246, 0.34)',
      },
    }),
  },

  motion: {
    duration: {
      instant: 110,
      fast: 180,
      normal: 300,
      slow: 520,
      ambient: 3400,
      portal: 6800,
    },
    spring: {
      press: { damping: 16, stiffness: 280, mass: 0.55 },
      entrance: { damping: 18, stiffness: 170, mass: 0.8 },
      snappy: { damping: 20, stiffness: 320, mass: 0.5 },
    },
  },
} as const;

export interface AccentPreset {
  key: AccentPresetKey;
  label: string;
  description: string;
  primary: string;
  deep: string;
  glow: string;
  border: string;
  muted: string;
  buttonGradient: readonly [string, string];
  atmosphereOrbTop: string;
  atmosphereOrbBottom: string;
}

export const ACCENT_PRESETS: Record<AccentPresetKey, AccentPreset> = {
  CRIMSON_SHADOW: {
    key: 'CRIMSON_SHADOW',
    label: 'Crimson Shadow',
    description: 'Signature moonlit crimson with dimensional violet depth.',
    primary: '#FF334F',
    deep: '#B71535',
    glow: '#FF682D',
    border: 'rgba(255, 51, 79, 0.55)',
    muted: 'rgba(255, 51, 79, 0.18)',
    buttonGradient: ['#FF334F', '#B71535'],
    atmosphereOrbTop: 'rgba(255, 51, 79, 0.24)',
    atmosphereOrbBottom: 'rgba(139, 92, 246, 0.22)',
  },
  KAMUI_VIOLET: {
    key: 'KAMUI_VIOLET',
    label: 'Kamui Violet',
    description: 'Portal violet and deep indigo energy.',
    primary: '#A855F7',
    deep: '#6366F1',
    glow: '#C4B5FD',
    border: 'rgba(168, 85, 247, 0.55)',
    muted: 'rgba(139, 92, 246, 0.20)',
    buttonGradient: ['#A855F7', '#6366F1'],
    atmosphereOrbTop: 'rgba(168, 85, 247, 0.26)',
    atmosphereOrbBottom: 'rgba(99, 102, 241, 0.22)',
  },
  ETERNAL_EMBER: {
    key: 'ETERNAL_EMBER',
    label: 'Eternal Ember',
    description: 'Warm ember orange fading into dark crimson.',
    primary: '#FF682D',
    deep: '#B71535',
    glow: '#FFB34D',
    border: 'rgba(255, 104, 45, 0.55)',
    muted: 'rgba(255, 104, 45, 0.18)',
    buttonGradient: ['#FF682D', '#D92638'],
    atmosphereOrbTop: 'rgba(255, 104, 45, 0.24)',
    atmosphereOrbBottom: 'rgba(183, 21, 53, 0.20)',
  },
  MIDNIGHT_BLUE: {
    key: 'MIDNIGHT_BLUE',
    label: 'Midnight Blue',
    description: 'Calm cobalt and indigo tuned for long study sessions.',
    primary: '#60A5FA',
    deep: '#4338CA',
    glow: '#93C5FD',
    border: 'rgba(96, 165, 250, 0.52)',
    muted: 'rgba(96, 165, 250, 0.18)',
    buttonGradient: ['#60A5FA', '#4F46E5'],
    atmosphereOrbTop: 'rgba(96, 165, 250, 0.22)',
    atmosphereOrbBottom: 'rgba(99, 102, 241, 0.20)',
  },
};

export interface SubjectThemeToken {
  key: SubjectThemeKey;
  label: string;
  accent: string;
  softBg: string;
  border: string;
  gradient: readonly [string, string];
  icon:
    | 'planet-outline'
    | 'flask-outline'
    | 'leaf-outline'
    | 'analytics-outline'
    | 'hardware-chip-outline'
    | 'cog-outline'
    | 'code-slash-outline';
}

export const SUBJECT_THEMES: Record<SubjectThemeKey, SubjectThemeToken> = {
  physics: {
    key: 'physics',
    label: 'Physics',
    accent: '#60A5FA',
    softBg: 'rgba(96, 165, 250, 0.14)',
    border: 'rgba(96, 165, 250, 0.45)',
    gradient: ['#3B82F6', '#1D4ED8'],
    icon: 'planet-outline',
  },
  chemistry: {
    key: 'chemistry',
    label: 'Chemistry',
    accent: '#A855F7',
    softBg: 'rgba(168, 85, 247, 0.14)',
    border: 'rgba(168, 85, 247, 0.45)',
    gradient: ['#A855F7', '#6D28D9'],
    icon: 'flask-outline',
  },
  biology: {
    key: 'biology',
    label: 'Biology',
    accent: '#34D399',
    softBg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(52, 211, 153, 0.45)',
    gradient: ['#34D399', '#059669'],
    icon: 'leaf-outline',
  },
  mathematics: {
    key: 'mathematics',
    label: 'Mathematics',
    accent: '#FBBF24',
    softBg: 'rgba(251, 191, 36, 0.14)',
    border: 'rgba(251, 191, 36, 0.45)',
    gradient: ['#FBBF24', '#D97706'],
    icon: 'analytics-outline',
  },
  electronics: {
    key: 'electronics',
    label: 'Electronics',
    accent: '#FF682D',
    softBg: 'rgba(255, 104, 45, 0.14)',
    border: 'rgba(255, 104, 45, 0.45)',
    gradient: ['#FF682D', '#C2410C'],
    icon: 'hardware-chip-outline',
  },
  robotics: {
    key: 'robotics',
    label: 'Robotics',
    accent: '#38BDF8',
    softBg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.45)',
    gradient: ['#38BDF8', '#0284C7'],
    icon: 'cog-outline',
  },
  coding: {
    key: 'coding',
    label: 'Coding',
    accent: '#FF334F',
    softBg: 'rgba(255, 51, 79, 0.14)',
    border: 'rgba(255, 51, 79, 0.45)',
    gradient: ['#FF334F', '#B71535'],
    icon: 'code-slash-outline',
  },
};

export const ATMOSPHERE_PRESETS: Record<
  KamuiAtmosphere,
  {
    gradient: readonly [string, string, string];
    scrimOpacity: number;
    showPortalRing: boolean;
    showEmbers: boolean;
    mistTint: string;
  }
> = {
  login: {
    gradient: ['#07070C', '#1A0812', '#120B24'],
    scrimOpacity: 0.24,
    showPortalRing: true,
    showEmbers: true,
    mistTint: 'rgba(255, 51, 79, 0.14)',
  },
  dashboard: {
    gradient: ['#07070C', '#140919', '#0D0C1D'],
    scrimOpacity: 0.34,
    showPortalRing: true,
    showEmbers: true,
    mistTint: 'rgba(139, 92, 246, 0.12)',
  },
  study: {
    gradient: ['#07070C', '#0B0B14', '#10101D'],
    scrimOpacity: 0.48,
    showPortalRing: false,
    showEmbers: false,
    mistTint: 'rgba(99, 102, 241, 0.08)',
  },
  lab: {
    gradient: ['#07070C', '#0C1220', '#120B24'],
    scrimOpacity: 0.4,
    showPortalRing: true,
    showEmbers: false,
    mistTint: 'rgba(56, 189, 248, 0.10)',
  },
  exam: {
    gradient: ['#07070C', '#15080D', '#0B0B14'],
    scrimOpacity: 0.5,
    showPortalRing: false,
    showEmbers: false,
    mistTint: 'rgba(255, 51, 79, 0.07)',
  },
  missions: {
    gradient: ['#07070C', '#1D0A10', '#120B20'],
    scrimOpacity: 0.32,
    showPortalRing: false,
    showEmbers: true,
    mistTint: 'rgba(255, 104, 45, 0.12)',
  },
  analytics: {
    gradient: ['#07070C', '#0D0E1F', '#150C26'],
    scrimOpacity: 0.42,
    showPortalRing: false,
    showEmbers: false,
    mistTint: 'rgba(139, 92, 246, 0.10)',
  },
  default: {
    gradient: ['#07070C', '#120919', '#0E0D1F'],
    scrimOpacity: 0.38,
    showPortalRing: false,
    showEmbers: true,
    mistTint: 'rgba(139, 92, 246, 0.10)',
  },
};

export function resolveSubjectTheme(subjectName: string): SubjectThemeToken {
  const s = subjectName.trim().toLowerCase();
  if (s.includes('phys')) return SUBJECT_THEMES.physics;
  if (s.includes('chem')) return SUBJECT_THEMES.chemistry;
  if (s.includes('bio')) return SUBJECT_THEMES.biology;
  if (s.includes('math') || s.includes('calc') || s.includes('alg')) return SUBJECT_THEMES.mathematics;
  if (s.includes('elec') || s.includes('circuit')) return SUBJECT_THEMES.electronics;
  if (s.includes('robot')) return SUBJECT_THEMES.robotics;
  if (s.includes('cod') || s.includes('prog') || s.includes('comp')) return SUBJECT_THEMES.coding;
  return SUBJECT_THEMES.physics;
}
