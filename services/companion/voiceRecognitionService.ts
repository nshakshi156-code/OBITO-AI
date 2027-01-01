import { Platform } from 'react-native';

import type { CompanionLanguage } from '@/types/companion.types';

export interface VoiceRecognitionCallbacks {
  onStart?: () => void;
  onPartial?: (text: string) => void;
  onFinal?: (text: string) => void;
  onEnd?: () => void;
  onError?: (code: string, message: string) => void;
}

interface WebSpeechResultItem {
  0: { transcript: string };
  isFinal: boolean;
}

interface WebSpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<WebSpeechResultItem> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type WebSpeechCtor = new () => WebSpeechRecognitionInstance;

function getWebSpeechCtor(): WebSpeechCtor | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: WebSpeechCtor;
    webkitSpeechRecognition?: WebSpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function languageToLocale(language: CompanionLanguage): string {
  if (language === 'Tamil') return 'ta-IN';
  if (language === 'Tanglish') return 'en-IN';
  return 'en-IN';
}

export function isSpeechRecognitionSupported(): boolean {
  return getWebSpeechCtor() !== null;
}

class VoiceRecognitionService {
  private instance: WebSpeechRecognitionInstance | null = null;
  private active = false;
  private deliveredFinal = false;

  start(language: CompanionLanguage, callbacks: VoiceRecognitionCallbacks): boolean {
    const Ctor = getWebSpeechCtor();
    if (!Ctor) {
      callbacks.onError?.(
        'UNSUPPORTED',
        'Live speech recognition is currently supported in Chromium/Edge/Safari web browsers. On Android Expo Go, please use Keyboard chat until a native speech dev build is installed.'
      );
      return false;
    }

    this.abort();
    const rec = new Ctor();
    rec.lang = languageToLocale(language);
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    this.deliveredFinal = false;

    rec.onstart = () => {
      this.active = true;
      callbacks.onStart?.();
    };

    rec.onresult = (event) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript ?? '';
        if (res.isFinal) {
          finalText += piece;
        } else {
          interim += piece;
        }
      }
      if (interim.trim()) {
        callbacks.onPartial?.(interim.trim());
      }
      if (finalText.trim() && !this.deliveredFinal) {
        this.deliveredFinal = true;
        callbacks.onFinal?.(finalText.trim());
      }
    };

    rec.onerror = (event) => {
      this.active = false;
      const code = event.error || 'UNKNOWN';
      const friendly =
        code === 'not-allowed' || code === 'service-not-allowed'
          ? 'Microphone permission was denied. Allow microphone access in your browser/device settings or use Keyboard chat.'
          : code === 'no-speech'
            ? 'No speech detected. Tap the microphone and try again.'
            : code === 'network'
              ? 'Network error during speech recognition. Check your internet connection.'
              : `Speech recognition error (${code}).`;
      callbacks.onError?.(code, friendly);
    };

    rec.onend = () => {
      this.active = false;
      this.instance = null;
      callbacks.onEnd?.();
    };

    try {
      this.instance = rec;
      rec.start();
      return true;
    } catch {
      this.active = false;
      this.instance = null;
      callbacks.onError?.('START_FAILED', 'Unable to start microphone capture.');
      return false;
    }
  }

  stop(): void {
    try {
      this.instance?.stop();
    } catch {
      // safe no-op
    }
    this.active = false;
  }

  abort(): void {
    try {
      this.instance?.abort();
    } catch {
      // safe no-op
    }
    this.active = false;
    this.instance = null;
  }

  isActive(): boolean {
    return this.active;
  }
}

export const voiceRecognitionService = new VoiceRecognitionService();
