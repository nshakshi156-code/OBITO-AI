export type ActionPermissionLevel = 'LOW_RISK' | 'CONFIRM_REQUIRED' | 'PROHIBITED';

export interface RegisteredCompanionAction {
  actionId: string;
  label: string;
  permission: ActionPermissionLevel;
  route?: string;
  description: string;
}

/**
 * Trusted allowlist of student-facing OBITO LIVE actions.
 * Gemini or uploaded documents can NEVER register new routes or execute arbitrary code.
 */
export const COMPANION_ACTION_REGISTRY: Record<string, RegisteredCompanionAction> = {
  OPEN_HOME: { actionId: 'OPEN_HOME', label: 'Academy Lobby', permission: 'LOW_RISK', route: '/dashboard', description: 'Open the main dashboard.' },
  OPEN_PROFILE: { actionId: 'OPEN_PROFILE', label: 'Student Profile', permission: 'LOW_RISK', route: '/dashboard/profile', description: 'Open your student profile.' },
  OPEN_SHARINGAN_AI: { actionId: 'OPEN_SHARINGAN_AI', label: 'Sharingan AI', permission: 'LOW_RISK', route: '/modules/sharingan-ai', description: 'Open Sharingan AI tutor.' },
  OPEN_WHITEBOARD: { actionId: 'OPEN_WHITEBOARD', label: 'AI Whiteboard', permission: 'LOW_RISK', route: '/modules/sharingan-ai', description: 'Open Sharingan AI Visual Classroom.' },
  OPEN_STUDY_PLANNER: { actionId: 'OPEN_STUDY_PLANNER', label: 'Shinobi Missions', permission: 'LOW_RISK', route: '/modules/shinobi-missions', description: 'Open study planner and daily missions.' },
  OPEN_CURRICULUM: { actionId: 'OPEN_CURRICULUM', label: 'My Learning', permission: 'LOW_RISK', route: '/modules/curriculum', description: 'Open curriculum and subjects.' },
  OPEN_NOTES: { actionId: 'OPEN_NOTES', label: 'Scrolls of Knowledge', permission: 'LOW_RISK', route: '/modules/scrolls', description: 'Open smart notes.' },
  OPEN_LIBRARY: { actionId: 'OPEN_LIBRARY', label: 'Kamui Library', permission: 'LOW_RISK', route: '/modules/kamui-library', description: 'Open document library.' },
  OPEN_QUIZ: { actionId: 'OPEN_QUIZ', label: 'Infinite Tsukuyomi', permission: 'LOW_RISK', route: '/modules/tsukuyomi', description: 'Open quiz arena.' },
  OPEN_EXAM_HALL: { actionId: 'OPEN_EXAM_HALL', label: 'Hokage Exam Hall', permission: 'LOW_RISK', route: '/modules/hokage-exam', description: 'Open mock examinations.' },
  OPEN_GAME_FORGE: { actionId: 'OPEN_GAME_FORGE', label: 'Shinobi Game Forge', permission: 'LOW_RISK', route: '/modules/game-forge', description: 'Open AI Game Forge.' },
  OPEN_FORGE_MODE: { actionId: 'OPEN_FORGE_MODE', label: 'Forge Mode', permission: 'LOW_RISK', route: '/modules/forge-mode', description: 'Open creative & coding Forge Mode.' },
  OPEN_TRAINING_GROUND: { actionId: 'OPEN_TRAINING_GROUND', label: 'Training Ground Labs', permission: 'LOW_RISK', route: '/modules/training-ground', description: 'Open Kamui Dimension virtual laboratories.' },
  OPEN_FOCUS_GUARD: { actionId: 'OPEN_FOCUS_GUARD', label: 'Shinobi Focus Guard', permission: 'LOW_RISK', route: '/modules/focus-guard', description: 'Open Focus Guard.' },
  OPEN_PROGRESS: { actionId: 'OPEN_PROGRESS', label: 'Rinnegan Analytics', permission: 'LOW_RISK', route: '/modules/rinnegan', description: 'Open progress analytics.' },
  OPEN_RANKS: { actionId: 'OPEN_RANKS', label: 'Rank System', permission: 'LOW_RISK', route: '/modules/power-evolution', description: 'Open rank progression and achievements.' },
  OPEN_LEADERBOARDS: { actionId: 'OPEN_LEADERBOARDS', label: 'Leaderboards', permission: 'LOW_RISK', route: '/modules/leaderboards', description: 'Open leaderboards.' },
  OPEN_COMMUNITY: { actionId: 'OPEN_COMMUNITY', label: 'Akatsuki Community', permission: 'LOW_RISK', route: '/modules/akatsuki', description: 'Open study groups and community.' },
  OPEN_QUEST: { actionId: 'OPEN_QUEST', label: 'Shinobi Quest', permission: 'LOW_RISK', route: '/modules/shinobi-quest', description: 'Open learning adventure map.' },
  OPEN_ARCADE: { actionId: 'OPEN_ARCADE', label: 'Shinobi Arcade', permission: 'LOW_RISK', route: '/modules/shinobi-arcade', description: 'Open learning arcade.' },
  OPEN_SETTINGS: { actionId: 'OPEN_SETTINGS', label: 'Academy Settings', permission: 'LOW_RISK', route: '/settings', description: 'Open settings.' },
  STOP_SPEAKING: { actionId: 'STOP_SPEAKING', label: 'Stop Speaking', permission: 'LOW_RISK', description: 'Immediately stop voice playback.' },
  CLEAR_CONVERSATION: { actionId: 'CLEAR_CONVERSATION', label: 'Clear Conversation', permission: 'CONFIRM_REQUIRED', description: 'Clear active chat messages (requires confirmation).' },
};

export interface ActionHistoryEntry {
  id: string;
  actionId: string;
  label: string;
  status: 'COMPLETED' | 'BLOCKED' | 'CANCELLED' | 'AWAITING_CONFIRMATION';
  timestamp: number;
}
