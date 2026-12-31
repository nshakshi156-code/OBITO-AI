import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { SharinganEnergyOrb } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { EmptyState, IconButton, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { AiConversation } from '@/services/api/aiService';

export interface SharinganHomeViewProps {
  studentName: string;
  subjects: string[];
  conversations: AiConversation[];
  onAskPrompt: (prompt: string) => void;
  onScanImage: () => void;
  onOpenVoice: () => void;
  onSummarizeDocument: () => void;
  onOpenVisual: () => void;
  onSelectConversation: (conv: AiConversation) => void;
  onOpenChat: () => void;
}

const DEFAULT_TOPICS = [
  'Newton’s Laws of Motion',
  'Quadratic Equations',
  'Photosynthesis Process',
  'Chemical Bonding',
  'Python Data Structures',
];

export function SharinganHomeView({
  studentName,
  subjects,
  conversations,
  onAskPrompt,
  onScanImage,
  onOpenVoice,
  onSummarizeDocument,
  onOpenVisual,
  onSelectConversation,
  onOpenChat,
}: SharinganHomeViewProps) {
  const [quickInput, setQuickInput] = useState('');

  const suggestedTopics =
    subjects.length > 0
      ? subjects.slice(0, 5).map((sub) => `Key concepts in ${sub}`)
      : DEFAULT_TOPICS;

  const submitQuick = () => {
    const trimmed = quickInput.trim();
    if (!trimmed) {
      onOpenChat();
      return;
    }
    setQuickInput('');
    onAskPrompt(trimmed);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Greeting & Central Energy Orb */}
      <View style={styles.heroSection}>
        <Text style={styles.greeting}>Welcome, {studentName}</Text>
        <Text style={styles.heroSub}>What shall we master today?</Text>

        <View style={styles.orbWrap}>
          <SharinganEnergyOrb size={164} state="idle" />
        </View>
      </View>

      {/* Large Ask Anything Input */}
      <GlassCard style={styles.askCard}>
        <View style={styles.askRow}>
          <TextInput
            value={quickInput}
            onChangeText={setQuickInput}
            placeholder="Ask anything to Sharingan AI..."
            placeholderTextColor={THEME.colors.textMuted}
            onSubmitEditing={submitQuick}
            style={styles.askInput}
          />
          <IconButton
            icon="arrow-forward"
            variant="crimson"
            rounded
            accessibilityLabel="Ask Sharingan AI"
            onPress={submitQuick}
          />
        </View>
      </GlassCard>

      {/* 4 Quick Actions */}
      <View style={styles.quickGrid}>
        <Pressable
          onPress={onOpenChat}
          style={({ pressed }) => [styles.quickCard, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={['rgba(255, 23, 79, 0.20)', 'rgba(18, 14, 28, 0.88)']}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="chatbubble-ellipses-outline" size={22} color={THEME.colors.crimsonGlow} />
          <Text style={styles.quickTitle}>Ask Question</Text>
        </Pressable>

        <Pressable
          onPress={onScanImage}
          style={({ pressed }) => [styles.quickCard, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={['rgba(129, 43, 219, 0.22)', 'rgba(18, 14, 28, 0.88)']}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="scan-outline" size={22} color={THEME.colors.purpleGlow} />
          <Text style={styles.quickTitle}>Scan Image</Text>
        </Pressable>

        <Pressable
          onPress={onOpenVoice}
          style={({ pressed }) => [styles.quickCard, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={['rgba(249, 115, 22, 0.20)', 'rgba(18, 14, 28, 0.88)']}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="mic-outline" size={22} color={THEME.colors.orangeGlow} />
          <Text style={styles.quickTitle}>Voice Chat</Text>
        </Pressable>

        <Pressable
          onPress={onSummarizeDocument}
          style={({ pressed }) => [styles.quickCard, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={['rgba(56, 189, 248, 0.18)', 'rgba(18, 14, 28, 0.88)']}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="document-text-outline" size={22} color={THEME.colors.cyan} />
          <Text style={styles.quickTitle}>Summarize Doc</Text>
        </Pressable>

        <Pressable
          onPress={onOpenVisual}
          style={({ pressed }) => [styles.quickCard, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={['rgba(255, 23, 79, 0.20)', 'rgba(129, 43, 219, 0.16)']}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="easel-outline" size={22} color={THEME.colors.crimsonGlow} />
          <Text style={styles.quickTitle}>Visual Classroom</Text>
        </Pressable>
      </View>

      {/* Suggested Learning Topics */}
      <SectionTitle title="Suggested Learning Topics" accent="purple" />
      <View style={styles.topicRow}>
        {suggestedTopics.map((topic) => (
          <Pressable
            key={topic}
            onPress={() => onAskPrompt(`Explain ${topic}`)}
            style={({ pressed }) => [styles.topicChip, pressed && styles.pressed]}
          >
            <Ionicons name="sparkles-outline" size={13} color={THEME.colors.purpleGlow} />
            <Text style={styles.topicText}>{topic}</Text>
          </Pressable>
        ))}
      </View>

      {/* Recent Conversations */}
      <SectionTitle title="Recent Conversations" accent="crimson" />
      {conversations.length === 0 ? (
        <EmptyState
          title="No Conversations Yet"
          description="Ask your first question or pick a suggested topic above to start training."
          actionLabel="Start Chat"
          onAction={onOpenChat}
        />
      ) : (
        <View style={styles.convList}>
          {conversations.slice(0, 3).map((conv) => (
            <Pressable
              key={conv.id}
              onPress={() => onSelectConversation(conv)}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <GlassCard style={styles.convCard}>
                <View style={styles.convRow}>
                  <Ionicons name="chatbubble-outline" size={18} color={THEME.colors.crimsonGlow} />
                  <View style={styles.convText}>
                    <Text numberOfLines={1} style={styles.convTitle}>
                      {conv.title}
                    </Text>
                    <Text style={styles.convMeta}>
                      {conv.subject} • {conv.language}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={THEME.colors.silverMuted} />
                </View>
              </GlassCard>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  heroSection: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: THEME.spacing.sm,
  },
  greeting: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 22,
    textAlign: 'center',
  },
  heroSub: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
  },
  orbWrap: {
    marginTop: THEME.spacing.sm,
  },
  askCard: {
    borderColor: THEME.colors.crimsonBorder,
    borderRadius: THEME.radius.xl,
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  askInput: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 15,
    minHeight: 42,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.sm,
  },
  quickCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    padding: THEME.spacing.md,
    gap: 8,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.82,
  },
  quickTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 14,
  },
  topicRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.xs,
  },
  topicChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  topicText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 12,
  },
  convList: {
    gap: THEME.spacing.sm,
  },
  convCard: {
    paddingVertical: 2,
  },
  convRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  convText: {
    flex: 1,
  },
  convTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 14,
  },
  convMeta: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 11,
  },
});
