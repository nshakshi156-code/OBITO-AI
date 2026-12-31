import React, { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';

import { SharinganEnergyOrb, type OrbState } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { aiService, type LearningMode } from '@/services/api/aiService';
import type { OnboardingData } from '@/services/auth/onboardingService';

export interface SharinganVoiceViewProps {
  language: string;
  mode: LearningMode;
  student?: OnboardingData | null;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function SharinganVoiceView({
  language,
  mode,
  student,
}: SharinganVoiceViewProps) {
  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [transcript, setTranscript] = useState('');
  const [spokenReply, setSpokenReply] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const processVoiceQuery = async (text: string) => {
    const query = text.trim();
    if (!query) return;

    setErrorMsg('');
    setOrbState('processing');
    try {
      const res = await aiService.sendChat({
        message: query,
        mode,
        language,
        student: student ?? undefined,
      });

      setSpokenReply(res.reply);
      setOrbState('speaking');
      Speech.speak(res.reply, {
        language: language === 'Tamil' ? 'ta-IN' : language === 'Hindi' ? 'hi-IN' : 'en-US',
        onDone: () => setOrbState('idle'),
        onStopped: () => setOrbState('idle'),
        onError: () => setOrbState('idle'),
      });
    } catch (err) {
      setOrbState('idle');
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to process voice request.'
      );
    }
  };

  const handleStartListening = () => {
    setErrorMsg('');
    Speech.stop();

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };
      const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (RecognitionCtor) {
        const recognition = new RecognitionCtor();
        recognition.lang = language === 'Tamil' ? 'ta-IN' : language === 'Hindi' ? 'hi-IN' : 'en-US';
        recognition.interimResults = true;
        recognition.onresult = (event) => {
          const first = event.results[0]?.[0]?.transcript || '';
          setTranscript(first);
        };
        recognition.onerror = () => {
          setOrbState('idle');
          setErrorMsg('Microphone permission denied or speech recognition unavailable.');
        };
        recognition.onend = () => {
          setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));
        };
        recognitionRef.current = recognition;
        setOrbState('listening');
        recognition.start();
        return;
      }
    }

    setErrorMsg(
      'Live browser SpeechRecognition is unavailable on this device. Type your question below and tap Ask with Voice.'
    );
  };

  const handleStop = () => {
    recognitionRef.current?.stop();
    Speech.stop();
    setOrbState('idle');
    if (transcript.trim() && orbState === 'listening') {
      void processVoiceQuery(transcript);
    }
  };

  const stateLabel =
    orbState === 'listening'
      ? 'Listening to your question...'
      : orbState === 'processing'
        ? 'Sharingan AI is processing...'
        : orbState === 'speaking'
          ? 'Speaking response...'
          : 'Tap Microphone to Begin';

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.orbStage}>
        <SharinganEnergyOrb size={210} state={orbState} />
        <Text style={styles.stateLabel}>{stateLabel}</Text>
      </View>

      {errorMsg ? <ErrorMessage title="Voice Assistant" message={errorMsg} /> : null}

      <View style={styles.controlsRow}>
        {orbState === 'idle' ? (
          <PrimaryButton
            title="Start Listening"
            icon={<Ionicons name="mic" size={18} color={THEME.colors.textPrimary} />}
            onPress={handleStartListening}
            style={styles.flexBtn}
          />
        ) : (
          <SecondaryButton
            title={orbState === 'speaking' ? 'Stop Speaking' : 'Stop & Send'}
            icon={<Ionicons name="stop-circle-outline" size={18} color={THEME.colors.crimsonGlow} />}
            onPress={handleStop}
            style={styles.flexBtn}
          />
        )}
      </View>

      <GlassCard style={styles.card}>
        <Text style={styles.cardLabel}>Voice Transcript / Quick Prompt</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={transcript}
            onChangeText={setTranscript}
            placeholder="Speak or type a question for spoken reply..."
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.input}
          />
          <PrimaryButton
            title="Ask"
            onPress={() => void processVoiceQuery(transcript)}
            style={styles.askBtn}
          />
        </View>
      </GlassCard>

      {spokenReply ? (
        <GlassCard style={styles.card}>
          <Text style={styles.cardLabel}>Spoken AI Response</Text>
          <Text style={styles.replyText}>{spokenReply}</Text>
        </GlassCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  orbStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: THEME.spacing.lg,
    gap: THEME.spacing.md,
  },
  stateLabel: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 15,
    letterSpacing: 0.8,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  card: {
    gap: THEME.spacing.sm,
  },
  cardLabel: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
    letterSpacing: 0.8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 44,
    backgroundColor: THEME.colors.deepBlack,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: 12,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
  },
  askBtn: {
    minHeight: 44,
  },
  replyText: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
});
