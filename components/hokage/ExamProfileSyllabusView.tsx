import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GlassCard, GlowingCard } from '@/components/cards';
import { ProgressBar, SecondaryButton, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import { EntranceExamInfo } from '@/services/api/hokageExamService';

export interface ExamProfileSyllabusViewProps {
  exam: EntranceExamInfo;
  isTargeted: boolean;
  completedTopicIds: string[];
  syllabusProgress: { completed: number; total: number; percent: number };
  onToggleTarget: (examId: string) => void;
  onToggleTopic: (topicId: string) => void;
}

export function ExamProfileSyllabusView({
  exam,
  isTargeted,
  completedTopicIds,
  syllabusProgress,
  onToggleTarget,
  onToggleTopic,
}: ExamProfileSyllabusViewProps) {
  const [selectedSubjectIdx, setSelectedSubjectIdx] = useState(0);
  const currentSubject = exam.syllabus[selectedSubjectIdx] ?? exam.syllabus[0];

  return (
    <View style={styles.container}>
      <GlowingCard style={styles.profileCard}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.categoryTag}>{exam.category.toUpperCase()}</Text>
            <Text style={styles.examName}>{exam.name}</Text>
          </View>
          <Pressable
            onPress={() => onToggleTarget(exam.id)}
            style={[styles.targetBtn, isTargeted && styles.targetBtnActive]}
          >
            <Ionicons
              name={isTargeted ? 'star' : 'star-outline'}
              size={16}
              color={isTargeted ? THEME.colors.gold : THEME.colors.textPrimary}
            />
            <Text style={styles.targetBtnText}>{isTargeted ? 'Targeted' : 'Add Target'}</Text>
          </Pressable>
        </View>

        <Text style={styles.overview}>{exam.overview}</Text>

        <View style={styles.verifyRow}>
          <Ionicons
            name={exam.verificationStatus === 'verified' ? 'shield-checkmark' : 'alert-circle-outline'}
            size={14}
            color={exam.verificationStatus === 'verified' ? THEME.colors.success : THEME.colors.gold}
          />
          <Text style={styles.verifyText}>
            Source: {exam.officialSource} • Last verified: {exam.lastVerifiedDate}
          </Text>
        </View>

        <View style={styles.infoGrid}>
          <View style={styles.infoBlock}>
            <Text style={styles.infoLabel}>ELIGIBILITY</Text>
            <Text style={styles.infoVal}>{exam.eligibility}</Text>
          </View>
          <View style={styles.infoBlock}>
            <Text style={styles.infoLabel}>EXAM PATTERN & DURATION</Text>
            <Text style={styles.infoVal}>{exam.examPattern} ({exam.duration})</Text>
          </View>
          <View style={styles.infoBlock}>
            <Text style={styles.infoLabel}>MARKING SCHEME</Text>
            <Text style={styles.infoVal}>{exam.markingScheme}</Text>
          </View>
          <View style={styles.infoBlock}>
            <Text style={styles.infoLabel}>APPLICATION & DATES</Text>
            <Text style={styles.infoVal}>{exam.applicationInfo} {exam.importantDatesNote}</Text>
          </View>
        </View>

        <SecondaryButton
          title={`Open Official Portal (${exam.shortName})`}
          onPress={() => void Linking.openURL(exam.officialWebsite)}
        />
      </GlowingCard>

      {/* Exam-wise Syllabus Explorer */}
      <SectionTitle
        title={`${exam.shortName} Syllabus Explorer`}
        subtitle="Track chapter & topic completion"
      />

      <ProgressBar
        progress={syllabusProgress.percent / 100}
        label={`Syllabus Completed: ${syllabusProgress.completed}/${syllabusProgress.total} (${syllabusProgress.percent}%)`}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subStrip}>
        {exam.syllabus.map((sub, idx) => (
          <Pressable
            key={sub.subject}
            onPress={() => setSelectedSubjectIdx(idx)}
            style={[styles.subChip, idx === selectedSubjectIdx && styles.subChipActive]}
          >
            <Text style={styles.subChipText}>{sub.subject}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {currentSubject ? (
        <View style={{ gap: 10 }}>
          {currentSubject.chapters.map((ch) => (
            <GlassCard key={ch.chapter} style={styles.chapterCard}>
              <Text style={styles.chapterTitle}>{ch.chapter}</Text>
              {ch.topics.map((topic) => {
                const done = completedTopicIds.includes(topic.id);
                return (
                  <Pressable
                    key={topic.id}
                    onPress={() => onToggleTopic(topic.id)}
                    style={[styles.topicRow, done && styles.topicRowDone]}
                  >
                    <Ionicons
                      name={done ? 'checkbox' : 'square-outline'}
                      size={18}
                      color={done ? THEME.colors.success : THEME.colors.textMuted}
                    />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.topicName}>{topic.name}</Text>
                      <Text style={styles.topicConcepts}>
                        Concepts: {topic.importantConcepts.join(' • ')}
                      </Text>
                      <Text style={styles.topicResource}>
                        Resource: {topic.recommendedResource}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </GlassCard>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  profileCard: { padding: 16, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  categoryTag: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  examName: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md, marginTop: 2 },
  targetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  targetBtnActive: { borderColor: THEME.colors.gold, backgroundColor: THEME.colors.warningMuted },
  targetBtnText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  overview: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  verifyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verifyText: { flex: 1, color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
  infoGrid: { gap: 8 },
  infoBlock: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 2,
  },
  infoLabel: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.8 },
  infoVal: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 17 },
  subStrip: { maxHeight: 40 },
  subChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  subChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  subChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  chapterCard: { padding: 14, gap: 10 },
  chapterTitle: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  topicRowDone: { borderColor: THEME.colors.success },
  topicName: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.sm },
  topicConcepts: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  topicResource: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
});
