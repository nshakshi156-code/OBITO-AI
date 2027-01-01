export type CompanionActivityState =
  | 'INITIALIZING'
  | 'IDLE'
  | 'REQUESTING_PERMISSION'
  | 'LISTENING'
  | 'TRANSCRIBING'
  | 'THINKING'
  | 'GENERATING'
  | 'SPEAKING'
  | 'INTERRUPTED'
  | 'PAUSED'
  | 'RECONNECTING'
  | 'OFFLINE'
  | 'ERROR';

export type CompanionVoiceMode = 'push-to-talk' | 'continuous';
export type CompanionVoiceProfile =
  | 'shinobi_mentor'
  | 'friendly_companion'
  | 'professional_teacher'
  | 'calm_assistant'
  | 'energetic_trainer';

export type CompanionDisplayMode = 'fullscreen' | 'mini' | 'conversation';
export type CompanionLanguage = 'English' | 'Tamil' | 'Tanglish';
export type CompanionAvatarVariant = 'obsidian-mask' | 'shinobi-portrait' | 'chibi';
export type CompanionParticleDensity = 'low' | 'medium' | 'high';
export type CompanionAnimationIntensity = 'subtle' | 'normal' | 'vivid';

export interface CompanionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  failed?: boolean;
  retryPrompt?: string;
}

export interface CompanionPreferences {
  language: CompanionLanguage;
  avatarVariant: CompanionAvatarVariant;
  backgroundEffects: boolean;
  particleDensity: CompanionParticleDensity;
  animationIntensity: CompanionAnimationIntensity;
  subtitlesVisible: boolean;
  floatingEnabled: boolean;
  reducedMotion: boolean;
  batterySaver: boolean;
  saveHistory: boolean;
  floatingX: number;
  floatingY: number;
}

/**
 * Extension interface prepared for Phase 3 facial animation & lip-sync assets.
 */
export interface CompanionExpressionHooks {
  expression?: 'neutral' | 'focused' | 'encouraging' | 'thinking' | 'speaking';
  mouthOpenRatio?: number;
  eyeGazeOffset?: { x: number; y: number };
}
