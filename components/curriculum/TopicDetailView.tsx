import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard, GlowingCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { CurriculumTopic } from '@/services/api/curriculumService';

export interface TopicDetailViewProps {
  topic: CurriculumTopic;
  onToggleComplete: () => void;
  onAskSharinganAi: () => void;
}

export function TopicDetailView({
  topic,
  onToggleComplete,
  onAskSharinganAi,
}: TopicDetailViewProps) {
  const [explanationTab, setExplanationTab] = useState<'simple' | 'detailed'>('simple');
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Topic Header */}
      <GlowingCard variant="purple">
        <Text style={styles.meta}>
          {topic.grade} • {topic.board} • {topic.subject} ({topic.academicYear})
        </Text>
        <Text style={styles.title}>{topic.topic}</Text>
        <Text style={styles.chapter}>Chapter: {topic.chapter}</Text>

        <View style={styles.statusRow}>
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={14} color={THEME.colors.success} />
            <Text style={styles.verifiedText}>Verified Curriculum Entry</Text>
          </View>
          <Text style={styles.sourceText}>{topic.source}</Text>
        </View>
      </GlowingCard>

      {/* Subtopics & Learning Objectives */}
      <SectionTitle title="Learning Objectives" accent="crimson" />
      <GlassCard style={styles.card}>
        {topic.learningObjectives.map((obj) => (
          <View key={obj} style={styles.bulletRow}>
            <Ionicons name="ellipse" size={7} color={THEME.colors.crimsonGlow} style={styles.dotIcon} />
            <Text style={styles.bodyText}>{obj}</Text>
          </View>
        ))}
        {topic.subtopics.length > 0 ? (
          <View style={styles.subtopicsRow}>
            {topic.subtopics.map((sub) => (
              <View key={sub} style={styles.subtopicChip}>
                <Text style={styles.subtopicText}>{sub}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </GlassCard>

      {/* Simple vs Detailed Explanation */}
      <SectionTitle title="Concept Explanation" accent="purple" />
      <View style={styles.tabRow}>
        <Pressable
          onPress={() => setExplanationTab('simple')}
          style={[styles.tabPill, explanationTab === 'simple' && styles.tabPillActive]}
        >
          <Text style={[styles.tabText, explanationTab === 'simple' && styles.tabTextActive]}>
            Simple Explanation
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setExplanationTab('detailed')}
          style={[styles.tabPill, explanationTab === 'detailed' && styles.tabPillActive]}
        >
          <Text style={[styles.tabText, explanationTab === 'detailed' && styles.tabTextActive]}>
            Detailed Explanation
          </Text>
        </Pressable>
      </View>

      <GlassCard style={styles.card}>
        <Text style={styles.bodyText}>
          {explanationTab === 'simple' ? topic.simpleExplanation : topic.detailedExplanation}
        </Text>
      </GlassCard>

      {/* Visual Learning Area */}
      <SectionTitle title="Visual Learning Map" accent="crimson" />
      <GlassCard style={styles.visualCard}>
        <Text selectable style={styles.visualText}>
          {topic.visualSummary}
        </Text>
      </GlassCard>

      {/* Important Concepts, Definitions & Formulas */}
      {topic.formulas.length > 0 ? (
        <>
          <SectionTitle title="Key Formulas" accent="purple" />
          <GlassCard style={styles.card}>
            {topic.formulas.map((f) => (
              <Text key={f} style={styles.formulaLine}>
                • {f}
              </Text>
            ))}
          </GlassCard>
        </>
      ) : null}

      {topic.examples.length > 0 ? (
        <>
          <SectionTitle title="Worked Examples" accent="crimson" />
          <GlassCard style={styles.card}>
            {topic.examples.map((ex) => (
              <Text key={ex} style={styles.bodyText}>
                {ex}
              </Text>
            ))}
          </GlassCard>
        </>
      ) : null}

      {/* Practice Questions */}
      {topic.practiceQuestions.length > 0 ? (
        <>
          <SectionTitle title="Practice Questions" accent="purple" />
          {topic.practiceQuestions.map((pq, idx) => {
            const shown = Boolean(revealedAnswers[idx]);
            return (
              <GlassCard key={pq.question} style={styles.card}>
                <Text style={styles.questionText}>
                  Q{idx + 1}. {pq.question}
                </Text>
                <Pressable
                  onPress={() =>
                    setRevealedAnswers((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                >
                  <Text style={styles.revealLink}>
                    {shown ? 'Hide Solution' : 'Reveal Solution'}
                  </Text>
                </Pressable>
                {shown ? <Text style={styles.answerText}>{pq.answer}</Text> : null}
              </GlassCard>
            );
          })}
        </>
      ) : null}

      {/* Revision Summary */}
      <GlowingCard variant="crimson">
        <Text style={styles.revTitle}>REVISION SUMMARY</Text>
        <Text style={styles.bodyText}>{topic.revisionSummary}</Text>
      </GlowingCard>

      {/* Actions: Mark Complete & Ask Sharingan AI */}
      <View style={styles.actionsCol}>
        <PrimaryButton
          title={topic.completed ? 'Topic Completed ✓' : 'Mark Topic Complete'}
          onPress={onToggleComplete}
        />
        <SecondaryButton
          title="Ask SHARINGAN AI About This Topic"
          icon={<Ionicons name="eye-outline" size={18} color={THEME.colors.purpleGlow} />}
          onPress={onAskSharinganAi}
        />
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
  meta: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 19,
    marginTop: 4,
  },
  chapter: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 13,
    marginTop: 2,
  },
  statusRow: {
    marginTop: 10,
    gap: 4,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  verifiedText: {
    color: THEME.colors.success,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  sourceText: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 11,
  },
  card: {
    gap: THEME.spacing.sm,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  dotIcon: {
    marginTop: 7,
  },
  bodyText: {
    flex: 1,
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  subtopicsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  subtopicChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  subtopicText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.navMedium,
    fontSize: 11,
  },
  tabRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  tabPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  tabPillActive: {
    backgroundColor: THEME.colors.crimson,
    borderColor: THEME.colors.crimsonGlow,
  },
  tabText: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  tabTextActive: {
    color: THEME.colors.textPrimary,
  },
  visualCard: {
    backgroundColor: '#0A0812',
    borderColor: THEME.colors.purpleBorder,
  },
  visualText: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: 13.5,
    lineHeight: 22,
  },
  formulaLine: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: 13.5,
    lineHeight: 20,
  },
  questionText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyBold,
    fontSize: 14,
  },
  revealLink: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 12.5,
  },
  answerText: {
    color: THEME.colors.success,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 13.5,
    lineHeight: 20,
  },
  revTitle: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  actionsCol: {
    gap: THEME.spacing.sm,
    marginTop: 4,
  },
});
