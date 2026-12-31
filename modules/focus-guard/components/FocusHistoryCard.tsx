import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { EmptyState, ErrorMessage } from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

import type { StudySessionPlan } from '../types';
import { formatDurationClock } from '../utils/sessionTimer';

interface FocusHistoryCardProps {
  history: StudySessionPlan[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function FocusHistoryCard({ history, loading, error, onRetry }: FocusHistoryCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedSession = history.find((item) => item.id === selectedId) ?? null;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="time-outline" size={20} color={THEME.colors.cyan} />
        <Text style={styles.title}>Focus History</Text>
      </View>

      {loading ? (
        <LoadingAnimation />
      ) : error ? (
        <ErrorMessage message={error} onRetry={onRetry} />
      ) : history.length === 0 ? (
        <EmptyState
          title="No Focus Sessions Yet"
          description="Your completed study sessions and AI checkpoints will appear here once recorded."
        />
      ) : (
        <View style={styles.list}>
          {history.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <Pressable
                key={item.id}
                onPress={() => setSelectedId(isSelected ? null : item.id)}
                style={[styles.row, isSelected && styles.rowSelected]}
              >
                <View style={styles.rowTop}>
                  <Text style={styles.rowTitle}>
                    {item.subjectName} — {item.lessonTitle}
                  </Text>
                  <Ionicons
                    name={isSelected ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={THEME.colors.textMuted}
                  />
                </View>
                <Text style={styles.rowMeta}>
                  Elapsed: {formatDurationClock(item.accumulatedSeconds)} • Planned:{' '}
                  {item.studyDurationMinutes}m • {item.status.toUpperCase()}
                </Text>
                {item.startedAt ? (
                  <Text style={styles.rowDate}>
                    {new Date(item.startedAt).toLocaleString()}
                  </Text>
                ) : null}

                {isSelected && selectedSession ? (
                  <View style={styles.detailBox}>
                    <Text style={styles.detailLine}>Session ID: {selectedSession.id}</Text>
                    <Text style={styles.detailLine}>Chapter: {selectedSession.chapterTitle}</Text>
                    <Text style={styles.detailLine}>
                      Planned Break: {selectedSession.plannedBreakMinutes} min
                    </Text>
                    <Text style={styles.detailLine}>
                      Emergency Bypass: {selectedSession.emergencyBypassUsed ? 'Yes' : 'No'}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  title: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 16, color: THEME.colors.textPrimary },
  list: { gap: 8 },
  row: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 15, 27, 0.6)',
  },
  rowSelected: {
    borderColor: THEME.colors.purpleGlow,
    backgroundColor: 'rgba(129, 43, 219, 0.14)',
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowTitle: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 13, color: THEME.colors.textPrimary, flex: 1 },
  rowMeta: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: THEME.colors.textMuted, marginTop: 2 },
  rowDate: { fontFamily: FONT_FAMILIES.body, fontSize: 11, color: THEME.colors.textSecondary, marginTop: 2 },
  detailBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    gap: 3,
  },
  detailLine: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.textSecondary },
});
