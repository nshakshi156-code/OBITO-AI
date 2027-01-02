import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard, GlowingCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { QuestNodeView } from '@/services/api/shinobiQuestService';

export interface LessonStageViewProps {
  node: QuestNodeView;
  submitting: boolean;
  errorText: string | null;
  onCompleteLesson: (nodeId: string, answer: string) => void;
  onStartBoss: (nodeId: string) => void;
  onClose: () => void;
}

export function LessonStageView({
  node,
  submitting,
  errorText,
  onCompleteLesson,
  onStartBoss,
  onClose,
}: LessonStageViewProps) {
  const [selectedOption, setSelectedOption] = useState<string>('');

  const openLinkedModule = () => {
    if (node.linkedModule === 'curriculum') router.push('/modules/curriculum');
    else if (node.linkedModule === 'scrolls') router.push('/modules/scrolls');
    else if (node.linkedModule === 'training-ground') router.push('/modules/training-ground');
    else if (node.linkedModule === 'tsukuyomi') router.push('/modules/tsukuyomi');
    else router.push('/modules/shinobi-missions');
  };

  return (
    <GlowingCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.stageTag}>
            {node.type.replace('_', ' ').toUpperCase()} • {node.subject}
          </Text>
          <Text style={styles.title}>{node.title}</Text>
        </View>
        <Pressable onPress={onClose} style={styles.closeBtn}>
          <Ionicons name="close" size={18} color={THEME.colors.textPrimary} />
        </Pressable>
      </View>

      <View style={styles.sectionBox}>
        <Text style={styles.sectionLabel}>CONCEPT EXPLANATION</Text>
        <Text style={styles.bodyText}>{node.conceptExplanation}</Text>
      </View>

      <View style={styles.sectionBox}>
        <Text style={styles.sectionLabel}>INTERACTIVE EXAMPLE</Text>
        <Text style={styles.bodyText}>{node.interactiveExample}</Text>
      </View>

      <Text style={styles.rewardLine}>
        Stage Reward: +{node.xpReward} XP • +{node.coinReward} Coins
      </Text>

      {errorText ? <ErrorMessage message={errorText} /> : null}

      {node.type === 'boss' ? (
        <PrimaryButton
          title={submitting ? 'Summoning Boss Arena...' : 'Start Timed Boss Challenge (Tsukuyomi)'}
          onPress={() => onStartBoss(node.id)}
        />
      ) : (
        <GlassCard style={styles.quizBox}>
          <Text style={styles.sectionLabel}>KNOWLEDGE CHECK</Text>
          <Text style={styles.quizQ}>{node.quizQuestion}</Text>
          {node.quizOptions.map((opt) => (
            <Pressable
              key={opt}
              onPress={() => setSelectedOption(opt)}
              style={[styles.optBtn, selectedOption === opt && styles.optBtnActive]}
            >
              <Ionicons
                name={selectedOption === opt ? 'radio-button-on' : 'radio-button-off'}
                size={16}
                color={selectedOption === opt ? THEME.colors.crimsonGlow : THEME.colors.textMuted}
              />
              <Text style={styles.optText}>{opt}</Text>
            </Pressable>
          ))}
          <PrimaryButton
            title={
              !selectedOption ? 'Select an answer' : node.completed
                ? 'Stage Completed (Replay)'
                : submitting
                  ? 'Verifying...'
                  : 'Verify & Complete Stage'
            }
            onPress={() => { if (selectedOption && !submitting) onCompleteLesson(node.id, selectedOption); }}
          />
        </GlassCard>
      )}

      <View style={styles.linkRow}>
        <SecondaryButton
          title="Ask Sharingan AI"
          onPress={() =>
            router.push({
              pathname: '/modules/sharingan-ai',
              params: { prompt: `Explain ${node.title} (${node.subject} - ${node.chapter})` },
            })
          }
          style={{ flex: 1 }}
        />
        <SecondaryButton
          title={`Open ${node.linkedModule.replace('-', ' ')}`}
          onPress={openLinkedModule}
          style={{ flex: 1 }}
        />
      </View>
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stageTag: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  title: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.lg },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 4,
  },
  sectionLabel: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.8 },
  bodyText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  rewardLine: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  quizBox: { padding: 12, gap: 8 },
  quizQ: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.sm },
  optBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  optBtnActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  optText: { flex: 1, color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  linkRow: { flexDirection: 'row', gap: 8 },
});
