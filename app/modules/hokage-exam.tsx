import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import { AiCoachRoadmapView } from '@/components/hokage/AiCoachRoadmapView';
import { ExamProfileSyllabusView } from '@/components/hokage/ExamProfileSyllabusView';
import { PyqAndMockView } from '@/components/hokage/PyqAndMockView';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ProgressBar,
  ScreenContainer,
  SectionTitle,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  ExamCategory,
  hokageExamService,
  HokageWorkspace,
} from '@/services/api/hokageExamService';
import { useAppStore } from '@/stores/useAppStore';

type HokageTab = 'dashboard' | 'profile' | 'mocks' | 'coach' | 'tracker';

export default function HokageExamScreen() {
  const onboarding = useAppStore((s) => s.onboarding);
  const defaultGrade = onboarding?.educationLevel || 'Grade 12';

  const [tab, setTab] = useState<HokageTab>('dashboard');
  const [workspace, setWorkspace] = useState<HokageWorkspace | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ExamCategory | 'All'>('All');
  const [selectedExamId, setSelectedExamId] = useState<string>('jee-main');
  const [dateInput, setDateInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadWorkspace = useCallback(() => {
    setErrorText(null);
    return hokageExamService
      .getWorkspace()
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Hokage Exam Hall.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    hokageExamService
      .getWorkspace()
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Hokage Exam Hall.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleTarget = async (examId: string) => {
    setErrorText(null);
    try {
      await hokageExamService.toggleTargetExam(examId);
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to update target exams.');
    }
  };

  const handleToggleTopic = async (topicId: string) => {
    setErrorText(null);
    try {
      await hokageExamService.toggleSyllabusTopic(topicId);
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to update syllabus progress.');
    }
  };

  const handleSaveExamDate = async (examId: string) => {
    setErrorText(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
      setErrorText('Enter exam date as YYYY-MM-DD (e.g., 2027-01-24).');
      return;
    }
    try {
      await hokageExamService.setExamDate(examId, dateInput.trim());
      setDateInput('');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to save exam date.');
    }
  };

  const exams = workspace?.exams ?? [];
  const selectedExam = exams.find((e) => e.id === selectedExamId) ?? exams[0];
  const filteredExams =
    selectedCategory === 'All'
      ? exams
      : exams.filter((e) => e.category === selectedCategory);

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="exam" />
      <CustomHeader
        title="HOKAGE EXAM HALL"
        subtitle="Entrance Exam Preparation & Mock Arena"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Workspace Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
          {(
            [
              { id: 'dashboard', label: 'Exam Hall', icon: 'ribbon-outline' },
              { id: 'profile', label: 'Profile & Syllabus', icon: 'book-outline' },
              { id: 'mocks', label: 'Mocks & PYQs', icon: 'stopwatch-outline' },
              { id: 'coach', label: 'Roadmap & AI Coach', icon: 'sparkles-outline' },
              { id: 'tracker', label: 'Tracker & Alerts', icon: 'calendar-outline' },
            ] as const
          ).map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[styles.tabChip, tab === t.id && styles.tabChipActive]}
            >
              <Ionicons name={t.icon} size={14} color={THEME.colors.textPrimary} />
              <Text style={styles.tabChipText}>{t.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {errorText ? <ErrorMessage message={errorText} onRetry={() => void loadWorkspace()} /> : null}
        {loading && !workspace ? <LoadingAnimation label="Entering Hokage Exam Hall..." /> : null}

        {/* DASHBOARD TAB */}
        {tab === 'dashboard' && workspace ? (
          <View style={{ gap: 14 }}>
            <GlowingCard style={styles.heroCard}>
              <Text style={styles.eyebrow}>ENTRANCE COMMAND CENTRE</Text>
              <Text style={styles.heroTitle}>
                {workspace.targetExamIds.length} Target Exam(s) • {workspace.mockHistory.length} Mocks Completed
              </Text>
              <Text style={styles.heroMeta}>
                Active Exam: {selectedExam?.shortName || 'JEE Main'} • Verified Syllabus & Official Portals
              </Text>
            </GlowingCard>

            {/* Target Exams Summary */}
            <SectionTitle title="My Target Exams" subtitle="Tap any exam to open its syllabus & mock centre" />
            {workspace.examTracker.length === 0 ? (
              <EmptyState
                title="No Target Exams Selected"
                description="Tap any examination below to add it to your personal target list."
              />
            ) : (
              workspace.examTracker.map((tr) => (
                <Pressable
                  key={tr.examId}
                  onPress={() => {
                    setSelectedExamId(tr.examId);
                    setTab('profile');
                  }}
                >
                  <GlassCard style={styles.trackerCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.examShort}>{tr.examName}</Text>
                      <Text style={styles.countdownBadge}>
                        {tr.daysRemaining !== null
                          ? `${tr.daysRemaining} days left (${tr.targetDate})`
                          : 'Set exam date in Tracker'}
                      </Text>
                    </View>
                    <ProgressBar
                      progress={tr.syllabusProgress.percent / 100}
                      label={`Syllabus: ${tr.syllabusProgress.completed}/${tr.syllabusProgress.total} (${tr.syllabusProgress.percent}%)`}
                    />
                  </GlassCard>
                </Pressable>
              ))
            )}

            {/* Category Filter */}
            <SectionTitle title="Explore Entrance Examinations" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
              {(['All', ...workspace.categories] as const).map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setSelectedCategory(cat)}
                  style={[styles.catChip, selectedCategory === cat && styles.catChipActive]}
                >
                  <Text style={styles.catText}>{cat}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={{ gap: 10 }}>
              {filteredExams.map((exam) => {
                const targeted = workspace.targetExamIds.includes(exam.id);
                const selected = exam.id === selectedExamId;
                return (
                  <Pressable
                    key={exam.id}
                    onPress={() => {
                      setSelectedExamId(exam.id);
                      setTab('profile');
                    }}
                  >
                    <GlassCard style={[styles.examCard, selected && styles.examCardSelected]}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.catLabel}>{exam.category}</Text>
                        <Text style={styles.verifyLabel}>
                          {targeted ? '★ TARGETED' : `Verified ${exam.lastVerifiedDate}`}
                        </Text>
                      </View>
                      <Text style={styles.examTitle}>{exam.name}</Text>
                      <Text style={styles.examSub}>{exam.subjects.join(' • ')} • {exam.duration}</Text>
                    </GlassCard>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* EXAM PROFILE & SYLLABUS TAB */}
        {tab === 'profile' && workspace && selectedExam ? (
          <ExamProfileSyllabusView
            exam={selectedExam}
            isTargeted={workspace.targetExamIds.includes(selectedExam.id)}
            completedTopicIds={workspace.completedSyllabusTopics}
            syllabusProgress={
              workspace.syllabusProgressByExam[selectedExam.id] ?? {
                completed: 0,
                total: 0,
                percent: 0,
              }
            }
            onToggleTarget={(id) => void handleToggleTarget(id)}
            onToggleTopic={(topicId) => void handleToggleTopic(topicId)}
          />
        ) : null}

        {/* MOCK TESTS & PYQ TAB */}
        {tab === 'mocks' && workspace && selectedExam ? (
          <PyqAndMockView
            exam={selectedExam}
            pyqBank={workspace.pyqBank}
            onRefreshWorkspace={() => void loadWorkspace()}
          />
        ) : null}

        {/* ROADMAP & AI COACH TAB */}
        {tab === 'coach' && workspace && selectedExam ? (
          <AiCoachRoadmapView
            exam={selectedExam}
            defaultGrade={defaultGrade}
            targetDate={workspace.customExamDates[selectedExam.id] || ''}
            roadmaps={workspace.roadmaps}
            onRoadmapCreated={() => void loadWorkspace()}
          />
        ) : null}

        {/* TRACKER & NOTIFICATIONS TAB */}
        {tab === 'tracker' && workspace && selectedExam ? (
          <View style={{ gap: 12 }}>
            <GlassCard style={styles.trackerCard}>
              <Text style={styles.eyebrow}>ADD TARGET EXAM DATE ({selectedExam.shortName})</Text>
              <TextInput
                value={dateInput}
                onChangeText={setDateInput}
                placeholder="YYYY-MM-DD (e.g., 2027-01-24)"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              <PrimaryButton
                title={`Save ${selectedExam.shortName} Exam Date`}
                onPress={() => void handleSaveExamDate(selectedExam.id)}
              />
            </GlassCard>

            <SectionTitle title="Performance Analytics & Mock History" />
            {workspace.mockHistory.length === 0 ? (
              <EmptyState
                title="No Mock Tests Taken Yet"
                description="Open the Mocks & PYQs tab to launch an Infinite Tsukuyomi mock test."
              />
            ) : (
              workspace.mockHistory.map((h) => (
                <GlassCard key={h.id} style={styles.trackerCard}>
                  <Text style={styles.examTitle}>{h.title}</Text>
                  <Text style={styles.examSub}>
                    Score: {h.score}/{h.maxScore} ({h.accuracyPercent}%) • +{h.xpEarned} XP
                  </Text>
                </GlassCard>
              ))
            )}

            <SectionTitle title="Exam Notifications & Official Sources" />
            {workspace.notifications.map((n) => (
              <GlassCard key={n.id} style={styles.trackerCard}>
                <Text style={styles.catLabel}>{n.examName}</Text>
                <Text style={styles.notifText}>{n.message}</Text>
                <Text style={styles.examSub}>
                  Source: {n.source} • Verified: {n.lastVerifiedDate}
                </Text>
              </GlassCard>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  tabStrip: { maxHeight: 42 },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  tabChipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  tabChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  heroCard: { padding: 16, gap: 6 },
  eyebrow: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  heroTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.lg },
  heroMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  trackerCard: { padding: 14, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  examShort: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  countdownBadge: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 11 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  catChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  catText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  examCard: { padding: 14, gap: 6 },
  examCardSelected: { borderColor: THEME.colors.gold },
  catLabel: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  verifyLabel: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 10 },
  examTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.md },
  examSub: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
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
  notifText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
});
