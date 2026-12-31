import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { SocratesDifficulty } from '@/services/api/socratesService';

export interface SocratesSetupViewProps {
  initialGrade: string;
  initialSubject: string;
  initialLanguage: string;
  loading: boolean;
  error: string;
  onStart: (setup: {
    grade: string;
    subject: string;
    topic: string;
    difficulty: SocratesDifficulty;
    language: string;
    objective: string;
  }) => void;
  onCancel: () => void;
}

const GRADES = ['Grade 6', 'Grade 8', 'Grade 10', 'Grade 11', 'Grade 12', 'Undergraduate / College'];
const SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'Computer Science',
  'Social Science',
  'Other',
];
const DIFFICULTIES: { key: SocratesDifficulty; label: string }[] = [
  { key: 'beginner', label: 'Beginner' },
  { key: 'intermediate', label: 'Intermediate' },
  { key: 'advanced', label: 'Advanced' },
];
const LANGUAGES = ['English', 'Tamil', 'Hindi', 'Telugu'];

export function SocratesSetupView({
  initialGrade,
  initialSubject,
  initialLanguage,
  loading,
  error,
  onStart,
  onCancel,
}: SocratesSetupViewProps) {
  const [grade, setGrade] = useState(initialGrade || 'Grade 10');
  const [subject, setSubject] = useState(initialSubject || 'Physics');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<SocratesDifficulty>('beginner');
  const [language, setLanguage] = useState(initialLanguage || 'English');
  const [objective, setObjective] = useState('');
  const [localError, setLocalError] = useState('');

  const handleSubmit = () => {
    if (topic.trim().length < 2) {
      setLocalError('Please enter a chapter or topic to explore.');
      return;
    }
    setLocalError('');
    onStart({
      grade,
      subject,
      topic: topic.trim(),
      difficulty,
      language,
      objective: objective.trim(),
    });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <GlassCard style={styles.card}>
        <Text style={styles.heading}>Socratic Session Setup</Text>
        <Text style={styles.sub}>
          Configure your inquiry realm. Obito Socrates will guide you with one question at a time.
        </Text>

        {localError || error ? (
          <ErrorMessage title="Setup Required" message={localError || error} />
        ) : null}

        <Text style={styles.label}>Grade / Level</Text>
        <View style={styles.chipGrid}>
          {GRADES.map((g) => (
            <Pressable
              key={g}
              onPress={() => setGrade(g)}
              style={[styles.chip, grade === g && styles.chipActive]}
            >
              <Text style={[styles.chipText, grade === g && styles.chipTextActive]}>{g}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Subject</Text>
        <View style={styles.chipGrid}>
          {SUBJECTS.map((s) => (
            <Pressable
              key={s}
              onPress={() => setSubject(s)}
              style={[styles.chip, subject === s && styles.chipActive]}
            >
              <Text style={[styles.chipText, subject === s && styles.chipTextActive]}>{s}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Chapter or Topic *</Text>
        <TextInput
          value={topic}
          onChangeText={(t) => {
            setTopic(t);
            if (localError) setLocalError('');
          }}
          placeholder="e.g., Photosynthesis, Newton's Second Law, Recursion"
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>Difficulty Level</Text>
        <View style={styles.row}>
          {DIFFICULTIES.map((d) => (
            <Pressable
              key={d.key}
              onPress={() => setDifficulty(d.key)}
              style={[styles.diffPill, difficulty === d.key && styles.diffPillActive]}
            >
              <Text style={[styles.chipText, difficulty === d.key && styles.chipTextActive]}>
                {d.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Preferred Language</Text>
        <View style={styles.chipGrid}>
          {LANGUAGES.map((lang) => (
            <Pressable
              key={lang}
              onPress={() => setLanguage(lang)}
              style={[styles.chip, language === lang && styles.chipPurple]}
            >
              <Text style={[styles.chipText, language === lang && styles.chipTextActive]}>{lang}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Learning Objective (Optional)</Text>
        <TextInput
          value={objective}
          onChangeText={setObjective}
          placeholder="e.g., Understand core intuition before solving numericals"
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.input}
        />

        <View style={styles.actions}>
          <SecondaryButton title="Cancel" onPress={onCancel} style={styles.flexBtn} />
          <PrimaryButton
            title="Begin Inquiry"
            loading={loading}
            rightIcon={<Ionicons name="arrow-forward" size={18} color={THEME.colors.textPrimary} />}
            onPress={handleSubmit}
            style={styles.startBtn}
          />
        </View>
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  card: {
    gap: THEME.spacing.md,
  },
  heading: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 20,
  },
  sub: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  label: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
    letterSpacing: 0.8,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.xs,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  chipActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  chipPurple: {
    backgroundColor: THEME.colors.purpleMuted,
    borderColor: THEME.colors.purpleGlow,
  },
  chipText: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 12,
  },
  chipTextActive: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyBold,
  },
  row: {
    flexDirection: 'row',
    gap: THEME.spacing.xs,
  },
  diffPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  diffPillActive: {
    backgroundColor: THEME.colors.purpleMuted,
    borderColor: THEME.colors.purpleGlow,
  },
  input: {
    height: 46,
    backgroundColor: THEME.colors.deepBlack,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: 14,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
    marginTop: THEME.spacing.xs,
  },
  flexBtn: {
    flex: 1,
  },
  startBtn: {
    flex: 2,
  },
});
