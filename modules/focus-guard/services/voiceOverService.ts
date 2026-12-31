import * as Speech from 'expo-speech';

export type FocusVoiceEvent =
  | 'session_started'
  | 'protection_activated'
  | 'distraction_detected'
  | 'checkpoint_intro'
  | 'question_begins'
  | 'answer_submitted'
  | 'feedback_incorrect'
  | 'feedback_correct'
  | 'final_question_completed'
  | 'exam_results'
  | 'break_unlocked'
  | 'break_countdown_warning'
  | 'break_expired'
  | 'next_session_reminder';

export const VOICE_OVER_SCRIPTS: Record<FocusVoiceEvent, string> = {
  session_started:
    'The Shinobi study session has begun. Silence the noise around you and focus on your lesson.',
  protection_activated:
    'Focus shield is now active. Distracting apps are guarded while essential communication remains open.',
  distraction_detected:
    'Shinobi, your mission is still active. Return to your lesson and complete your Chunin Exam before your planned break.',
  checkpoint_intro:
    'Time for your Chunin Exam checkpoint. Ten reasoning questions stand between you and your planned break.',
  question_begins: 'Read the premises carefully. Look past surface traps before choosing your answer.',
  answer_submitted: 'Your response is locked in. Stay composed and move forward.',
  feedback_incorrect:
    'Not quite. Examine the underlying assumption you missed and refine your reasoning.',
  feedback_correct: 'Sharp judgment, Shinobi. Your reasoning holds firm.',
  final_question_completed:
    'All ten questions are complete. Submitting your Chunin Exam for evaluation.',
  exam_results:
    'Your Chunin Exam evaluation is ready. Review your strengths and weak concepts.',
  break_unlocked:
    'Checkpoint verified by the Academy. Your planned break is now unlocked.',
  break_countdown_warning:
    'One minute remains in your planned break, Shinobi. Prepare to return to training.',
  break_expired: 'Your planned break has ended. Step back into the academy when ready.',
  next_session_reminder:
    'Ready for your next training block, Shinobi? Select your next lesson to begin.',
};

export interface VoiceOverSettings {
  enabled: boolean;
  muted: boolean;
  volume: number; // 0.0 to 1.0
  rate: number;
  pitch: number;
}

class ObitoVoiceOverController {
  private settings: VoiceOverSettings = {
    enabled: true,
    muted: false,
    volume: 0.9,
    rate: 0.9,
    pitch: 0.85,
  };

  private captionListener: ((caption: string | null) => void) | null = null;

  setCaptionListener(listener: ((caption: string | null) => void) | null) {
    this.captionListener = listener;
  }

  getSettings(): VoiceOverSettings {
    return { ...this.settings };
  }

  updateSettings(partial: Partial<VoiceOverSettings>): VoiceOverSettings {
    this.settings = { ...this.settings, ...partial };
    if (this.settings.muted || !this.settings.enabled) {
      this.stop();
    }
    return this.getSettings();
  }

  speak(event: FocusVoiceEvent, customLine?: string): string {
    const line = customLine ?? VOICE_OVER_SCRIPTS[event];
    this.captionListener?.(line);

    if (!this.settings.enabled || this.settings.muted || this.settings.volume <= 0) {
      return line;
    }

    try {
      Speech.stop();
      Speech.speak(line, {
        language: 'en-US',
        pitch: this.settings.pitch,
        rate: this.settings.rate,
        volume: this.settings.volume,
      });
    } catch {
      // Safe fallback when speech synthesis is unavailable; caption remains visible
    }
    return line;
  }

  stop() {
    try {
      Speech.stop();
    } catch {
      // Ignore if speech not initialized
    }
  }
}

export const obitoVoiceOver = new ObitoVoiceOverController();
