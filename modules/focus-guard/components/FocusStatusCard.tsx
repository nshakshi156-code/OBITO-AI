import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlowingCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

import type { FocusSessionStatus } from '../types';
import { formatDurationClock } from '../utils/sessionTimer';

interface FocusStatusCardProps {
  status: FocusSessionStatus;
  subjectName: string;
  chapterTitle: string;
  lessonTitle: string;
  elapsedSeconds: number;
  studyDurationMinutes: number;
  plannedBreakMinutes: number;
  checkpointQuestionsCount: number;
  onStartSession: () => void;
  onPauseSession: () => void;
  onResumeSession: () => void;
  onEndSession: () => void;
}

const STATUS_META: Record<
  FocusSessionStatus,
  { label: string; color: string; description: string }
> = {
  idle: {
    label: 'READY TO FOCUS',
    color: THEME.colors.purpleGlow,
    description: 'Select a lesson and planned break to begin a guided Shinobi study session.',
  },
  active: {
    label: 'FOCUS SESSION ACTIVE',
    color: THEME.colors.crimsonGlow,
    description: 'Stay locked on your lesson. Timer runs accurately using wall-clock timestamps.',
  },
  paused: {
    label: 'SESSION PAUSED',
    color: THEME.colors.orange,
    description: 'Your elapsed study time is preserved. Resume when ready or end the session.',
  },
  checkpoint_pending: {
    label: 'AI CHECKPOINT READY',
    color: THEME.colors.orange,
    description: 'Answer 10 lesson questions with Sharingan AI to unlock your planned break.',
  },
  break_unlocked: {
    label: 'PLANNED BREAK UNLOCKED',
    color: THEME.colors.success,
    description: 'Checkpoint cleared. Enjoy your planned break guilt-free.',
  },
  completed: {
    label: 'SESSION COMPLETED',
    color: THEME.colors.cyan,
    description: 'Great discipline, Shinobi. Review your summary or start another session.',
  },
  ended_early: {
    label: 'BYPASS USED (NON-PUNITIVE)',
    color: THEME.colors.textSecondary,
    description: 'Session ended early via emergency bypass. No penalties applied.',
  },
};

export function FocusStatusCard({
  status,
  subjectName,
  chapterTitle,
  lessonTitle,
  elapsedSeconds,
  studyDurationMinutes,
  plannedBreakMinutes,
  checkpointQuestionsCount,
  onStartSession,
  onPauseSession,
  onResumeSession,
  onEndSession,
}: FocusStatusCardProps) {
  const meta = STATUS_META[status];
  const isActive = status === 'active';
  const isPaused = status === 'paused';
  const isRunningOrPaused = isActive || isPaused;

  return (
    <GlowingCard style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.badgeRow}>
          <View style={[styles.dot, { backgroundColor: meta.color }]} />
          <Text style={[styles.statusLabel, { color: meta.color }]}>{meta.label}</Text>
        </View>
        <View style={styles.protoPill}>
          <Text style={styles.protoText}>PHASE 2 UI PROTOTYPE</Text>
        </View>
      </View>

      <Text style={styles.title}>SHINOBI FOCUS GUARD</Text>
      <Text style={styles.description}>{meta.description}</Text>

      <View style={styles.summaryGrid}>
        <View style={styles.summaryItem}>
          <Ionicons name="book-outline" size={16} color={THEME.colors.crimsonGlow} />
          <Text style={styles.summaryLabel}>Subject & Lesson</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {subjectName} • {chapterTitle} • {lessonTitle}
          </Text>
        </View>
        <View style={styles.summaryItem}>
          <Ionicons name="timer-outline" size={16} color={THEME.colors.purpleGlow} />
          <Text style={styles.summaryLabel}>Elapsed / Planned</Text>
          <Text style={styles.summaryValue}>
            {formatDurationClock(elapsedSeconds)} / {studyDurationMinutes}m (Break {plannedBreakMinutes}m)
          </Text>
        </View>
        <View style={styles.summaryItem}>
          <Ionicons name="sparkles-outline" size={16} color={THEME.colors.orange} />
          <Text style={styles.summaryLabel}>AI Checkpoint</Text>
          <Text style={styles.summaryValue}>{checkpointQuestionsCount} Questions Planned</Text>
        </View>
      </View>

      <View style={styles.actions}>
        {!isRunningOrPaused ? (
          <PrimaryButton title="Start Study Session" onPress={onStartSession} />
        ) : (
          <View style={styles.controlRow}>
            {isActive ? (
              <SecondaryButton title="Pause Session" onPress={onPauseSession} style={styles.halfBtn} />
            ) : (
              <PrimaryButton title="Resume Session" onPress={onResumeSession} style={styles.halfBtn} />
            )}
            <SecondaryButton title="End Session" onPress={onEndSession} style={styles.halfBtn} />
          </View>
        )}
      </View>
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    letterSpacing: 1,
  },
  protoPill: {
    backgroundColor: 'rgba(129, 43, 219, 0.22)',
    borderColor: 'rgba(129, 43, 219, 0.55)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  protoText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 10,
    color: THEME.colors.textPrimary,
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 20,
    color: THEME.colors.textPrimary,
    marginBottom: 6,
  },
  description: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    color: THEME.colors.textSecondary,
    lineHeight: 19,
    marginBottom: 14,
  },
  summaryGrid: {
    gap: 10,
    marginBottom: 16,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(8, 7, 13, 0.55)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  summaryLabel: {
    fontFamily: FONT_FAMILIES.navMedium,
    fontSize: 12,
    color: THEME.colors.textMuted,
    width: 112,
  },
  summaryValue: {
    flex: 1,
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 13,
    color: THEME.colors.textPrimary,
  },
  actions: {
    marginTop: 4,
  },
  controlRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfBtn: {
    flex: 1,
  },
});
