import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';

import { ActivationSequence } from '@/components/companion/ActivationSequence';
import { CompanionAvatar } from '@/components/companion/CompanionAvatar';
import { CompanionBackground } from '@/components/companion/CompanionBackground';
import { CompanionSettingsModal } from '@/components/companion/CompanionSettingsModal';
import { EnergyVortex } from '@/components/companion/EnergyVortex';
import { HolographicPlatform } from '@/components/companion/HolographicPlatform';
import { MemoryDashboardModal } from '@/components/companion/MemoryDashboardModal';
import { QuickActionTray } from '@/components/companion/QuickActionTray';
import { ScreenContainer } from '@/components/common';
import { FONT_FAMILIES } from '@/constants/theme';
import {
  EXPRESSION_SPECS,
  resolveExpressionForContext,
} from '@/services/companion/avatarExpressionController';
import { aiService } from '@/services/api/aiService';
import {
  type ActionHistoryEntry,
  type RegisteredCompanionAction,
} from '@/services/companion/companionActionRegistry';
import {
  buildCompanionPrompt,
  detectMemoryCommand,
  selectRelevantMemories,
} from '@/services/companion/companionBrainService';
import { recognizeCompanionAction } from '@/services/companion/companionIntentService';
import { selectTeachingGesture } from '@/services/companion/companionMotionEngine';
import {
  isSpeechRecognitionSupported,
  voiceRecognitionService,
} from '@/services/companion/voiceRecognitionService';
import { voiceSynthesisService } from '@/services/companion/voiceSynthesisService';
import { useAppStore } from '@/stores/useAppStore';
import { useCompanionMemoryStore } from '@/stores/useCompanionMemoryStore';
import { useCompanionStore } from '@/stores/useCompanionStore';
import type {
  CompanionActivityState,
  CompanionDisplayMode,
  CompanionMessage,
} from '@/types/companion.types';

function buildGreeting(name: string, language: 'English' | 'Tamil' | 'Tanglish'): string {
  const safeName = name && name !== 'Shinobi Student' ? name : 'Shinobi';
  if (language === 'Tamil') {
    return `வணக்கம் ${safeName}! இன்னைக்கு எந்த பாடம் படிக்க ஆரம்பிக்கலாமா?`;
  }
  if (language === 'Tanglish') {
    return `Hey ${safeName}, inniku endha subject padikalam?`;
  }
  return `Welcome back, ${safeName}. Ready for today's training?`;
}

const STATE_LABELS: Record<CompanionActivityState, { label: string; color: string }> = {
  INITIALIZING: { label: 'INITIALIZING', color: '#ADB5C5' },
  IDLE: { label: 'READY', color: '#22C55E' },
  REQUESTING_PERMISSION: { label: 'REQUESTING MIC', color: '#F59E0B' },
  LISTENING: { label: 'LISTENING...', color: '#FF304F' },
  TRANSCRIBING: { label: 'TRANSCRIBING', color: '#8B5CF6' },
  THINKING: { label: 'THINKING...', color: '#8B5CF6' },
  GENERATING: { label: 'GENERATING...', color: '#8B5CF6' },
  SPEAKING: { label: 'SPEAKING', color: '#FF304F' },
  INTERRUPTED: { label: 'INTERRUPTED', color: '#F59E0B' },
  PAUSED: { label: 'PAUSED', color: '#F59E0B' },
  RECONNECTING: { label: 'RECONNECTING', color: '#F59E0B' },
  OFFLINE: { label: 'OFFLINE', color: '#94A3B8' },
  ERROR: { label: 'ERROR', color: '#FF304F' },
};

export default function ObitoLiveScreen() {
  const router = useRouter();
  const student = useAppStore((s) => s.student);
  const onboarding = useAppStore((s) => s.onboarding);
  const prefs = useCompanionStore();
  const memoryStore = useCompanionMemoryStore();

  const [mode, setMode] = useState<CompanionDisplayMode>('fullscreen');
  const [activity, setActivity] = useState<CompanionActivityState>('INITIALIZING');
  const [backendConnected, setBackendConnected] = useState<boolean | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [showActivation, setShowActivation] = useState(true);
  const [speakerEnabled, setSpeakerEnabled] = useState(prefs.autoSpeak);
  const [partialTranscript, setPartialTranscript] = useState('');
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<CompanionMessage[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<RegisteredCompanionAction | null>(null);
  const [actionHistory, setActionHistory] = useState<ActionHistoryEntry[]>([]);

  const requestIdRef = useRef(0);
  const startListeningRef = useRef<() => void>(() => {});
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const greeting = buildGreeting(student.displayName || student.fullName, prefs.language);

  useEffect(() => {
    let active = true;
    aiService
      .getStatus()
      .then((res) => {
        if (!active) return;
        const ok = Boolean(res?.configured);
        setBackendConnected(ok);
        setActivity(ok ? 'IDLE' : 'OFFLINE');
      })
      .catch(() => {
        if (!active) return;
        setBackendConnected(false);
        setActivity('OFFLINE');
      });
    const appSub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        voiceRecognitionService.abort();
        void voiceSynthesisService.stop();
        setPartialTranscript('');
        setActivity((prev) => (prev === 'LISTENING' || prev === 'SPEAKING' ? 'PAUSED' : prev));
      }
    });
    return () => {
      active = false;
      appSub.remove();
      voiceRecognitionService.abort();
      void voiceSynthesisService.stop();
    };
  }, []);

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');
  const { expression, gesture } = resolveExpressionForContext(activity, lastAssistantMsg?.content);
  const exprMeta = EXPRESSION_SPECS[expression];
  const teachingGesture = selectTeachingGesture(lastAssistantMsg?.content);

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || activity === 'THINKING') return;

      setNoticeText(null);
      const intent = recognizeCompanionAction(text);
      if (intent?.kind === 'prohibited') {
        setNoticeText(intent.reason);
        setActionHistory((prev) => [
          { id: `act-${Date.now()}`, actionId: 'BLOCKED', label: text.slice(0, 40), status: 'BLOCKED', timestamp: Date.now() },
          ...prev.slice(0, 19),
        ]);
        setInput('');
        return;
      }
      if (intent?.kind === 'language') {
        prefs.setLanguage(intent.language);
        setNoticeText(intent.spokenReply);
        setInput('');
        if (speakerEnabled) {
          void voiceSynthesisService.speak(intent.spokenReply, {
            language: intent.language,
            profileId: prefs.voiceProfile,
          });
        }
        return;
      }
      if (intent?.kind === 'action') {
        setInput('');
        if (intent.action.permission === 'CONFIRM_REQUIRED') {
          setPendingAction(intent.action);
          setActionHistory((prev) => [
            { id: `act-${Date.now()}`, actionId: intent.action.actionId, label: intent.action.label, status: 'AWAITING_CONFIRMATION', timestamp: Date.now() },
            ...prev.slice(0, 19),
          ]);
          return;
        }
        if (intent.action.actionId === 'STOP_SPEAKING') {
          void voiceSynthesisService.stop();
          setActivity(backendConnected ? 'IDLE' : 'OFFLINE');
          setNoticeText(intent.spokenReply);
        } else if (intent.action.route) {
          setNoticeText(intent.spokenReply);
          router.push(intent.action.route as never);
        }
        setActionHistory((prev) => [
          { id: `act-${Date.now()}`, actionId: intent.action.actionId, label: intent.action.label, status: 'COMPLETED', timestamp: Date.now() },
          ...prev.slice(0, 19),
        ]);
        return;
      }

      const memCmd = detectMemoryCommand(text);
      if (memCmd?.action === 'temporary') {
        memoryStore.setTemporaryMode(true);
        setNoticeText('Temporary Chat Mode enabled — no new AI memories will be saved.');
      } else if (memCmd?.action === 'save') {
        const saved = memoryStore.addMemory(memCmd.content, memCmd.category);
        setNoticeText(
          saved
            ? `Saved to MY AI MEMORY: "${memCmd.content}"`
            : memoryStore.temporaryMode || !memoryStore.memoryEnabled
              ? 'Memory storage is paused or in Temporary Mode.'
              : 'Already saved in MY AI MEMORY.'
        );
      }

      const relevantMemories = memoryStore.memoryEnabled && !memoryStore.temporaryMode
        ? selectRelevantMemories(text, memoryStore.memories, 5)
        : [];
      const contextualPrompt = buildCompanionPrompt({
        userMessage: text,
        personality: memoryStore.personality,
        language: prefs.language,
        studentName: student.displayName || student.fullName,
        grade: onboarding?.educationLevel,
        subjects: onboarding?.subjects,
        relevantMemories,
      });

      const userMsg: CompanionMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setActivity('THINKING');

      const currentReq = ++requestIdRef.current;
      try {
        const res = await aiService.sendChat({
          message: contextualPrompt,
          mode: 'simple',
          language: prefs.language,
          subject: onboarding?.subjects?.[0] || 'General',
          student: onboarding ?? undefined,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        });
        if (requestIdRef.current !== currentReq) return;

        const replyMsg: CompanionMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          timestamp: Date.now(),
        };
        setMessages((prev) => [...prev, replyMsg]);
        setBackendConnected(true);

        if (speakerEnabled) {
          void voiceSynthesisService.speak(res.reply, {
            language: prefs.language,
            profileId: prefs.voiceProfile,
            onStart: () => setActivity('SPEAKING'),
            onDone: () => {
              if (prefs.voiceMode === 'continuous' && isSpeechRecognitionSupported()) {
                startListeningRef.current();
              } else {
                setActivity('IDLE');
              }
            },
            onInterrupted: () => setActivity('IDLE'),
            onError: () => setActivity('IDLE'),
          });
        } else {
          setActivity('IDLE');
        }
      } catch (err) {
        if (requestIdRef.current !== currentReq) return;
        const msg = err instanceof Error ? err.message : 'Unable to reach Gemini backend.';
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content: msg,
            timestamp: Date.now(),
            failed: true,
            retryPrompt: text,
          },
        ]);
        setActivity('ERROR');
      }
    },
    [activity, messages, onboarding, prefs.language, speakerEnabled]
  );

  const handleCancelRequest = () => {
    requestIdRef.current += 1;
    void Speech.stop();
    setActivity('INTERRUPTED');
    setTimeout(() => setActivity(backendConnected ? 'IDLE' : 'OFFLINE'), 350);
  };

  const startListening = useCallback(() => {
    setNoticeText(null);
    setPartialTranscript('');
    setActivity('REQUESTING_PERMISSION');

    const started = voiceRecognitionService.start(prefs.language, {
      onStart: () => setActivity('LISTENING'),
      onPartial: (chunk) => setPartialTranscript(chunk),
      onFinal: (finalText) => {
        setPartialTranscript('');
        void sendPrompt(finalText);
      },
      onEnd: () => {
        setActivity((prev) => (prev === 'LISTENING' ? 'IDLE' : prev));
      },
      onError: (_, friendly) => {
        setPartialTranscript('');
        setNoticeText(friendly);
        setActivity(backendConnected ? 'IDLE' : 'OFFLINE');
      },
    });
    if (!started) {
      setActivity(backendConnected ? 'IDLE' : 'OFFLINE');
    }
  }, [backendConnected, prefs.language, sendPrompt]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const handleMicPress = () => {
    // Barge-in / tap-to-interrupt when AI is speaking or thinking
    if (activity === 'SPEAKING' || activity === 'THINKING') {
      requestIdRef.current += 1;
      void voiceSynthesisService.stop();
      setActivity('INTERRUPTED');
      setTimeout(() => startListening(), 120);
      return;
    }
    if (activity === 'LISTENING') {
      voiceRecognitionService.stop();
      setActivity(backendConnected ? 'IDLE' : 'OFFLINE');
      return;
    }
    startListening();
  };

  const handleCopy = async (id: string, content: string) => {
    await Clipboard.setStringAsync(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  const statusMeta = STATE_LABELS[activity];

  return (
    <ScreenContainer padded={false}>
      <CompanionBackground
        state={activity}
        effectsEnabled={prefs.backgroundEffects}
        particleDensity={prefs.particleDensity}
        reducedMotion={prefs.reducedMotion}
        batterySaver={prefs.batterySaver}
      />

      {/* TOP NAVIGATION — Minimal cinematic overlay */}
      <View style={[styles.topBar, { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20 }]}>
        <Pressable
          onPress={() => {
            void Speech.stop();
            router.back();
          }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.iconBtn}
        >
          <Ionicons name="chevron-back" size={22} color="#F8FAFC" />
        </Pressable>

        <View style={styles.titleCenter}>
          <Text style={styles.title}>
            OBITO <Text style={{ color: '#EC153B' }}>LIVE</Text>
          </Text>
          <View style={styles.connRow}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor:
                    backendConnected === true
                      ? '#22C55E'
                      : backendConnected === false
                        ? '#94A3B8'
                        : '#F59E0B',
                },
              ]}
            />
            <Text style={styles.connText}>
              {backendConnected === true
                ? `${statusMeta.label} • ${exprMeta.label}`
                : backendConnected === false
                  ? 'OFFLINE'
                  : 'CONNECTING'}
            </Text>
          </View>
        </View>

        <View style={styles.rightActions}>
          <Pressable
            onPress={() => setMemoryOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open MY AI MEMORY"
            style={styles.iconBtn}
          >
            <Ionicons name="sparkles-outline" size={19} color="#C4B5FD" />
          </Pressable>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open OBITO LIVE settings"
            style={styles.iconBtn}
          >
            <Ionicons name="settings-outline" size={20} color="#F8FAFC" />
          </Pressable>
        </View>
      </View>

      {/* MINI MODE */}
      {mode === 'mini' ? (
        <View style={styles.miniContainer}>
          <View style={styles.miniCard}>
            <View style={styles.miniRow}>
              <View style={styles.miniDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.miniTitle}>OBITO LIVE — Minimized</Text>
                <Text numberOfLines={1} style={styles.miniSub}>
                  {lastAssistantMsg?.content || greeting}
                </Text>
              </View>
              <Pressable onPress={() => setMode('fullscreen')} style={styles.miniBtn}>
                <Text style={styles.miniBtnText}>Expand</Text>
              </Pressable>
              <Pressable onPress={() => setMode('conversation')} style={styles.miniBtn}>
                <Text style={styles.miniBtnText}>Chat</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* FULL-SCREEN CINEMATIC STAGE */}
      {mode === 'fullscreen' ? (
        <View style={{ flex: 1, width: '100%' }}>
          <CompanionAvatar
            state={activity}
            variant={prefs.avatarVariant}
            animationIntensity={prefs.animationIntensity}
            reducedMotion={prefs.reducedMotion}
            batterySaver={prefs.batterySaver}
            expression={expression}
            gesture={gesture}
          />
          <HolographicPlatform
            state={activity}
            reducedMotion={prefs.reducedMotion}
            batterySaver={prefs.batterySaver}
          />
          <EnergyVortex
            state={activity}
            reducedMotion={prefs.reducedMotion}
            batterySaver={prefs.batterySaver}
          />

          {/* Lower overlay subtitles & contextual actions */}
          <View style={styles.lowerOverlay}>
            {prefs.subtitlesVisible ? (
              <Text numberOfLines={3} style={styles.cinematicSubtitle}>
                {partialTranscript
                  ? `You: “${partialTranscript}”`
                  : lastAssistantMsg?.content || greeting}
              </Text>
            ) : null}

            {noticeText ? (
              <View style={styles.noticeBox}>
                <Text style={styles.noticeText}>{noticeText}</Text>
              </View>
            ) : null}

            {pendingAction ? (
              <View style={[styles.noticeBox, { borderColor: '#EC153B', backgroundColor: 'rgba(116,14,36,0.45)', gap: 8 }]}>
                <Text style={[styles.noticeText, { color: '#F8FAFC', fontFamily: FONT_FAMILIES.nav }]}>
                  Confirm: {pendingAction.label} — {pendingAction.description}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
                  <Pressable
                    onPress={() => {
                      if (pendingAction.actionId === 'CLEAR_CONVERSATION') {
                        setMessages([]);
                      }
                      setActionHistory((prev) => [
                        { id: `act-${Date.now()}`, actionId: pendingAction.actionId, label: pendingAction.label, status: 'COMPLETED', timestamp: Date.now() },
                        ...prev.slice(0, 19),
                      ]);
                      setPendingAction(null);
                      setNoticeText('Action completed.');
                    }}
                    style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: '#EC153B' }}
                  >
                    <Text style={{ fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: '#F8FAFC' }}>CONFIRM</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setActionHistory((prev) => [
                        { id: `act-${Date.now()}`, actionId: pendingAction.actionId, label: pendingAction.label, status: 'CANCELLED', timestamp: Date.now() },
                        ...prev.slice(0, 19),
                      ]);
                      setPendingAction(null);
                      setNoticeText('Action cancelled.');
                    }}
                    style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(248,250,252,0.3)' }}
                  >
                    <Text style={{ fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: '#ADB5C5' }}>CANCEL</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Pressable
                onPress={() => router.push('/modules/sharingan-ai' as never)}
                style={styles.shortcutToggle}
                accessibilityRole="button"
              >
                <Ionicons name="easel-outline" size={14} color="#8B5CF6" />
                <Text style={styles.shortcutToggleText}>
                  Classroom • {teachingGesture.label}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setShowShortcuts((v) => !v)}
                style={styles.shortcutToggle}
                accessibilityRole="button"
              >
                <Ionicons name="sparkles-outline" size={14} color="#FF304F" />
                <Text style={styles.shortcutToggleText}>
                  {showShortcuts ? 'Hide Actions' : 'Quick Actions'}
                </Text>
              </Pressable>
              {activity === 'THINKING' ? (
                <Pressable onPress={handleCancelRequest} style={styles.cancelChip}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
              ) : null}
            </View>

            {showShortcuts ? (
              <ScrollView style={{ maxHeight: 210, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
                <QuickActionTray
                  onNavigate={(route) => router.push(route as never)}
                  onPrompt={(p) => {
                    setShowShortcuts(false);
                    setMode('conversation');
                    void sendPrompt(p);
                  }}
                />
              </ScrollView>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* CONVERSATION MODE */}
      {mode === 'conversation' ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            ref={scrollRef}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
            contentContainerStyle={styles.chatScroll}
          >
            {messages.length === 0 ? (
              <View style={styles.emptyChat}>
                <Text style={styles.emptyTitle}>{greeting}</Text>
                <Text style={styles.emptySub}>
                  Ask any doubt in English, Tamil, or Tanglish — connected to your Gemini backend.
                </Text>
              </View>
            ) : null}

            {messages.map((m) => (
              <View
                key={m.id}
                style={[
                  styles.msgBubble,
                  m.role === 'user' ? styles.userBubble : styles.aiBubble,
                  m.failed && styles.failedBubble,
                ]}
              >
                <Text style={styles.msgText}>{m.content}</Text>
                <View style={styles.msgActions}>
                  <Pressable
                    onPress={() => void handleCopy(m.id, m.content)}
                    accessibilityLabel="Copy message"
                  >
                    <Text style={styles.msgActionText}>
                      {copiedId === m.id ? 'Copied' : 'Copy'}
                    </Text>
                  </Pressable>
                  {m.failed && m.retryPrompt ? (
                    <Pressable onPress={() => void sendPrompt(m.retryPrompt!)}>
                      <Text style={[styles.msgActionText, { color: '#FF304F' }]}>Retry</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.composerRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={`Ask OBITO LIVE (${prefs.language})...`}
              placeholderTextColor="#ADB5C5"
              onSubmitEditing={() => void sendPrompt(input)}
              style={styles.composerInput}
            />
            <Pressable
              onPress={() => void sendPrompt(input)}
              disabled={activity === 'THINKING' || !input.trim()}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              style={styles.sendBtn}
            >
              <Ionicons name="send" size={18} color="#F8FAFC" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      ) : null}

      {/* BOTTOM CONTROL BAR — 5 circular Panther Raj-style controls */}
      <View style={styles.bottomBar}>
        <Pressable
          onPress={() => setMode((m) => (m === 'conversation' ? 'fullscreen' : 'conversation'))}
          accessibilityRole="button"
          accessibilityLabel="Toggle keyboard conversation mode"
          style={styles.smallCtrl}
        >
          <Ionicons
            name={mode === 'conversation' ? 'person-outline' : 'keypad-outline'}
            size={20}
            color="#F8FAFC"
          />
        </Pressable>

        <Pressable
          onPress={() => {
            if (speakerEnabled) void voiceSynthesisService.stop();
            setSpeakerEnabled((v) => !v);
          }}
          accessibilityRole="button"
          accessibilityLabel="Toggle read-aloud speaker"
          style={styles.smallCtrl}
        >
          <Ionicons
            name={speakerEnabled ? 'volume-high-outline' : 'volume-mute-outline'}
            size={20}
            color={speakerEnabled ? '#22C55E' : '#ADB5C5'}
          />
        </Pressable>

        <Pressable
          onPress={handleMicPress}
          accessibilityRole="button"
          accessibilityLabel="Speak with OBITO LIVE"
          style={styles.micOuter}
        >
          <LinearGradient colors={['#FF304F', '#EC153B', '#740E24']} style={styles.micInner}>
            <Ionicons name={activity === 'LISTENING' ? 'mic' : 'mic-outline'} size={28} color="#F8FAFC" />
          </LinearGradient>
        </Pressable>

        <Pressable
          onPress={() => setMode('conversation')}
          accessibilityRole="button"
          accessibilityLabel="Conversation history"
          style={styles.smallCtrl}
        >
          <Ionicons name="chatbubbles-outline" size={20} color="#F8FAFC" />
        </Pressable>

        <Pressable
          onPress={() => {
            voiceRecognitionService.abort();
            void voiceSynthesisService.stop();
            router.back();
          }}
          accessibilityRole="button"
          accessibilityLabel="End session"
          style={[styles.smallCtrl, { borderColor: 'rgba(236, 21, 59, 0.55)' }]}
        >
          <Ionicons name="close" size={22} color="#FF304F" />
        </Pressable>
      </View>

      <CompanionSettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onClearHistory={() => {
          setMessages([]);
          setSettingsOpen(false);
        }}
      />
      <MemoryDashboardModal visible={memoryOpen} onClose={() => setMemoryOpen(false)} />
      {showActivation ? (
        <ActivationSequence
          reducedMotion={prefs.reducedMotion}
          onComplete={() => setShowActivation(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(24, 27, 38, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(248, 250, 252, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightActions: { flexDirection: 'row', gap: 8 },
  titleCenter: { alignItems: 'center', gap: 2 },
  title: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 18, color: '#F8FAFC', letterSpacing: 2 },
  connRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  connText: { fontFamily: FONT_FAMILIES.nav, fontSize: 10.5, letterSpacing: 1.2, color: '#ADB5C5' },
  fullScroll: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 14,
  },
  lowerOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 10,
  },
  cinematicSubtitle: {
    maxWidth: 520,
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 15,
    lineHeight: 22,
    color: '#F5F5FA',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  subtitleTag: { fontFamily: FONT_FAMILIES.nav, fontSize: 11.5, letterSpacing: 2, color: '#ADB5C5' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(24, 27, 38, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(248, 250, 252, 0.12)',
  },
  statusLabel: { fontFamily: FONT_FAMILIES.nav, fontSize: 11.5, letterSpacing: 1.4 },
  cancelChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(255,48,79,0.22)' },
  cancelText: { fontFamily: FONT_FAMILIES.nav, fontSize: 10.5, color: '#FF304F' },
  subtitleCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: 'rgba(24, 27, 38, 0.82)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(225, 29, 54, 0.3)',
    padding: 14,
  },
  subtitleText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 14.5, color: '#F8FAFC', textAlign: 'center', lineHeight: 22 },
  noticeBox: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    padding: 10,
  },
  noticeText: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: '#F59E0B', textAlign: 'center' },
  shortcutToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 48, 79, 0.4)',
    backgroundColor: 'rgba(24, 27, 38, 0.78)',
  },
  shortcutToggleText: { fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: '#F8FAFC', letterSpacing: 0.8 },
  miniContainer: { flex: 1, justifyContent: 'flex-end', padding: 16 },
  miniCard: {
    backgroundColor: 'rgba(24, 27, 38, 0.94)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E11D36',
    padding: 14,
  },
  miniRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#22C55E' },
  miniTitle: { fontFamily: FONT_FAMILIES.nav, fontSize: 13.5, color: '#F8FAFC' },
  miniSub: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: '#ADB5C5' },
  miniBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(225,29,54,0.22)', borderWidth: 1, borderColor: '#E11D36' },
  miniBtnText: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: '#F8FAFC' },
  chatScroll: { padding: 16, gap: 10, flexGrow: 1 },
  emptyChat: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32, gap: 8 },
  emptyTitle: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 18, color: '#F8FAFC', textAlign: 'center' },
  emptySub: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: '#ADB5C5', textAlign: 'center', maxWidth: 320 },
  msgBubble: { maxWidth: '86%', borderRadius: 16, padding: 12, gap: 6 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#790B20', borderWidth: 1, borderColor: '#E11D36' },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: '#181B26', borderWidth: 1, borderColor: 'rgba(248,250,252,0.14)' },
  failedBubble: { borderColor: '#FF304F' },
  msgText: { fontFamily: FONT_FAMILIES.body, fontSize: 14, color: '#F8FAFC', lineHeight: 20 },
  msgActions: { flexDirection: 'row', gap: 12 },
  msgActionText: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: '#ADB5C5' },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(248,250,252,0.1)',
    backgroundColor: 'rgba(16,18,27,0.92)',
  },
  composerInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: '#181B26',
    borderWidth: 1,
    borderColor: 'rgba(248,250,252,0.16)',
    color: '#F8FAFC',
    fontFamily: FONT_FAMILIES.body,
    fontSize: 14,
    paddingHorizontal: 16,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E11D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 12,
    paddingBottom: 18,
    backgroundColor: 'rgba(7, 8, 13, 0.72)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(248,250,252,0.08)',
  },
  smallCtrl: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#181B26',
    borderWidth: 1,
    borderColor: 'rgba(248,250,252,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 3,
    borderWidth: 2,
    borderColor: '#FF304F',
    shadowColor: '#E11D36',
    shadowOpacity: 0.75,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  micInner: {
    flex: 1,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
