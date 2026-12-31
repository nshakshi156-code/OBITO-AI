import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { ProgressBar, SecondaryButton } from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

interface CheckpointCardProps {
  questionsPlanned: number;
  answeredCount: number;
  lessonTitle: string;
  onPreviewCheckpoint: () => void;
}

export function CheckpointCard({
  questionsPlanned,
  answeredCount,
  lessonTitle,
  onPreviewCheckpoint,
}: CheckpointCardProps) {
  const progress = questionsPlanned > 0 ? answeredCount / questionsPlanned : 0;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="sparkles-outline" size={20} color={THEME.colors.crimsonGlow} />
        <Text style={styles.title}>C. AI Checkpoint</Text>
      </View>
      <Text style={styles.subtitle}>
        Powered by Sharingan AI. Answer {questionsPlanned} lesson-based questions (MCQ &
        short-answer) from "{lessonTitle}" to unlock your planned break.
      </Text>

      <View style={styles.statsRow}>
        <Text style={styles.statText}>
          Progress: {answeredCount} / {questionsPlanned} questions
        </Text>
        <Text style={styles.statBadge}>Phase 3 AI Runner</Text>
      </View>
      <ProgressBar progress={progress} style={styles.bar} />

      <SecondaryButton title="Inspect Checkpoint Blueprint" onPress={onPreviewCheckpoint} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  title: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 16, color: THEME.colors.textPrimary },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, marginBottom: 12 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  statText: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 12, color: THEME.colors.textPrimary },
  statBadge: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: THEME.colors.purpleGlow },
  bar: { marginBottom: 12 },
});
