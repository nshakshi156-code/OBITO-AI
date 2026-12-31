import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { EmptyState, ErrorMessage, PrimaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { missionsService, StudyMission, StudyPlan } from '@/services/api/missionsService';

export interface AiStudyPlanViewProps {
  defaultGrade: string;
  defaultBoard: string;
  defaultSubjects: string[];
  studyPlans: StudyPlan[];
  missions: StudyMission[];
  onPlanGenerated: (plan: StudyPlan, missions: StudyMission[]) => void;
  onEditMission: (mission: StudyMission) => void;
}

const SUBJECT_PRESETS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'Computer Science',
  'Social Science',
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DURATION_OPTIONS = [45, 60, 90, 120, 180];

export function AiStudyPlanView({
  defaultGrade,
  defaultBoard,
  defaultSubjects,
  studyPlans,
  missions,
  onPlanGenerated,
  onEditMission,
}: AiStudyPlanViewProps) {
  const [grade, setGrade] = useState(defaultGrade || 'Grade 10');
  const [board, setBoard] = useState(defaultBoard || 'CBSE');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    defaultSubjects.length > 0 ? defaultSubjects : ['Mathematics', 'Physics']
  );
  const [topicsInput, setTopicsInput] = useState('Quadratic Equations, Laws of Motion');
  const [goals, setGoals] = useState('Build strong fundamentals and prepare for upcoming exams');
  const [dailyMinutes, setDailyMinutes] = useState(90);
  const [preferredDays, setPreferredDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [examDates, setExamDates] = useState('');
  const [revisionNeeds, setRevisionNeeds] = useState('Revise formulas and flashcards twice a week');

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const toggleSubject = (sub: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const toggleDay = (day: string) => {
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleGenerate = async () => {
    setErrorText(null);
    const topics = topicsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (selectedSubjects.length === 0) {
      setErrorText('Select at least one subject for your study plan.');
      return;
    }
    if (topics.length === 0) {
      setErrorText('Enter at least one topic to cover.');
      return;
    }
    if (!goals.trim()) {
      setErrorText('Enter your learning goal.');
      return;
    }

    setLoading(true);
    try {
      const res = await missionsService.generateStudyPlan({
        grade: grade.trim() || 'Grade 10',
        board: board.trim() || 'CBSE',
        subjects: selectedSubjects,
        topics,
        goals: goals.trim(),
        availableDailyMinutes: dailyMinutes,
        preferredDays: preferredDays.length > 0 ? preferredDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        examDates: examDates.trim() || undefined,
        revisionNeeds: revisionNeeds.trim() || undefined,
      });
      onPlanGenerated(res.plan, res.missions);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to generate AI study plan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>AI STUDY PLAN GENERATOR</Text>
        <Text style={styles.subtitle}>
          Tell OBITO AI your real schedule and goals. Plans include breaks and realistic daily limits.
        </Text>

        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Grade</Text>
            <TextInput
              value={grade}
              onChangeText={setGrade}
              placeholder="Grade 10"
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Education Board</Text>
            <TextInput
              value={board}
              onChangeText={setBoard}
              placeholder="CBSE"
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.label}>Subjects</Text>
        <View style={styles.wrapRow}>
          {SUBJECT_PRESETS.map((sub) => {
            const active = selectedSubjects.includes(sub);
            return (
              <Pressable
                key={sub}
                onPress={() => toggleSubject(sub)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={styles.chipText}>{sub}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Topics to Complete (comma-separated)</Text>
        <TextInput
          value={topicsInput}
          onChangeText={setTopicsInput}
          placeholder="e.g., Quadratic Equations, Chemical Reactions"
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>Learning Goals</Text>
        <TextInput
          value={goals}
          onChangeText={setGoals}
          placeholder="What do you want to achieve?"
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>Available Daily Study Time (with breaks)</Text>
        <View style={styles.wrapRow}>
          {DURATION_OPTIONS.map((mins) => (
            <Pressable
              key={mins}
              onPress={() => setDailyMinutes(mins)}
              style={[styles.chip, dailyMinutes === mins && styles.chipCrimson]}
            >
              <Text style={styles.chipText}>{mins} min/day</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Preferred Study Days</Text>
        <View style={styles.wrapRow}>
          {DAYS.map((day) => {
            const active = preferredDays.includes(day);
            return (
              <Pressable
                key={day}
                onPress={() => toggleDay(day)}
                style={[styles.dayChip, active && styles.chipActive]}
              >
                <Text style={styles.chipText}>{day}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Upcoming Exam Dates (optional)</Text>
            <TextInput
              value={examDates}
              onChangeText={setExamDates}
              placeholder="e.g., Math on 15 Mar"
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Revision Requirements</Text>
            <TextInput
              value={revisionNeeds}
              onChangeText={setRevisionNeeds}
              placeholder="Flashcards, formulas..."
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        {errorText ? <ErrorMessage message={errorText} /> : null}

        {loading ? (
          <LoadingAnimation label="Forging Your Personalized Shinobi Study Plan..." />
        ) : (
          <PrimaryButton title="Generate Realistic AI Study Plan" onPress={() => void handleGenerate()} />
        )}
      </GlassCard>

      {studyPlans.length === 0 ? (
        <EmptyState
          title="No AI Study Plans Yet"
          description="Fill out your study availability above to generate an editable, non-overlapping weekly plan."
        />
      ) : (
        studyPlans.map((plan) => {
          const planMissions = missions.filter((m) => m.planId === plan.id);
          return (
            <GlassCard key={plan.id} style={styles.planCard}>
              <View style={styles.planHeader}>
                <Ionicons name="sparkles" size={18} color={THEME.colors.purpleGlow} />
                <Text style={styles.planTitle}>{plan.title}</Text>
              </View>
              <Text style={styles.planMeta}>
                {plan.grade} • {plan.board} • {plan.availableDailyMinutes} min/day
              </Text>
              <Text style={styles.planSummary}>{plan.aiSummary}</Text>

              {planMissions.length > 0 ? (
                <View style={styles.planMissionsList}>
                  {planMissions.map((m) => (
                    <Pressable
                      key={m.id}
                      onPress={() => onEditMission(m)}
                      style={styles.planMissionRow}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pmTitle}>{m.title}</Text>
                        <Text style={styles.pmMeta}>
                          {m.dueDate} • {m.startTime}–{m.endTime} • {m.subject}
                        </Text>
                      </View>
                      <Ionicons name="create-outline" size={16} color={THEME.colors.textMuted} />
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </GlassCard>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: { padding: 14, gap: 10 },
  eyebrow: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  subtitle: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  row: { flexDirection: 'row', gap: 8 },
  col: { flex: 1, gap: 4 },
  label: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
    marginTop: 2,
  },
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
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  dayChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  chipActive: {
    backgroundColor: THEME.colors.purpleMuted,
    borderColor: THEME.colors.purpleGlow,
  },
  chipCrimson: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  planCard: { padding: 14, gap: 8 },
  planHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.md,
  },
  planMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  planSummary: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
    lineHeight: 18,
  },
  planMissionsList: { gap: 6, marginTop: 4 },
  planMissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  pmTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.xs },
  pmMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11, marginTop: 2 },
});
