import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards';
import { FONT_FAMILIES, KAMUI_NIGHTFALL } from '@/constants/theme';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

const DAY_LABELS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export interface StudyStreakStripProps {
  currentStreak: number;
  missionsCompletedToday: number;
}

/**
 * Compact 7-day study consistency strip powered by actual streak count.
 * Never fabricates completed past days beyond the student's real streak.
 */
export function StudyStreakStrip({
  currentStreak,
  missionsCompletedToday,
}: StudyStreakStripProps) {
  const accent = useActiveAccentPreset();
  const todayIdx = (new Date().getDay() + 6) % 7; // Mon=0..Sun=6
  const safeStreak = Math.max(0, Math.floor(currentStreak));

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="flame" size={16} color={KAMUI_NIGHTFALL.colors.ember} />
          <Text style={styles.title}>Study Consistency</Text>
        </View>
        <Text style={[styles.badge, { color: accent.primary }]}>
          {safeStreak} {safeStreak === 1 ? 'Day' : 'Days'} Streak
        </Text>
      </View>

      <View style={styles.daysRow}>
        {DAY_LABELS.map((label, idx) => {
          const isToday = idx === todayIdx;
          const isFuture = idx > todayIdx;
          const daysAgo = todayIdx - idx;
          const completed =
            !isFuture &&
            ((isToday && missionsCompletedToday > 0) ||
              (safeStreak > 0 && daysAgo >= 0 && daysAgo < safeStreak));

          return (
            <View
              key={label}
              accessibilityLabel={`${label}, ${completed ? 'completed' : isToday ? 'today' : isFuture ? 'upcoming' : 'pending'}`}
              style={[
                styles.dayPill,
                completed && {
                  backgroundColor: accent.muted,
                  borderColor: accent.primary,
                },
                isToday && !completed && styles.todayOutline,
                isFuture && styles.futurePill,
              ]}
            >
              <Text
                style={[
                  styles.dayLabel,
                  completed && { color: KAMUI_NIGHTFALL.colors.textPrimary },
                ]}
              >
                {label}
              </Text>
              <Ionicons
                name={completed ? 'checkmark-circle' : isToday ? 'radio-button-on' : 'ellipse-outline'}
                size={15}
                color={
                  completed
                    ? accent.primary
                    : isToday
                      ? KAMUI_NIGHTFALL.colors.emberGold
                      : KAMUI_NIGHTFALL.colors.textMuted
                }
              />
            </View>
          );
        })}
      </View>

      <Text style={styles.encouragement}>
        {safeStreak > 0
          ? 'Keep showing up — small daily sessions build real mastery.'
          : 'Complete one mission or study session today to start your streak.'}
      </Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 15,
    color: KAMUI_NIGHTFALL.colors.textPrimary,
  },
  badge: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  daysRow: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'space-between',
  },
  dayPill: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(11, 11, 20, 0.72)',
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
  },
  todayOutline: {
    borderColor: KAMUI_NIGHTFALL.colors.emberBorder,
  },
  futurePill: {
    opacity: 0.55,
  },
  dayLabel: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 10,
    color: KAMUI_NIGHTFALL.colors.textSecondary,
    letterSpacing: 0.6,
  },
  encouragement: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 11.5,
    color: KAMUI_NIGHTFALL.colors.textMuted,
  },
});
