import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { THEME } from '@/constants/theme';
import type { GameAttemptRecord } from '@/services/game-forge/gameAnalyticsEngine';
import {
  buildPersonalizationPlan,
  type LearningPath,
  type LearningStyle,
} from '@/services/game-forge/personalizationEngine';

const PATHS: { id: LearningPath; label: string }[] = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'revision', label: 'Revision' },
];

const STYLES: { id: LearningStyle; label: string }[] = [
  { id: 'visual', label: 'Visual' },
  { id: 'practice', label: 'Practice' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'story', label: 'Story' },
];

export function GamePersonalizationPanel({
  records,
}: {
  records: GameAttemptRecord[];
}) {
  const [path, setPath] = useState<LearningPath>('intermediate');
  const [style, setStyle] = useState<LearningStyle>('practice');

  const plan = useMemo(
    () => buildPersonalizationPlan(records, path, style),
    [path, records, style]
  );

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 7 • AI GAME PERSONALIZATION</Text>

      <Text style={styles.lbl}>LEARNING PATH</Text>
      <View style={styles.row}>
        {PATHS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setPath(p.id)}
            style={[styles.chip, path === p.id && styles.chipActive]}
          >
            <Text style={styles.chipText}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.lbl}>PREFERRED LEARNING STYLE</Text>
      <View style={styles.row}>
        {STYLES.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => setStyle(s.id)}
            style={[styles.chip, style === s.id && styles.chipPurple]}
          >
            <Text style={styles.chipText}>{s.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.planBox}>
        <Text style={styles.planTitle}>
          Adaptive Difficulty: {plan.adaptiveDifficulty.toUpperCase()} • Suggested Mode: {plan.recommendedMode.replace('_', ' ').toUpperCase()}
        </Text>
        <Text style={styles.body}>{plan.encouragingSummary}</Text>
        <Text style={styles.daily}>Daily Challenge: {plan.dailyChallengeTitle}</Text>
      </View>

      {plan.focusTopics.length > 0 ? (
        <View style={styles.focusBox}>
          <Text style={styles.lbl}>RECOMMENDED REVISION TOPICS</Text>
          {plan.focusTopics.map((ft) => (
            <View key={ft.chapter} style={styles.topicItem}>
              <Text style={styles.topicTitle}>
                {ft.chapter} → {ft.recommendedGameType.toUpperCase()} ({ft.recommendedDifficulty})
              </Text>
              <Text style={styles.body}>{ft.reason}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Connected OBITO AI Modules */}
      <Text style={styles.lbl}>CONNECTED ACADEMY MODULES</Text>
      <View style={styles.wrapRow}>
        {[
          { label: 'SHARINGAN AI', route: '/modules/sharingan-ai' },
          { label: 'My Learning', route: '/modules/curriculum' },
          { label: 'Kamui Library', route: '/modules/kamui-library' },
          { label: 'Rinnegan Analytics', route: '/modules/rinnegan' },
        ].map((link) => (
          <Pressable
            key={link.route}
            onPress={() => router.push(link.route as never)}
            style={styles.linkChip}
          >
            <Text style={styles.linkText}>{link.label} →</Text>
          </Pressable>
        ))}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  lbl: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: 9, letterSpacing: 0.8 },
  row: { flexDirection: 'row', gap: 6 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  chipPurple: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  planBox: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    gap: 4,
  },
  planTitle: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  body: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  daily: { color: THEME.colors.cyan, fontFamily: THEME.fonts.nav, fontSize: 11 },
  focusBox: { gap: 6 },
  topicItem: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 2,
  },
  topicTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  linkChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  linkText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
});
