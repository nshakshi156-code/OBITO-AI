import * as Speech from 'expo-speech';

import { formatTextForSpeech } from '@/services/companion/speechFormattingService';
import type { CompanionLanguage } from '@/types/companion.types';

export type CompanionVoiceProfileId =
  | 'shinobi_mentor'
  | 'friendly_companion'
  | 'professional_teacher'
  | 'calm_assistant'
  | 'energetic_trainer';

export interface VoiceProfileConfig {
  id: CompanionVoiceProfileId;
  label: string;
  description: string;
  rate: number;
  pitch: number;
}

export const VOICE_PROFILES: Record<CompanionVoiceProfileId, VoiceProfileConfig> = {
  shinobi_mentor: {
    id: 'shinobi_mentor',
    label: 'Shinobi Mentor',
    description: 'Calm, confident, measured guidance',
    rate: 0.9,
    pitch: 0.9,
  },
  friendly_companion: {
    id: 'friendly_companion',
    label: 'Friendly Companion',
    description: 'Warm, natural everyday tone',
    rate: 0.98,
    pitch: 1.0,
  },
  professional_teacher: {
    id: 'professional_teacher',
    label: 'Professional Teacher',
    description: 'Clear, structured pacing',
    rate: 0.94,
    pitch: 0.98,
  },
  calm_assistant: {
    id: 'calm_assistant',
    label: 'Calm Study Assistant',
    description: 'Gentle and relaxed for focus sessions',
    rate: 0.85,
    pitch: 0.92,
  },
  energetic_trainer: {
    id: 'energetic_trainer',
    label: 'Energetic Trainer',
    description: 'Upbeat, motivating delivery',
    rate: 1.06,
    pitch: 1.06,
  },
};

export interface SpeakOptions {
  language: CompanionLanguage;
  profileId: CompanionVoiceProfileId;
  rateOverride?: number;
  onStart?: () => void;
  onDone?: () => void;
  onInterrupted?: () => void;
  onError?: () => void;
}

class VoiceSynthesisService {
  private speaking = false;

  async speak(rawText: string, options: SpeakOptions): Promise<void> {
    await this.stop();
    const spoken = formatTextForSpeech(rawText);
    if (!spoken) {
      options.onDone?.();
      return;
    }

    const profile = VOICE_PROFILES[options.profileId] ?? VOICE_PROFILES.shinobi_mentor;
    const langCode = options.language === 'Tamil' ? 'ta-IN' : 'en-IN';
    const rate = Math.max(0.65, Math.min(1.4, options.rateOverride ?? profile.rate));

    this.speaking = true;
    options.onStart?.();

    Speech.speak(spoken, {
      language: langCode,
      rate,
      pitch: profile.pitch,
      onDone: () => {
        this.speaking = false;
        options.onDone?.();
      },
      onStopped: () => {
        this.speaking = false;
        options.onInterrupted?.();
      },
      onError: () => {
        this.speaking = false;
        options.onError?.();
      },
    });
  }

  async stop(): Promise<void> {
    if (this.speaking) {
      this.speaking = false;
    }
    try {
      await Speech.stop();
    } catch {
      // safe no-op
    }
  }

  isSpeaking(): boolean {
    return this.speaking;
  }
}

export const voiceSynthesisService = new VoiceSynthesisService();
