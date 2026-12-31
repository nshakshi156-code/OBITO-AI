import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { THEME } from '@/constants/theme';
import {
  computeGameAnalytics,
  type GameAttemptRecord,
} from '@/services/game-forge/gameAnalyticsEngine';

export function GameAnalyticsPanel({ records }: { records: GameAttemptRecord[] }) {
  const stats = useMemo(() => computeGameAnalytics(records), [records]);

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 5 • SHINOBI GAME ANALYTICS</Text>

      {stats.totalGamesPlayed === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="analytics-outline" size={24} color={THEME.colors.purpleGlow} />
          <Text style={styles.emptyTitle}>No Gameplay Data Yet</Text>
          <Text style={styles.emptySub}>
            Play a stage in the Game World or click START GAME to track real accuracy, XP, streaks, and weak topics. Zero mock stats are shown.
          </Text>
        </View>
      ) : (
        <>
          {/* KPI Grid */}
          <View style={styles.kpiRow}>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiVal}>{stats.totalGamesPlayed}</Text>
              <Text style={styles.kpiLbl}>Played</Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={[styles.kpiVal, { color: THEME.colors.success }]}>{stats.accuracyPercent}%</Text>
              <Text style={styles.kpiLbl}>Accuracy</Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={[styles.kpiVal, { color: THEME.colors.goldGlow }]}>+{stats.totalXpEarned}</Text>
              <Text style={styles.kpiLbl}>XP</Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={[styles.kpiVal, { color: THEME.colors.crimsonGlow }]}>{stats.bestStreak}</Text>
              <Text style={styles.kpiLbl}>Best Streak</Text>
            </View>
          </View>

          <Text style={styles.sub}>
            Completed: {stats.completedGames} • Questions: {stats.totalQuestionsAnswered} ({stats.correctAnswers} ✓ / {stats.incorrectAnswers} ✗) • Improvement: {stats.improvementDelta >= 0 ? '+' : ''}{stats.improvementDelta}%
          </Text>
          <Text style={styles.sub}>
            Activity: {stats.weeklyGames} game(s) this week • {stats.monthlyGames} game(s) this month
          </Text>

          {/* Subject Accuracy Chart SVG */}
          {stats.subjectStats.length > 0 ? (
            <View style={styles.chartBox}>
              <Text style={styles.sectionLbl}>SUBJECT-WISE ACCURACY</Text>
              <Svg width="100%" height={Math.max(40, stats.subjectStats.length * 28)} viewBox={`0 0 280 ${Math.max(40, stats.subjectStats.length * 28)}`}>
                {stats.subjectStats.map((s, idx) => {
                  const y = 6 + idx * 26;
                  const barW = Math.max(4, (s.accuracyPercent / 100) * 140);
                  const fill =
                    s.accuracyPercent >= 75
                      ? THEME.colors.success
                      : s.accuracyPercent >= 60
                        ? THEME.colors.goldGlow
                        : THEME.colors.crimsonGlow;
                  return (
                    <React.Fragment key={s.name}>
                      <SvgText x={4} y={y + 13} fill={THEME.colors.textSecondary} fontSize={9}>
                        {s.name.slice(0, 14)}
                      </SvgText>
                      <Rect x={96} y={y + 3} width={140} height={12} rx={4} fill="#1b1628" />
                      <Rect x={96} y={y + 3} width={barW} height={12} rx={4} fill={fill} />
                      <SvgText x={242} y={y + 13} fill={THEME.colors.textPrimary} fontSize={9}>
                        {s.accuracyPercent}%
                      </SvgText>
                    </React.Fragment>
                  );
                })}
              </Svg>
            </View>
          ) : null}

          {/* Strong & Weak Topics */}
          {stats.strongTopics.length > 0 ? (
            <View style={styles.listBox}>
              <Text style={[styles.sectionLbl, { color: THEME.colors.success }]}>STRONG TOPICS (≥75%)</Text>
              {stats.strongTopics.map((t) => (
                <Text key={t.name} style={styles.sub}>• {t.name}: {t.accuracyPercent}% ({t.correct}/{t.total})</Text>
              ))}
            </View>
          ) : null}

          {stats.weakTopics.length > 0 ? (
            <View style={styles.weakBox}>
              <Text style={[styles.sectionLbl, { color: THEME.colors.crimsonGlow }]}>NEEDS REVISION (&lt;60%)</Text>
              {stats.weakTopics.map((t) => (
                <Text key={t.name} style={styles.sub}>• {t.name}: {t.accuracyPercent}% ({t.correct}/{t.total})</Text>
              ))}
              {stats.recommendations.map((rec) => (
                <Text key={rec} style={styles.recText}>→ {rec}</Text>
              ))}
            </View>
          ) : null}
        </>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.cyan, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  emptyBox: { padding: 16, alignItems: 'center', gap: 6 },
  emptyTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 14 },
  emptySub: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11, textAlign: 'center' },
  kpiRow: { flexDirection: 'row', gap: 6 },
  kpiTile: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
  },
  kpiVal: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 16 },
  kpiLbl: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 9 },
  sub: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  sectionLbl: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 9, letterSpacing: 0.8 },
  chartBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    gap: 4,
  },
  listBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 4,
  },
  weakBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,23,79,0.08)',
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
    gap: 4,
  },
  recText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
});
