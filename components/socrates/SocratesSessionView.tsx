import React, { type ComponentRef, useRef, useState } from 'react';
import {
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
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { ErrorMessage, IconButton, RichAiMessageText } from '@/components/common';
import { THEME } from '@/constants/theme';
import type {
  SocratesMessage,
  SocratesMode,
  SocratesSession,
} from '@/services/api/socratesService';

export interface SocratesSessionViewProps {
  session: SocratesSession;
  messages: SocratesMessage[];
  busy: boolean;
  error: string;
  onSendAnswer: (answer: string) => void;
  onRequestHint: (level: 1 | 2 | 3) => void;
  onToggleMode: (mode: SocratesMode) => void;
  onEndSession: () => void;
  onChangeLanguage: (lang: string) => void;
}

const LANGUAGES = ['English', 'Tamil', 'Hindi', 'Telugu'];

export function SocratesSessionView({
  session,
  messages,
  busy,
  error,
  onSendAnswer,
  onRequestHint,
  onToggleMode,
  onEndSession,
  onChangeLanguage,
}: SocratesSessionViewProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [answer, setAnswer] = useState('');
  const [showLangs, setShowLangs] = useState(false);

  const handleSubmit = () => {
    const trimmed = answer.trim();
    if (!trimmed || busy) return;
    setAnswer('');
    onSendAnswer(trimmed);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
  };

  const isDirect = session.mode === 'direct';

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Session Meta & Mode Controls */}
      <View style={styles.metaBar}>
        <View style={styles.metaInfo}>
          <Text numberOfLines={1} style={styles.topicText}>
            {session.topic}
          </Text>
          <Text style={styles.metaSub}>
            {session.subject} • {session.difficulty.toUpperCase()} • {session.language}
          </Text>
        </View>

        <View style={styles.metaActions}>
          <Pressable
            onPress={() => setShowLangs((p) => !p)}
            style={styles.smallPill}
          >
            <Ionicons name="language-outline" size={14} color={THEME.colors.purpleGlow} />
            <Text style={styles.smallPillText}>{session.language}</Text>
          </Pressable>

          <Pressable
            onPress={() => onToggleMode(isDirect ? 'socratic' : 'direct')}
            disabled={busy}
            style={[styles.modeToggle, isDirect && styles.modeToggleDirect]}
          >
            <Ionicons
              name={isDirect ? 'help-circle-outline' : 'bulb-outline'}
              size={14}
              color={THEME.colors.textPrimary}
            />
            <Text style={styles.modeToggleText}>
              {isDirect ? 'Guided Learning' : 'Explain Directly'}
            </Text>
          </Pressable>
        </View>
      </View>

      {showLangs ? (
        <View style={styles.langRow}>
          {LANGUAGES.map((l) => (
            <Pressable
              key={l}
              onPress={() => {
                onChangeLanguage(l);
                setShowLangs(false);
              }}
              style={[styles.langChip, session.language === l && styles.langChipActive]}
            >
              <Text style={styles.langChipText}>{l}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Conversation Thread */}
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.chatContent}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((msg) => (
          <Animated.View
            key={msg.id}
            entering={FadeInUp.duration(220)}
            style={msg.role === 'user' ? styles.userAlign : styles.aiAlign}
          >
            {msg.role === 'user' ? (
              <LinearGradient
                colors={THEME.gradients.purple}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.userBubble}
              >
                <Text style={styles.userText}>{msg.content}</Text>
              </LinearGradient>
            ) : (
              <GlassCard
                style={[
                  styles.aiBubble,
                  msg.hintLevel ? styles.hintBubble : undefined,
                  msg.mode === 'direct' ? styles.directBubble : undefined,
                ]}
              >
                <Text style={styles.aiTag}>
                  {msg.hintLevel
                    ? `SMART HINT • LEVEL ${msg.hintLevel}`
                    : msg.mode === 'direct'
                      ? 'DIRECT EXPLANATION'
                      : 'OBITO SOCRATES'}
                </Text>
                <RichAiMessageText content={msg.content} />
              </GlassCard>
            )}
          </Animated.View>
        ))}

        {busy ? (
          <GlassCard style={styles.loadingCard}>
            <LoadingAnimation size={34} label="Obito Socrates is thinking..." />
          </GlassCard>
        ) : null}

        {error ? <ErrorMessage title="Socratic Session" message={error} /> : null}
      </ScrollView>

      {/* Smart Hint System (3 Levels) + End Session */}
      <View style={styles.hintsBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hintsRow}>
          <Pressable
            disabled={busy}
            onPress={() => onRequestHint(1)}
            style={styles.hintBtn}
          >
            <Text style={styles.hintBtnText}>💡 Hint 1: Clue</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => onRequestHint(2)}
            style={styles.hintBtn}
          >
            <Text style={styles.hintBtnText}>💡 Hint 2: Explain</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => onRequestHint(3)}
            style={styles.hintBtn}
          >
            <Text style={styles.hintBtnText}>💡 Hint 3: Example</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={onEndSession}
            style={styles.finishBtn}
          >
            <Ionicons name="checkmark-done-outline" size={14} color={THEME.colors.textPrimary} />
            <Text style={styles.finishBtnText}>Finish & Reflect</Text>
          </Pressable>
        </ScrollView>
      </View>

      {/* Answer Input */}
      <View style={styles.composerBar}>
        <TextInput
          value={answer}
          onChangeText={setAnswer}
          placeholder="Type your thought or answer..."
          placeholderTextColor={THEME.colors.textMuted}
          multiline
          style={styles.composerInput}
        />
        <IconButton
          icon="send"
          variant="purple"
          rounded
          disabled={busy}
          accessibilityLabel="Send answer"
          onPress={handleSubmit}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  metaBar: {
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: THEME.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    backgroundColor: 'rgba(14, 10, 24, 0.88)',
    gap: 8,
  },
  metaInfo: {
    gap: 2,
  },
  topicText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 15,
  },
  metaSub: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.navMedium,
    fontSize: 11,
  },
  metaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  smallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  smallPillText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.crimsonMuted,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonGlow,
  },
  modeToggleDirect: {
    backgroundColor: THEME.colors.purple,
    borderColor: THEME.colors.purpleGlow,
  },
  modeToggleText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  langRow: {
    flexDirection: 'row',
    gap: THEME.spacing.xs,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 8,
    backgroundColor: THEME.colors.charcoal,
  },
  langChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  langChipActive: {
    backgroundColor: THEME.colors.purple,
    borderColor: THEME.colors.purpleGlow,
  },
  langChipText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  chatContent: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xl,
  },
  userAlign: {
    alignItems: 'flex-end',
  },
  aiAlign: {
    alignItems: 'flex-start',
  },
  userBubble: {
    maxWidth: '82%',
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.md,
  },
  userText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  aiBubble: {
    maxWidth: '94%',
    gap: 6,
    borderColor: THEME.colors.purpleBorder,
  },
  hintBubble: {
    borderColor: THEME.colors.orangeBorder,
  },
  directBubble: {
    borderColor: THEME.colors.crimsonBorder,
  },
  aiTag: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  loadingCard: {
    alignSelf: 'flex-start',
  },
  hintsBar: {
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    backgroundColor: 'rgba(12, 9, 20, 0.90)',
    paddingVertical: 8,
  },
  hintsRow: {
    paddingHorizontal: THEME.spacing.md,
    gap: 8,
    alignItems: 'center',
  },
  hintBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.orangeMuted,
    borderWidth: 1,
    borderColor: THEME.colors.orangeBorder,
  },
  hintBtnText: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  finishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.crimson,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonGlow,
  },
  finishBtnText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.xs,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: THEME.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.holographicBorder,
    backgroundColor: 'rgba(8, 7, 13, 0.96)',
  },
  composerInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    backgroundColor: THEME.colors.charcoal,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 10,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
  },
});
