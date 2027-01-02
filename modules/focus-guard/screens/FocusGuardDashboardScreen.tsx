import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { canPinStudy, pinStudy, releaseStudy } from '../android/focusProtectionBridge';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AnimatedBackground } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  CustomHeader,
  ErrorMessage,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';
import type { ChapterGroup } from '@/services/api/curriculumService';
import { useAppStore } from '@/stores/useAppStore';

import {
} from '../android/androidCapabilities';
import {
  CheckpointCard,
  ChuninExamView,
  FocusHistoryCard,
  FocusProtectionCard,
  FocusStatusCard,
  PlannedBreakCard,
  StudySessionCard,
} from '../components';
import { FOCUS_GUARD_CONFIG } from '../config/focusGuardConfig';
import { useFocusProtection } from '../hooks/useFocusProtection';
import { useFocusSession } from '../hooks/useFocusSession';
import {
  aggregateRinneganStudyMetrics,
  fetchCurriculumChapters,
  fetchCurriculumSubjects,
  generateChuninExamQuestions,
  verifyBreakUnlockWithBackend,
} from '../services/focusGuardService';
import { obitoVoiceOver } from '../services/voiceOverService';
import type { FocusCheckpointQuestion, FocusCheckpointResult } from '../types';
import { gradeChuninExam } from '../utils/chuninExamEngine';

type FocusGuardTab = 'dashboard' | 'session' | 'protection' | 'checkpoint';

export function FocusGuardDashboardScreen() {
  const student = useAppStore((s) => s.student);
  const onboarding = useAppStore((s) => s.onboarding);
  const grade = onboarding?.educationLevel || 'Grade 10';
  const board = onboarding?.educationBoard || 'CBSE';
  const uid = student.username || null;

  const [activeTab, setActiveTab] = useState<FocusGuardTab>('dashboard');
  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [chaptersData, setChaptersData] = useState<ChapterGroup[]>([]);
  const [selectedChapter, setSelectedChapter] = useState('');
  const [selectedLesson, setSelectedLesson] = useState('');
  const [curriculumLoading, setCurriculumLoading] = useState(true);
  const [curriculumError, setCurriculumError] = useState<string | null>(null);

  const [studyDurationMinutes, setStudyDurationMinutes] = useState<number>(
    FOCUS_GUARD_CONFIG.defaultStudyMinutes
  );
  const [plannedBreakMinutes, setPlannedBreakMinutes] = useState<number>(
    FOCUS_GUARD_CONFIG.defaultBreakMinutes
  );

  const [examQuestions, setExamQuestions] = useState<FocusCheckpointQuestion[]>([]);
  const [examSource, setExamSource] = useState<'sharingan_ai' | 'structured_fallback'>(
    'structured_fallback'
  );
  const [examLoading, setExamLoading] = useState(false);
  const [examResult, setExamResult] = useState<FocusCheckpointResult | null>(null);
  const [strictMode, setStrictMode] = useState(true);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [voiceCaption, setVoiceCaption] = useState<string | null>(null);
  const [voiceMuted, setVoiceMuted] = useState(false);

  const {
    activeSession,
    elapsedSeconds,
    history,
    historyLoading,
    errorText,
    clearError,
    refreshHistory,
    startSession,
    pauseSession,
    resumeSession,
    endSession,
    unlockBreakFromCheckpoint,
  } = useFocusSession(uid);

  const {
    apps,
    permissionState,
    protectionActive,
    detectedAppPackage,
    statusMessage,
    toggleApp,
    requestUsageAccess,
    refreshPermissions,
  } = useFocusProtection(activeSession?.status ?? 'idle');

  useEffect(() => {
    if (activeSession?.status !== 'active') return;
    return () => { void releaseStudy(); };
  }, [activeSession?.status]);

  const loadSubjects = useCallback(async () => {
    setCurriculumLoading(true);
    setCurriculumError(null);
    try {
      const list = await fetchCurriculumSubjects(grade, board);
      const names = list.map((s) => s.subject);
      setSubjects(names);
      if (names.length > 0) {
        setSelectedSubject((prev) => (prev && names.includes(prev) ? prev : names[0]));
      }
    } catch (err) {
      setCurriculumError(
        err instanceof Error ? err.message : 'Unable to load subjects from My Learning.'
      );
    } finally {
      setCurriculumLoading(false);
    }
  }, [board, grade]);

  useEffect(() => {
    const initial = setTimeout(() => void loadSubjects(), 0);
    return () => clearTimeout(initial);
  }, [loadSubjects]);

  useEffect(() => {
    if (!selectedSubject) return;
    let cancelled = false;
    void fetchCurriculumChapters(grade, board, selectedSubject)
      .then((groups) => {
        if (cancelled) return;
        setChaptersData(groups);
        const firstChap = groups[0]?.chapter ?? '';
        const firstLesson = groups[0]?.topics[0]?.topic ?? '';
        setSelectedChapter(firstChap);
        setSelectedLesson(firstLesson);
      })
      .catch(() => {
        if (!cancelled) {
          setChaptersData([]);
          setSelectedChapter('');
          setSelectedLesson('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [board, grade, selectedSubject]);

  useEffect(() => {
    obitoVoiceOver.setCaptionListener(setVoiceCaption);
    return () => {
      obitoVoiceOver.setCaptionListener(null);
      obitoVoiceOver.stop();
    };
  }, []);

  useEffect(() => {
    if (detectedAppPackage && activeSession?.status === 'active') {
      obitoVoiceOver.speak('distraction_detected');
    }
  }, [detectedAppPackage, activeSession?.status]);

  const chapterNames = chaptersData.map((c) => c.chapter);
  const activeChapterGroup = chaptersData.find((c) => c.chapter === selectedChapter);
  const lessonNames = (activeChapterGroup?.topics ?? []).map((t) => t.topic);

  const handleSelectChapter = (chap: string) => {
    setSelectedChapter(chap);
    const group = chaptersData.find((c) => c.chapter === chap);
    setSelectedLesson(group?.topics[0]?.topic ?? '');
  };

  const handleStartSession = () => {
    const subj = selectedSubject || 'General Study';
    const chap = selectedChapter || 'Core Chapter';
    const lesson = selectedLesson || 'Focused Lesson';
    obitoVoiceOver.speak('session_started');
    if (protectionActive) {
      obitoVoiceOver.speak('protection_activated');
    }
    void startSession({
      subjectId: subj.toLowerCase().replace(/\s+/g, '_'),
      subjectName: subj,
      chapterId: chap.toLowerCase().replace(/\s+/g, '_'),
      chapterTitle: chap,
      lessonId: lesson.toLowerCase().replace(/\s+/g, '_'),
      lessonTitle: lesson,
      studyDurationMinutes,
      plannedBreakMinutes,
      selectedApps: apps.filter((a) => a.selected),
    });
  };

  const rinneganMetrics = aggregateRinneganStudyMetrics(history);

  const handleStartChuninExam = async () => {
    setExamLoading(true);
    setExamResult(null);
    setUnlockError(null);
    obitoVoiceOver.speak('checkpoint_intro');
    try {
      const generated = await generateChuninExamQuestions({
        subjectName: selectedSubject || 'General Science',
        chapterTitle: selectedChapter || 'Core Chapter',
        lessonTitle: selectedLesson || 'Selected Lesson',
      });
      setExamQuestions(generated.questions);
      setExamSource(generated.source);
      obitoVoiceOver.speak('question_begins');
    } finally {
      setExamLoading(false);
    }
  };

  const handleSubmitChuninExam = async (
    answers: Record<string, string>,
    accessibilityAccommodationUsed: boolean
  ) => {
    const res = gradeChuninExam(
      activeSession?.id ?? `exam_${Date.now()}`,
      examQuestions,
      answers
    );
    obitoVoiceOver.speak('exam_results');
    try {
      const backendCheck = await verifyBreakUnlockWithBackend({
        sessionId: res.sessionId,
        plannedBreakMinutes,
        questionsCount: examQuestions.length,
        answeredCount: res.answeredCount,
        earnedPoints: res.earnedPoints,
        maxPoints: res.maxPoints,
        accessibilityAccommodationUsed,
      });
      const verifiedResult: FocusCheckpointResult = {
        ...res,
        breakUnlocked: backendCheck.breakUnlocked,
      };
      setExamResult(verifiedResult);
      if (backendCheck.breakUnlocked) {
        unlockBreakFromCheckpoint();
        obitoVoiceOver.speak('break_unlocked');
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Backend break-unlock verification failed. Planned break remains locked.';
      setUnlockError(msg);
      setExamResult({ ...res, breakUnlocked: false });
    }
  };

  return (
    <ScreenContainer>
      <AnimatedBackground />
      <CustomHeader
        title="SHINOBI FOCUS GUARD"
        subtitle="Study Session Management & Focus Shield"
        showBackButton
        onBackPress={() => router.back()}
      />

      <View style={styles.tabRow}>
        {(
          [
            { id: 'dashboard', label: 'Overview', icon: 'shield-outline' },
            { id: 'session', label: 'Study', icon: 'book-outline' },
            { id: 'protection', label: 'Shield', icon: 'lock-closed-outline' },
            { id: 'checkpoint', label: 'Checkpoint', icon: 'sparkles-outline' },
          ] as const
        ).map((item) => {
          const active = activeTab === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setActiveTab(item.id)}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
            >
              <Ionicons
                name={item.icon}
                size={15}
                color={active ? THEME.colors.textPrimary : THEME.colors.textSecondary}
              />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {errorText ? <ErrorMessage message={errorText} onRetry={clearError} /> : null}

        {/* Obito AI Voice-Over Caption & Controls */}
        <GlassCard style={styles.detailCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.detailTitle}>
              {strictMode ? 'STRICT FOCUS MODE: ON' : 'FLEXIBLE FOCUS MODE'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => {
                  const nextMuted = !voiceMuted;
                  setVoiceMuted(nextMuted);
                  obitoVoiceOver.updateSettings({ muted: nextMuted });
                }}
              >
                <Ionicons
                  name={voiceMuted ? 'volume-mute' : 'volume-high'}
                  size={18}
                  color={THEME.colors.crimsonGlow}
                />
              </Pressable>
              <Pressable
                disabled={activeSession?.status === 'active'}
                onPress={() => setStrictMode((v) => !v)}
              >
                <Text style={styles.tabText}>
                  {activeSession?.status === 'active' ? 'Locked' : 'Toggle Mode'}
                </Text>
              </Pressable>
            </View>
          </View>
          <Text style={styles.detailBody}>
            {voiceCaption ??
              'Voice-over captions appear here. Complete all 10 Chunin Exam questions to unlock your planned break (backend-verified).'}
          </Text>
        </GlassCard>

        {/* Distraction Warning Banner */}
        {detectedAppPackage && activeSession?.status === 'active' ? (
          <GlassCard style={styles.detailCard}>
            <Text style={[styles.detailTitle, { color: THEME.colors.crimsonGlow }]}>
              YOUR TRAINING IS NOT COMPLETE.
            </Text>
            <Text style={styles.detailBody}>
              Shinobi, your mission is still active. Return to your lesson and complete your Chunin
              Exam before your planned break. ({detectedAppPackage})
            </Text>
            <PrimaryButton title="Return to OBITO AI" onPress={() => setActiveTab('checkpoint')} />
          </GlassCard>
        ) : null}

        {activeTab === 'dashboard' && (
          <>
            <FocusStatusCard
              status={activeSession?.status ?? 'idle'}
              subjectName={activeSession?.subjectName || selectedSubject || 'Select Subject'}
              chapterTitle={activeSession?.chapterTitle || selectedChapter || 'Select Chapter'}
              lessonTitle={activeSession?.lessonTitle || selectedLesson || 'Select Lesson'}
              elapsedSeconds={elapsedSeconds}
              studyDurationMinutes={studyDurationMinutes}
              plannedBreakMinutes={plannedBreakMinutes}
              checkpointQuestionsCount={FOCUS_GUARD_CONFIG.checkpointQuestionCount}
              onStartSession={handleStartSession}
              onPauseSession={pauseSession}
              onResumeSession={resumeSession}
              onEndSession={() => void endSession('end')}
            />

            <SectionTitle
              title="Study & Protection Controls"
              subtitle={`Total Recorded: ${Math.round(rinneganMetrics.totalStudySeconds / 60)}m • Completed: ${rinneganMetrics.completedSessions}`}
            />

            <StudySessionCard
              subjects={subjects}
              selectedSubject={selectedSubject}
              chapters={chapterNames}
              selectedChapter={selectedChapter}
              lessons={lessonNames}
              selectedLesson={selectedLesson}
              studyDurationMinutes={studyDurationMinutes}
              curriculumLoading={curriculumLoading}
              curriculumError={curriculumError}
              onRetryCurriculum={() => void loadSubjects()}
              onSelectSubject={setSelectedSubject}
              onSelectChapter={handleSelectChapter}
              onSelectLesson={setSelectedLesson}
              onSelectDuration={setStudyDurationMinutes}
              onOpenSetup={() => setActiveTab('session')}
            />

            <FocusProtectionCard
              apps={apps}
              permissionState={permissionState}
              protectionActive={protectionActive}
              detectedAppPackage={detectedAppPackage}
              statusMessage={statusMessage}
              onToggleApp={toggleApp}
              onReviewPermissions={() => setActiveTab('protection')}
            />

            <CheckpointCard
              questionsPlanned={FOCUS_GUARD_CONFIG.checkpointQuestionCount}
              answeredCount={0}
              lessonTitle={selectedLesson || 'Selected Lesson'}
              onPreviewCheckpoint={() => setActiveTab('checkpoint')}
            />

            <PlannedBreakCard
              presetsMinutes={FOCUS_GUARD_CONFIG.supportedBreakPresetsMinutes}
              selectedBreakMinutes={plannedBreakMinutes}
              breakUnlocked={activeSession?.status === 'break_unlocked'}
              onSelectBreakMinutes={setPlannedBreakMinutes}
              onEmergencyBypass={() => void endSession('end')}
            />

            <FocusHistoryCard
              history={history}
              loading={historyLoading}
              error={null}
              onRetry={() => void refreshHistory()}
            />
          </>
        )}

        {activeTab === 'session' && (
          <>
            <StudySessionCard
              subjects={subjects}
              selectedSubject={selectedSubject}
              chapters={chapterNames}
              selectedChapter={selectedChapter}
              lessons={lessonNames}
              selectedLesson={selectedLesson}
              studyDurationMinutes={studyDurationMinutes}
              curriculumLoading={curriculumLoading}
              curriculumError={curriculumError}
              onRetryCurriculum={() => void loadSubjects()}
              onSelectSubject={setSelectedSubject}
              onSelectChapter={handleSelectChapter}
              onSelectLesson={setSelectedLesson}
              onSelectDuration={setStudyDurationMinutes}
              onOpenSetup={() => setActiveTab('dashboard')}
            />
            <PrimaryButton
              title="Start Session & Return to Dashboard"
              onPress={() => {
                handleStartSession();
                setActiveTab('dashboard');
              }}
            />
          </>
        )}

        {activeTab === 'protection' && (
          <GlassCard style={styles.detailCard}>
            <Text style={styles.detailTitle}>Android focus options</Text>
            <Text style={styles.detailBody}>
              {canPinStudy()
                ? 'Pin OBITO during an active session to stay in the app. Android asks for confirmation and allows you to unpin at any time. Pausing or finishing a session releases the pin. Optional Usage Access detects selected apps on this device.'
                : 'This build cannot block apps directly. On Android, use Digital Wellbeing → Focus mode to choose distracting apps and turn on blocking.'}
            </Text>
            {Platform.OS === 'android' && (
              <PrimaryButton
                title={canPinStudy() ? 'Pin active study session' : 'Open Android settings'}
                disabled={canPinStudy() && activeSession?.status !== 'active'}
                onPress={() => void pinStudy().catch(() => Alert.alert('Enable app pinning in Android settings first.'))}
                style={{ marginBottom: 10 }}
              />
            )}
            {statusMessage ? <Text style={styles.detailBody}>{statusMessage}</Text> : null}
            {canPinStudy() && <>
              <Text style={styles.detailBody}>Usage Access: {permissionState.usageStatsGranted ? 'Granted' : 'Off'}</Text>
            <PrimaryButton
              title="Open Android Usage Access Settings"
              onPress={() => void requestUsageAccess()}
              style={{ marginBottom: 10 }}
            />
            <SecondaryButton
              title="Re-check Permission Status"
              onPress={() => void refreshPermissions()}
              style={{ marginBottom: 10 }}
            />
            </>}
            <SecondaryButton
              title="Back to Focus Dashboard"
              onPress={() => setActiveTab('dashboard')}
            />
          </GlassCard>
        )}

        {activeTab === 'checkpoint' && (
          <ChuninExamView
            subjectName={selectedSubject || 'General'}
            lessonTitle={selectedLesson || 'Selected Lesson'}
            questions={examQuestions}
            source={examSource}
            loading={examLoading}
            result={examResult}
            strictMode={strictMode}
            unlockError={unlockError}
            onStartExam={() => void handleStartChuninExam()}
            onSubmitExam={(answers, acc) => void handleSubmitChuninExam(answers, acc)}
            onBackToDashboard={() => setActiveTab('dashboard')}
          />
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 15, 27, 0.72)',
  },
  tabBtnActive: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: 'rgba(181, 9, 50, 0.25)',
  },
  tabText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  tabTextActive: {
    color: THEME.colors.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  detailCard: {
    marginBottom: 16,
  },
  detailTitle: {
    fontFamily: FONT_FAMILIES.displayBold,
    fontSize: 17,
    color: THEME.colors.textPrimary,
    marginBottom: 10,
  },
  detailBody: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    color: THEME.colors.textSecondary,
    lineHeight: 21,
    marginBottom: 16,
  },
});
