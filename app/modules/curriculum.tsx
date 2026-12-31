import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { KamuiCinematicBackground, LoadingState } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  ProgressBar,
  ScreenContainer,
  SectionTitle,
} from '@/components/common';
import { TopicDetailView } from '@/components/curriculum/TopicDetailView';
import { THEME } from '@/constants/theme';
import {
  curriculumService,
  type ChapterGroup,
  type CurriculumTopic,
  type GradeSummary,
  type SubjectSummary,
  type VerificationStatus,
} from '@/services/api/curriculumService';
import { useAppStore } from '@/stores/useAppStore';

type CurriculumStep = 'grades' | 'subjects' | 'chapters' | 'topic';

export default function CurriculumScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const onboarding = useAppStore((s) => s.onboarding);

  const [step, setStep] = useState<CurriculumStep>('grades');
  const [grades, setGrades] = useState<GradeSummary[]>([]);
  const [boards, setBoards] = useState<string[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<string>(
    onboarding?.educationLevel || 'Grade 10'
  );
  const [selectedBoard, setSelectedBoard] = useState<string>(
    onboarding?.educationBoard || 'CBSE'
  );
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [chapters, setChapters] = useState<ChapterGroup[]>([]);
  const [subjectStatus, setSubjectStatus] = useState<VerificationStatus>('pending_verification');
  const [activeTopic, setActiveTopic] = useState<CurriculumTopic | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    curriculumService
      .getGrades()
      .then((res) => {
        if (!active) return;
        setGrades(res.grades);
        setBoards(res.boards);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load curriculum.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadSubjects = async (grade: string, board: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await curriculumService.getSubjects(grade, board);
      setSubjects(res.subjects);
      setStep('subjects');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load subjects.');
    } finally {
      setLoading(false);
    }
  };

  const loadChapters = async (grade: string, board: string, subject: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await curriculumService.getChapters(grade, board, subject);
      setChapters(res.chapters);
      setSubjectStatus(res.verificationStatus);
      setSelectedSubject(subject);
      setStep('chapters');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load chapters.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenTopic = (topic: CurriculumTopic) => {
    setActiveTopic(topic);
    setStep('topic');
  };

  const handleToggleComplete = async () => {
    if (!activeTopic) return;
    try {
      const res = await curriculumService.toggleComplete(activeTopic.id);
      setActiveTopic((prev) => (prev ? { ...prev, completed: res.completed } : prev));
      const gradesRes = await curriculumService.getGrades();
      setGrades(gradesRes.grades);
    } catch {
      setErrorMsg('Unable to update topic progress.');
    }
  };

  const handleBack = () => {
    if (step === 'topic') setStep('chapters');
    else if (step === 'chapters') setStep('subjects');
    else if (step === 'subjects') setStep('grades');
    else router.back();
  };

  const cardWidth = width >= 768 ? '48.5%' : '100%';

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="study" />

      <CustomHeader
        title="SHINOBI KNOWLEDGE ARCHIVE"
        subtitle={
          step === 'grades'
            ? 'Grades 1–12 School Curriculum'
            : step === 'subjects'
              ? `${selectedGrade} • ${selectedBoard}`
              : step === 'chapters'
                ? `${selectedGrade} • ${selectedSubject}`
                : activeTopic?.chapter || 'Topic'
        }
        showBackButton
        onBackPress={handleBack}
      />

      {/* Breadcrumb Trail */}
      <View style={styles.breadcrumbBar}>
        <Pressable onPress={() => setStep('grades')}>
          <Text style={styles.crumbActive}>Grades</Text>
        </Pressable>
        {step !== 'grades' ? (
          <>
            <Text style={styles.crumbSep}>›</Text>
            <Pressable onPress={() => setStep('subjects')}>
              <Text style={styles.crumbActive}>{selectedGrade}</Text>
            </Pressable>
          </>
        ) : null}
        {step === 'chapters' || step === 'topic' ? (
          <>
            <Text style={styles.crumbSep}>›</Text>
            <Pressable onPress={() => setStep('chapters')}>
              <Text style={styles.crumbActive}>{selectedSubject}</Text>
            </Pressable>
          </>
        ) : null}
        {step === 'topic' && activeTopic ? (
          <>
            <Text style={styles.crumbSep}>›</Text>
            <Text numberOfLines={1} style={styles.crumbCurrent}>
              {activeTopic.topic}
            </Text>
          </>
        ) : null}
      </View>

      {errorMsg ? (
        <View style={styles.padBox}>
          <ErrorMessage title="Curriculum" message={errorMsg} />
        </View>
      ) : null}

      {loading ? (
        <View style={styles.padBox}>
          <GlassCard>
            <LoadingState size={42} label="Loading Curriculum Archive..." />
          </GlassCard>
        </View>
      ) : null}

      {/* STEP 1: GRADES 1-12 */}
      {!loading && step === 'grades' ? (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <SectionTitle
            title="Select Education Board"
            subtitle="Curriculum adapts to your board & grade"
            accent="purple"
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.boardRow}>
            {boards.map((board) => (
              <Pressable
                key={board}
                onPress={() => setSelectedBoard(board)}
                style={[styles.boardChip, selectedBoard === board && styles.boardChipActive]}
              >
                <Text style={[styles.boardText, selectedBoard === board && styles.boardTextActive]}>
                  {board}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <SectionTitle title="Grades 1 – 12" accent="crimson" />
          <View style={styles.grid}>
            {grades.map((g, idx) => (
              <Animated.View
                key={g.grade}
                entering={FadeInDown.duration(260).delay(idx * 25)}
                style={{ width: cardWidth }}
              >
                <Pressable
                  onPress={() => {
                    setSelectedGrade(g.grade);
                    void loadSubjects(g.grade, selectedBoard);
                  }}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <GlassCard style={styles.gradeCard}>
                    <View style={styles.gradeTop}>
                      <Text style={styles.gradeTitle}>{g.grade}</Text>
                      <View
                        style={[
                          styles.statusPill,
                          g.verificationStatus === 'verified'
                            ? styles.verifiedPill
                            : styles.pendingPill,
                        ]}
                      >
                        <Text style={styles.statusPillText}>
                          {g.verificationStatus === 'verified' ? 'Verified' : 'Pending Verification'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.gradeDesc}>{g.description}</Text>
                    <ProgressBar
                      progress={g.progressPercent}
                      label={`${g.completedCount} / ${g.verifiedTopicsCount} verified topics`}
                      accent={g.verificationStatus === 'verified' ? 'crimson' : 'purple'}
                      height={6}
                    />
                  </GlassCard>
                </Pressable>
              </Animated.View>
            ))}
          </View>
        </ScrollView>
      ) : null}

      {/* STEP 2: SUBJECTS FOR SELECTED GRADE & BOARD */}
      {!loading && step === 'subjects' ? (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <SectionTitle
            title={`${selectedGrade} Subjects`}
            subtitle={`${selectedBoard} Curriculum`}
            accent="crimson"
          />

          <View style={styles.grid}>
            {subjects.map((sub) => (
              <View key={sub.subject} style={{ width: cardWidth }}>
                <Pressable
                  onPress={() => void loadChapters(selectedGrade, selectedBoard, sub.subject)}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <GlassCard style={styles.gradeCard}>
                    <View style={styles.gradeTop}>
                      <Text style={styles.gradeTitle}>{sub.subject}</Text>
                      <View
                        style={[
                          styles.statusPill,
                          sub.verificationStatus === 'verified'
                            ? styles.verifiedPill
                            : styles.pendingPill,
                        ]}
                      >
                        <Text style={styles.statusPillText}>
                          {sub.verificationStatus === 'verified' ? 'Verified' : 'Pending Verification'}
                        </Text>
                      </View>
                    </View>
                    <ProgressBar
                      progress={sub.progressPercent}
                      label={`${sub.verifiedTopicsCount} verified topic(s)`}
                      height={6}
                    />
                  </GlassCard>
                </Pressable>
              </View>
            ))}
          </View>
        </ScrollView>
      ) : null}

      {/* STEP 3: CHAPTERS & TOPICS */}
      {!loading && step === 'chapters' ? (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <SectionTitle
            title={`${selectedSubject} Chapters`}
            subtitle={`${selectedGrade} • ${selectedBoard}`}
            accent="purple"
          />

          {chapters.length === 0 ? (
            <EmptyState
              title="Curriculum Pending Verification"
              description={`Verified ${selectedBoard} syllabus chapters for ${selectedGrade} ${selectedSubject} have not been imported yet. You can still ask SHARINGAN AI for help on any topic.`}
              actionLabel="Ask SHARINGAN AI"
              onAction={() =>
                router.push(
                  `/modules/sharingan-ai?topic=${encodeURIComponent(
                    `${selectedGrade} ${selectedBoard} ${selectedSubject}`
                  )}` as never
                )
              }
            />
          ) : (
            <View style={styles.chapterStack}>
              {chapters.map((ch) => (
                <GlassCard key={ch.chapter} style={styles.chapterCard}>
                  <Text style={styles.chapterHeading}>{ch.chapter}</Text>
                  {ch.topics.map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() => handleOpenTopic(t)}
                      style={styles.topicRow}
                    >
                      <Ionicons
                        name={t.completed ? 'checkmark-circle' : 'book-outline'}
                        size={18}
                        color={t.completed ? THEME.colors.success : THEME.colors.crimsonGlow}
                      />
                      <Text style={styles.topicName}>{t.topic}</Text>
                      <Ionicons name="chevron-forward" size={16} color={THEME.colors.silverMuted} />
                    </Pressable>
                  ))}
                </GlassCard>
              ))}
              {subjectStatus === 'verified' ? (
                <Text style={styles.sourceFootnote}>
                  Showing verified syllabus entries. Unimported chapters remain marked pending verification.
                </Text>
              ) : null}
            </View>
          )}
        </ScrollView>
      ) : null}

      {/* STEP 4: TOPIC LEARNING EXPERIENCE */}
      {!loading && step === 'topic' && activeTopic ? (
        <TopicDetailView
          topic={activeTopic}
          onToggleComplete={() => void handleToggleComplete()}
          onAskSharinganAi={() =>
            router.push(
              `/modules/sharingan-ai?topic=${encodeURIComponent(
                `Explain ${activeTopic.topic} (${activeTopic.grade} ${activeTopic.board} ${activeTopic.subject})`
              )}` as never
            )
          }
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 8,
    backgroundColor: 'rgba(12, 9, 20, 0.85)',
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  crumbActive: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  crumbSep: {
    color: THEME.colors.silverMuted,
    fontSize: 12,
  },
  crumbCurrent: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  padBox: {
    padding: THEME.spacing.md,
  },
  scrollContent: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  boardRow: {
    gap: 8,
  },
  boardChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  boardChipActive: {
    backgroundColor: THEME.colors.purple,
    borderColor: THEME.colors.purpleGlow,
  },
  boardText: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  boardTextActive: {
    color: THEME.colors.textPrimary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.sm,
  },
  pressed: {
    opacity: 0.84,
  },
  gradeCard: {
    gap: 8,
  },
  gradeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gradeTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 16,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
  },
  verifiedPill: {
    backgroundColor: THEME.colors.successMuted,
    borderColor: THEME.colors.success,
  },
  pendingPill: {
    backgroundColor: THEME.colors.warningMuted,
    borderColor: THEME.colors.warning,
  },
  statusPillText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 10,
  },
  gradeDesc: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  chapterStack: {
    gap: THEME.spacing.md,
  },
  chapterCard: {
    gap: THEME.spacing.sm,
  },
  chapterHeading: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 15,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  topicName: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 13.5,
  },
  sourceFootnote: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 11.5,
    textAlign: 'center',
  },
});
