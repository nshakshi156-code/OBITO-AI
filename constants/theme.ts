import { Platform } from 'react-native';

export {
  ACCENT_PRESETS,
  ATMOSPHERE_PRESETS,
  KAMUI_NIGHTFALL,
  SUBJECT_THEMES,
  resolveSubjectTheme,
  type AccentPreset,
  type AccentPresetKey,
  type IntensityMode,
  type KamuiAtmosphere,
  type SubjectThemeKey,
  type SubjectThemeToken,
  type TextScaleMode,
  type VisualQuality,
} from './kamuiNightfall';

export const FONT_FAMILIES = {
  display: 'Orbitron_800ExtraBold',
  displayBold: 'Orbitron_700Bold',
  nav: 'Rajdhani_700Bold',
  navMedium: 'Rajdhani_600SemiBold',
  body: 'Exo2_400Regular',
  bodyMedium: 'Exo2_500Medium',
  bodySemiBold: 'Exo2_600SemiBold',
  bodyBold: 'Exo2_700Bold',
} as const;

export const THEME = {
  colors: {
    // Primary dark surfaces
    deepBlack: '#08070D',
    background: '#08070D',
    charcoal: '#120F1B',
    surface: '#181424',
    surfaceElevated: '#221C33',
    burgundy: '#4C0519',
    burgundySoft: 'rgba(181, 9, 50, 0.22)',
    glassSurface: 'rgba(18, 14, 28, 0.78)',
    glassHighlight: 'rgba(245, 241, 250, 0.08)',

    // Borders & holographic highlights
    border: '#2E2542',
    borderStrong: '#43365E',
    holographicBorder: 'rgba(245, 241, 250, 0.16)',
    silverBorder: 'rgba(245, 241, 250, 0.24)',

    // Primary accent: Crimson Red
    crimson: '#B50932',
    crimsonHover: '#960729',
    crimsonGlow: '#FF174F',
    crimsonMuted: 'rgba(181, 9, 50, 0.22)',
    crimsonBorder: 'rgba(255, 23, 79, 0.65)',

    // Obito-inspired Orange & Warm Highlights
    orange: '#F97316',
    orangeGlow: '#FB923C',
    orangeMuted: 'rgba(249, 115, 22, 0.20)',
    orangeBorder: 'rgba(251, 146, 60, 0.60)',

    // Secondary accent: Dimensional Purple & Magenta
    purple: '#812BDB',
    purpleDeep: '#5B1A9E',
    purpleGlow: '#A45CFF',
    purpleMuted: 'rgba(129, 43, 219, 0.22)',
    purpleBorder: 'rgba(129, 43, 219, 0.62)',
    magenta: '#E11D74',
    magentaGlow: '#F43F98',
    magentaMuted: 'rgba(225, 29, 116, 0.20)',
    magentaBorder: 'rgba(244, 63, 152, 0.60)',

    // Gold & Cyan highlights
    gold: '#F59E0B',
    goldGlow: '#FBBF24',
    goldMuted: 'rgba(245, 158, 11, 0.20)',
    cyan: '#38BDF8',
    cyanMuted: 'rgba(56, 189, 248, 0.18)',

    // Text & Silver accents
    textPrimary: '#F5F1FA',
    textSecondary: '#DCD4EA',
    textMuted: '#9E93B3',
    silver: '#DCD4EA',
    silverMuted: '#9E93B3',

    // Semantic states
    error: '#EF4444',
    errorMuted: 'rgba(239, 68, 68, 0.18)',
    success: '#10B981',
    successMuted: 'rgba(16, 185, 129, 0.18)',
    warning: '#F59E0B',
    warningMuted: 'rgba(245, 158, 11, 0.18)',
  },
  fonts: FONT_FAMILIES,
  fontSizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 18,
    xl: 22,
    xxl: 28,
    display: 38,
  },
  fontWeights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  radius: {
    sm: 10,
    md: 14,
    lg: 18,
    xl: 24,
    full: 9999,
  },
  typography: {
    display: {
      fontFamily: FONT_FAMILIES.display,
      fontSize: 36,
      letterSpacing: 2.5,
      lineHeight: 44,
    },
    title: {
      fontFamily: FONT_FAMILIES.displayBold,
      fontSize: 32,
      letterSpacing: 2,
    },
    moduleName: {
      fontFamily: FONT_FAMILIES.displayBold,
      fontSize: 18,
      letterSpacing: 1.2,
    },
    heading: {
      fontFamily: FONT_FAMILIES.displayBold,
      fontSize: 19,
      letterSpacing: 0.8,
      lineHeight: 26,
    },
    subheading: {
      fontFamily: FONT_FAMILIES.nav,
      fontSize: 15,
      letterSpacing: 2.2,
      lineHeight: 22,
    },
    body: {
      fontFamily: FONT_FAMILIES.body,
      fontSize: 15,
      lineHeight: 22,
    },
    button: {
      fontFamily: FONT_FAMILIES.nav,
      fontSize: 16,
      letterSpacing: 1.2,
    },
    label: {
      fontFamily: FONT_FAMILIES.navMedium,
      fontSize: 13,
      letterSpacing: 0.8,
    },
    caption: {
      fontFamily: FONT_FAMILIES.bodyMedium,
      fontSize: 12,
      letterSpacing: 0.3,
    },
  },
  gradients: {
    atmospheric: ['#08070D', '#180816', '#140B24'] as const,
    crimsonOrange: ['#FF174F', '#B50932'] as const,
    crimson: ['#FF174F', '#B50932'] as const,
    magenta: ['#F43F98', '#B50932'] as const,
    orange: ['#FB923C', '#EA580C'] as const,
    purple: ['#A45CFF', '#812BDB'] as const,
    dimensional: ['#FF174F', '#E11D74', '#812BDB'] as const,
    burgundy: ['#6B0F2B', '#280716'] as const,
    gold: ['#FBBF24', '#D97706'] as const,
    glass: ['rgba(255, 255, 255, 0.10)', 'rgba(255, 255, 255, 0.02)'] as const,
    holographic: ['rgba(255, 23, 79, 0.28)', 'rgba(225, 29, 116, 0.24)', 'rgba(129, 43, 219, 0.30)'] as const,
  },
  shadows: {
    card: Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.45,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
      default: {},
    }),
    crimsonGlow: Platform.select({
      ios: {
        shadowColor: '#FF2E54',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.55,
        shadowRadius: 16,
      },
      android: {
        elevation: 12,
      },
      default: {},
    }),
    orangeGlow: Platform.select({
      ios: {
        shadowColor: '#F97316',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.50,
        shadowRadius: 14,
      },
      android: {
        elevation: 10,
      },
      default: {},
    }),
    purpleGlow: Platform.select({
      ios: {
        shadowColor: '#A855F7',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 14,
      },
      android: {
        elevation: 10,
      },
      default: {},
    }),
  },
  animations: {
    duration: {
      fast: 160,
      normal: 300,
      slow: 550,
      ambient: 2600,
    },
    spring: {
      press: {
        damping: 16,
        stiffness: 260,
        mass: 0.6,
      },
      entrance: {
        damping: 18,
        stiffness: 180,
      },
    },
  },
} as const;

export type AppTheme = typeof THEME;
