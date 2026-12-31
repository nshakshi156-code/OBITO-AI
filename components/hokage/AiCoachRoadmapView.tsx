import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  RichAiMessageText,
  SecondaryButton,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  EntranceExamInfo,
  HokageRoadmap,
  hokageExamService,
} from '@/services/api/hokageExamService';

export interface AiCoachRoadmapViewProps {
  exam: EntranceExamInfo;
  defaultGrade: string;
  targetDate: string;
  roadmaps: HokageRoadmap[];
  onRoadmapCreated: (roadmap: HokageRoadmap) => void;
}

const COACH_MODES = [
  { id: 'concepts', label: 'Explain Concept' },
  { id: 'mistakes', label: 'Analyze Mistakes' },
  { id: 'weak_chapters', label: 'Weak Chapters' },
  { id: 'revision_schedule', label: 'Revision Plan' },
  { id: 'progress_report', label: 'Progress Report' },
] as const;

export function AiCoachRoadmapView({
  exam,
  defaultGrade,
  targetDate,
  roadmaps,
  onRoadmapCreated,
}: AiCoachRoadmapViewProps) {
  const [grade, setGrade] = useState(defaultGrade || 'Grade 12');
  const [hoursPerWeek, setHoursPerWeek] = useState('14');
  const [roadmapLoading, setRoadmapLoading] = useState(false);

  const [coachMode, setCoachMode] = useState<(typeof COACH_MODES)[number]['id']>('weak_chapters');
  const [customQuestion, setCustomQuestion] = useState('');
  const [coachResponse, setCoachResponse] = useState<string | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleGenerateRoadmap = async () => {
    setRoadmapLoading(true);
    setErrorText(null);
    try {
      const res = await hokageExamService.generateRoadmap({
        examId: exam.id,
        grade: grade.trim() || 'Grade 12',
        availableHoursPerWeek: Math.max(1, Math.min(70, Number(hoursPerWeek) || 14)),
        targetDate: targetDate || undefined,
      });
      onRoadmapCreated(res.roadmap);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to generate roadmap.');
    } finally {
      setRoadmapLoading(false);
    }
  };

  const handleAskCoach = async () => {
    setCoachLoading(true);
    setErrorText(null);
    try {
      const res = await hokageExamService.askCoach({
        examId: exam.id,
        coachMode,
        customQuestion: customQuestion.trim() || undefined,
      });
      setCoachResponse(res.response);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'AI Coach failed to respond.');
    } finally {
      setCoachLoading(false);
    }
  };

  const examRoadmaps = roadmaps.filter((r) => r.examId === exam.id);

  return (
    <View style={styles.container}>
      {errorText ? <ErrorMessage message={errorText} /> : null}

      {/* Preparation Roadmap Generator */}
      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>PERSONALIZED PREPARATION ROADMAP ({exam.shortName})</Text>
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Current Grade</Text>
            <TextInput
              value={grade}
              onChangeText={setGrade}
              style={styles.input}
              placeholderTextColor={THEME.colors.textMuted}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Hours / Week</Text>
            <TextInput
              value={hoursPerWeek}
              onChangeText={setHoursPerWeek}
              keyboardType="numeric"
              style={styles.input}
              placeholderTextColor={THEME.colors.textMuted}
            />
          </View>
        </View>
        {roadmapLoading ? (
          <LoadingAnimation label={`Building ${exam.shortName} Roadmap...`} />
        ) : (
          <PrimaryButton
            title={`Generate ${exam.shortName} Roadmap`}
            onPress={() => void handleGenerateRoadmap()}
          />
        )}
      </GlassCard>

      {examRoadmaps.length === 0 ? (
        <EmptyState
          title="No Roadmap Generated Yet"
          description={`Generate a personalized ${exam.shortName} roadmap above and send tasks directly to Shinobi Missions.`}
        />
      ) : (
        examRoadmaps.map((rm) => (
          <GlassCard key={rm.id} style={styles.card}>
            <Text style={styles.rmTitle}>
              {rm.examName} Plan • {rm.grade} • {rm.availableHoursPerWeek} hrs/wk
            </Text>
            <Text style={styles.rmText}>{rm.roadmapText}</Text>
            {rm.tasks.map((task, idx) => (
              <View key={`${rm.id}-${idx}`} style={styles.taskRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.taskTitle}>{task.title}</Text>
                  <Text style={styles.taskMeta}>
                    {task.subject} • {task.durationMinutes} min
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/modules/shinobi-missions',
                      params: {
                        title: task.title,
                        subject: task.subject,
                        chapter: rm.examName,
                        sourceModule: 'hokage-exam',
                      },
                    })
                  }
                  style={styles.missionBtn}
                >
                  <Ionicons name="add-circle-outline" size={14} color={THEME.colors.textPrimary} />
                  <Text style={styles.missionBtnText}>Mission</Text>
                </Pressable>
              </View>
            ))}
          </GlassCard>
        ))
      )}

      {/* AI Exam Coach */}
      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>AI EXAM COACH (SHARINGAN AI & OBITO SOCRATES)</Text>
        <View style={styles.wrapRow}>
          {COACH_MODES.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => setCoachMode(m.id)}
              style={[styles.chip, coachMode === m.id && styles.chipActive]}
            >
              <Text style={styles.chipText}>{m.label}</Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          value={customQuestion}
          onChangeText={setCustomQuestion}
          placeholder={`Ask about ${exam.shortName} concepts, alternative methods, or weak chapters...`}
          placeholderTextColor={THEME.colors.textMuted}
          multiline
          style={[styles.input, { minHeight: 68 }]}
        />

        {coachLoading ? (
          <LoadingAnimation label="Consulting Hokage AI Coach..." />
        ) : (
          <PrimaryButton title="Ask AI Exam Coach" onPress={() => void handleAskCoach()} />
        )}

        {coachResponse ? (
          <View style={styles.responseBox}>
            <RichAiMessageText content={coachResponse} />
          </View>
        ) : null}

        <View style={styles.row}>
          <SecondaryButton
            title="Socratic Practice"
            onPress={() =>
              router.push({
                pathname: '/modules/obito-socrates',
                params: { topic: `${exam.shortName}: ${exam.subjects[0]}` },
              })
            }
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title="Sharingan AI Tutor"
            onPress={() =>
              router.push({
                pathname: '/modules/sharingan-ai',
                params: { prompt: `Help me prepare for ${exam.name} (${exam.shortName}).` },
              })
            }
            style={{ flex: 1 }}
          />
        </View>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  row: { flexDirection: 'row', gap: 8 },
  col: { flex: 1, gap: 4 },
  label: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  input: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  rmTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  rmText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  taskTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.xs },
  taskMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
  missionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.colors.crimson,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  missionBtnText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  chipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  responseBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
});
