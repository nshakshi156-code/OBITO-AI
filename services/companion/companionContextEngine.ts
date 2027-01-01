export interface CompanionRouteContext {
  module: string;
  screen: string;
  subject?: string;
  learningMode: string;
  isRestrictedScreen: boolean;
  isFormalAssessment: boolean;
}

const RESTRICTED_PREFIXES = [
  '/auth',
  '/onboarding',
  '/owner',
  '/settings',
  '/modules/obito-live',
];

/**
 * Trusted route-aware context engine for the global OBITO LIVE companion.
 * Automatically hides companion on authentication, onboarding, settings, and owner routes,
 * and marks formal examination screens so answer assistance remains restricted.
 */
export function resolveCompanionRouteContext(pathname: string): CompanionRouteContext {
  const path = (pathname || '/').toLowerCase();

  if (path === '/' || path === '/welcome' || RESTRICTED_PREFIXES.some((p) => path.startsWith(p))) {
    return {
      module: 'restricted',
      screen: path,
      learningMode: 'none',
      isRestrictedScreen: true,
      isFormalAssessment: false,
    };
  }

  if (path.startsWith('/modules/hokage-exam')) {
    return { module: 'hokage_exam', screen: path, learningMode: 'assessment', isRestrictedScreen: false, isFormalAssessment: true };
  }
  if (path.startsWith('/modules/training-ground')) {
    return { module: 'training_ground', screen: path, learningMode: 'laboratory', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/kamui-library')) {
    return { module: 'kamui_library', screen: path, learningMode: 'document_reader', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/scrolls')) {
    return { module: 'scrolls', screen: path, learningMode: 'notes', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/sharingan-ai')) {
    return { module: 'sharingan_ai', screen: path, learningMode: 'ai_tutor', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/tsukuyomi')) {
    return { module: 'tsukuyomi', screen: path, learningMode: 'quiz_practice', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/game-forge')) {
    return { module: 'game_forge', screen: path, learningMode: 'game', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/forge-mode')) {
    return { module: 'forge_mode', screen: path, learningMode: 'creation', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/focus-guard')) {
    return { module: 'focus_guard', screen: path, learningMode: 'focus', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/shinobi-missions')) {
    return { module: 'shinobi_missions', screen: path, learningMode: 'planner', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/rinnegan')) {
    return { module: 'rinnegan', screen: path, learningMode: 'analytics', isRestrictedScreen: false, isFormalAssessment: false };
  }
  if (path.startsWith('/modules/curriculum')) {
    return { module: 'curriculum', screen: path, learningMode: 'study', isRestrictedScreen: false, isFormalAssessment: false };
  }

  return {
    module: path.startsWith('/dashboard') ? 'dashboard' : 'academy',
    screen: path,
    learningMode: 'general',
    isRestrictedScreen: false,
    isFormalAssessment: false,
  };
}
