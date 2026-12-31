import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { EmptyState, ErrorMessage, SecondaryButton } from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

interface StudySessionCardProps {
  subjects: string[];
  selectedSubject: string;
  chapters: string[];
  selectedChapter: string;
  lessons: string[];
  selectedLesson: string;
  studyDurationMinutes: number;
  curriculumLoading: boolean;
  curriculumError: string | null;
  onRetryCurriculum: () => void;
  onSelectSubject: (subject: string) => void;
  onSelectChapter: (chapter: string) => void;
  onSelectLesson: (lesson: string) => void;
  onSelectDuration: (minutes: number) => void;
  onOpenSetup: () => void;
}

const STUDY_PRESETS = [15, 25, 45, 60];

export function StudySessionCard({
  subjects,
  selectedSubject,
  chapters,
  selectedChapter,
  lessons,
  selectedLesson,
  studyDurationMinutes,
  curriculumLoading,
  curriculumError,
  onRetryCurriculum,
  onSelectSubject,
  onSelectChapter,
  onSelectLesson,
  onSelectDuration,
  onOpenSetup,
}: StudySessionCardProps) {
  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="school-outline" size={20} color={THEME.colors.crimsonGlow} />
        <Text style={styles.title}>A. Study Session (My Learning)</Text>
      </View>
      <Text style={styles.subtitle}>
        Selected: {selectedSubject || 'None'} → {selectedChapter || 'None'} →{' '}
        {selectedLesson || 'None'}
      </Text>

      {curriculumLoading ? (
        <LoadingAnimation />
      ) : curriculumError ? (
        <ErrorMessage message={curriculumError} onRetry={onRetryCurriculum} />
      ) : subjects.length === 0 ? (
        <EmptyState
          title="No Curriculum Subjects Found"
          description="Select a grade and board in My Learning or Onboarding to load subjects."
        />
      ) : (
        <>
          <Text style={styles.fieldLabel}>Subject</Text>
          <View style={styles.chipWrap}>
            {subjects.map((subj) => {
              const active = subj === selectedSubject;
              return (
                <Pressable
                  key={subj}
                  onPress={() => onSelectSubject(subj)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{subj}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>Chapter</Text>
          <View style={styles.chipWrap}>
            {chapters.length === 0 ? (
              <Text style={styles.emptyHint}>No chapters loaded for {selectedSubject}.</Text>
            ) : (
              chapters.map((chap) => {
                const active = chap === selectedChapter;
                return (
                  <Pressable
                    key={chap}
                    onPress={() => onSelectChapter(chap)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{chap}</Text>
                  </Pressable>
                );
              })
            )}
          </View>

          <Text style={styles.fieldLabel}>Lesson</Text>
          <View style={styles.chipWrap}>
            {lessons.length === 0 ? (
              <Text style={styles.emptyHint}>No lessons in this chapter.</Text>
            ) : (
              lessons.map((lesson) => {
                const active = lesson === selectedLesson;
                return (
                  <Pressable
                    key={lesson}
                    onPress={() => onSelectLesson(lesson)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{lesson}</Text>
                  </Pressable>
                );
              })
            )}
          </View>
        </>
      )}

      <Text style={styles.fieldLabel}>Study Duration</Text>
      <View style={styles.chipWrap}>
        {STUDY_PRESETS.map((mins) => {
          const active = mins === studyDurationMinutes;
          return (
            <Pressable
              key={mins}
              onPress={() => onSelectDuration(mins)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{mins} min</Text>
            </Pressable>
          );
        })}
      </View>

      <SecondaryButton title="Configure Session Details" onPress={onOpenSetup} style={styles.btn} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  title: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 16, color: THEME.colors.textPrimary },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, marginBottom: 12 },
  fieldLabel: { fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: THEME.colors.textMuted, marginBottom: 6, marginTop: 6 },
  emptyHint: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.textMuted },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 15, 27, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: 'rgba(181, 9, 50, 0.25)',
  },
  chipText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 12, color: THEME.colors.textSecondary },
  chipTextActive: { color: THEME.colors.textPrimary },
  btn: { marginTop: 8 },
});
