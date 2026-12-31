import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards';
import { CircularProgress } from '@/components/common';
import { THEME } from '@/constants/theme';

export interface SubjectBreakdownItem {
  subject: string;
  masteryPercent: number;
}

export interface LearningOverviewCardProps {
  overallPercent: number;
  subjects: SubjectBreakdownItem[];
}

const DOT_COLORS = [
  THEME.colors.purpleGlow,
  THEME.colors.success,
  THEME.colors.orangeGlow,
  THEME.colors.cyan,
  THEME.colors.magentaGlow,
];

/**
 * "Learning Overview" bento card with overall progress ring and real subject breakdown.
 */
export function LearningOverviewCard({ overallPercent, subjects }: LearningOverviewCardProps) {
  const visibleSubjects = subjects.slice(0, 5);

  return (
    <GlassCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="bar-chart-outline" size={15} color={THEME.colors.purpleGlow} />
          <Text style={styles.title}>Learning Overview</Text>
        </View>
        <View style={styles.scopePill}>
          <Text style={styles.scopeText}>Live Sync</Text>
        </View>
      </View>

      <View style={styles.body}>
        <CircularProgress
          progress={Math.max(0, Math.min(1, overallPercent / 100))}
          size={92}
          strokeWidth={9}
          label="Overall"
        />

        <View style={styles.list}>
          {visibleSubjects.length === 0 ? (
            <Text style={styles.emptyHint}>
              Complete lessons or quizzes in any subject to track real mastery here.
            </Text>
          ) : (
            visibleSubjects.map((item, idx) => (
              <View key={item.subject} style={styles.subjectRow}>
                <View style={styles.subjectLeft}>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: DOT_COLORS[idx % DOT_COLORS.length] },
                    ]}
                  />
                  <Text numberOfLines={1} style={styles.subjectName}>
                    {item.subject}
                  </Text>
                </View>
                <Text style={styles.subjectPct}>{item.masteryPercent}%</Text>
              </View>
            ))
          )}
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  scopePill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 14, 28, 0.9)',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  scopeText: {
    fontFamily: 'Exo2_500Medium',
    fontSize: 11,
    color: THEME.colors.textSecondary,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  list: {
    flex: 1,
    gap: 7,
  },
  subjectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  subjectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  subjectName: {
    flex: 1,
    fontFamily: 'Exo2_500Medium',
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  subjectPct: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 12.5,
    color: THEME.colors.textPrimary,
  },
  emptyHint: {
    fontFamily: 'Exo2_400Regular',
    fontSize: 12,
    color: THEME.colors.textMuted,
    lineHeight: 17,
  },
});
