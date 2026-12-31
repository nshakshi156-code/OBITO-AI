import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard, GlowingCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { ReflectionReport } from '@/services/api/socratesService';

export interface SocratesReportViewProps {
  report: ReflectionReport;
  onStartNew: () => void;
  onBackHome: () => void;
}

export function SocratesReportView({
  report,
  onStartNew,
  onBackHome,
}: SocratesReportViewProps) {
  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <GlowingCard variant="purple">
        <Text style={styles.badge}>SESSION REFLECTION REPORT</Text>
        <Text style={styles.topicTitle}>{report.topicStudied}</Text>
        <Text style={styles.summary}>{report.summary}</Text>
      </GlowingCard>

      <View style={styles.metricsRow}>
        <GlassCard style={styles.metricCard}>
          <Ionicons name="chatbubble-ellipses-outline" size={20} color={THEME.colors.purpleGlow} />
          <Text style={styles.metricVal}>{report.questionsAnswered}</Text>
          <Text style={styles.metricLabel}>Questions Answered</Text>
        </GlassCard>

        <GlassCard style={styles.metricCard}>
          <Ionicons name="bulb-outline" size={20} color={THEME.colors.orangeGlow} />
          <Text style={styles.metricVal}>{report.hintsUsed}</Text>
          <Text style={styles.metricLabel}>Hints Used</Text>
        </GlassCard>
      </View>

      <SectionTitle title="Concepts Understood" accent="purple" />
      <GlassCard style={styles.listCard}>
        {report.conceptsUnderstood.length === 0 ? (
          <Text style={styles.emptyText}>Continue practicing to solidify key concepts.</Text>
        ) : (
          report.conceptsUnderstood.map((c) => (
            <View key={c} style={styles.bulletRow}>
              <Ionicons name="checkmark-circle" size={16} color={THEME.colors.success} />
              <Text style={styles.bulletText}>{c}</Text>
            </View>
          ))
        )}
      </GlassCard>

      <SectionTitle title="Misconceptions Identified" accent="crimson" />
      <GlassCard style={styles.listCard}>
        {report.misconceptionsIdentified.length === 0 ? (
          <Text style={styles.emptyText}>No major misconceptions detected in this session.</Text>
        ) : (
          report.misconceptionsIdentified.map((m) => (
            <View key={m} style={styles.bulletRow}>
              <Ionicons name="alert-circle" size={16} color={THEME.colors.warning} />
              <Text style={styles.bulletText}>{m}</Text>
            </View>
          ))
        )}
      </GlassCard>

      {report.areasNeedingPractice.length > 0 ? (
        <>
          <SectionTitle title="Areas Needing More Practice" accent="crimson" />
          <GlassCard style={styles.listCard}>
            {report.areasNeedingPractice.map((area) => (
              <View key={area} style={styles.bulletRow}>
                <Ionicons name="arrow-forward-circle" size={16} color={THEME.colors.crimsonGlow} />
                <Text style={styles.bulletText}>{area}</Text>
              </View>
            ))}
          </GlassCard>
        </>
      ) : null}

      <GlowingCard variant="crimson">
        <Text style={styles.nextBadge}>SUGGESTED NEXT ACTIVITY</Text>
        <Text style={styles.nextText}>{report.suggestedNextActivity}</Text>
      </GlowingCard>

      <View style={styles.actionsRow}>
        <SecondaryButton title="Socrates Home" onPress={onBackHome} style={styles.flexBtn} />
        <PrimaryButton title="New Session" onPress={onStartNew} style={styles.flexBtn} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  badge: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  topicTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 20,
    marginBottom: 6,
  },
  summary: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  metricCard: {
    flex: 1,
    alignItems: 'center',
  },
  metricVal: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 22,
    marginTop: 4,
    textAlign: 'center',
  },
  metricLabel: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
    textAlign: 'center',
  },
  listCard: {
    gap: THEME.spacing.sm,
  },
  emptyText: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: THEME.spacing.sm,
  },
  bulletText: {
    flex: 1,
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
  },
  nextBadge: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  nextText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
    marginTop: THEME.spacing.xs,
  },
  flexBtn: {
    flex: 1,
  },
});
