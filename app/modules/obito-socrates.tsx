import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { KamuiCinematicBackground, SharinganEnergyOrb } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  IconButton,
  PrimaryButton,
  ScreenContainer,
  SectionTitle,
} from '@/components/common';
import { SocratesReportView } from '@/components/socrates/SocratesReportView';
import { SocratesSessionView } from '@/components/socrates/SocratesSessionView';
import { SocratesSetupView } from '@/components/socrates/SocratesSetupView';
import { THEME } from '@/constants/theme';
import {
  socratesService,
  type ReflectionReport,
  type SocratesDifficulty,
  type SocratesMessage,
  type SocratesMode,
  type SocratesSession,
  type SocratesStats,
} from '@/services/api/socratesService';
import { useAppStore } from '@/stores/useAppStore';

type ViewState = 'home' | 'setup' | 'session' | 'report';

const HOME_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'Computer Science',
  'Social Science',
];

const SUGGESTED_TOPICS = [
  { subject: 'Biology', topic: 'Photosynthesis' },
  { subject: 'Physics', topic: 'Newton’s Laws of Motion' },
  { subject: 'Mathematics', topic: 'Quadratic Equations' },
  { subject: 'Computer Science', topic: 'Recursion & Base Cases' },
];

export default function ObitoSocratesScreen() {
  const router = useRouter();
  const onboarding = useAppStore((s) => s.onboarding);

  const [view, setView] = useState<ViewState>('home');
  const [sessions, setSessions] = useState<SocratesSession[]>([]);
  const [stats, setStats] = useState<SocratesStats>({
    totalSessions: 0,
    completedSessions: 0,
    questionsAnswered: 0,
    hintsUsed: 0,
  });

  const [selectedSubject, setSelectedSubject] = useState(
    onboarding?.subjects?.[0] || 'Physics'
  );
  const [activeSession, setActiveSession] = useState<SocratesSession | null>(null);
  const [messages, setMessages] = useState<SocratesMessage[]>([]);
  const [report, setReport] = useState<ReflectionReport | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const refreshHistory = () => {
    socratesService
      .listSessions()
      .then((res) => {
        setSessions(res.sessions);
        setStats(res.stats);
      })
      .catch(() => {
        // Keep current local state
      });
  };

  useEffect(() => {
    refreshHistory();
  }, []);

  const handleStartSession = async (setup: {
    grade: string;
    subject: string;
    topic: string;
    difficulty: SocratesDifficulty;
    language: string;
    objective: string;
  }) => {
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await socratesService.startSession(setup);
      setActiveSession(res.session);
      setMessages(res.messages);
      setView('session');
      refreshHistory();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to start Socratic session.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleQuickTopic = (subject: string, topic: string) => {
    void handleStartSession({
      grade: onboarding?.educationLevel || 'Grade 10',
      subject,
      topic,
      difficulty: 'beginner',
      language: onboarding?.preferredLanguage || 'English',
      objective: `Discover ${topic} step-by-step through guided questions`,
    });
  };

  const handleOpenSession = async (sess: SocratesSession) => {
    if (sess.status === 'completed' && sess.reflectionReport) {
      setActiveSession(sess);
      setReport(sess.reflectionReport);
      setView('report');
      return;
    }

    setErrorMsg('');
    setBusy(true);
    try {
      const detail = await socratesService.getSession(sess.id);
      setActiveSession(detail.session);
      setMessages(detail.messages);
      setView('session');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resume session.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await socratesService.deleteSession(id);
      refreshHistory();
    } catch {
      setErrorMsg('Unable to delete session.');
    }
  };

  const handleSendAnswer = async (answer: string) => {
    if (!activeSession) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await socratesService.respond(
        activeSession.id,
        answer,
        activeSession.language
      );
      setActiveSession(res.session);
      setMessages(res.messages);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process response.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestHint = async (level: 1 | 2 | 3) => {
    if (!activeSession) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await socratesService.requestHint(activeSession.id, level);
      setActiveSession(res.session);
      setMessages((prev) => [...prev, res.message]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate hint.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMode = async (mode: SocratesMode) => {
    if (!activeSession) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await socratesService.toggleMode(activeSession.id, mode);
      setActiveSession(res.session);
      setMessages((prev) => [...prev, res.message]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to switch mode.');
    } finally {
      setBusy(false);
    }
  };

  const handleEndSession = async () => {
    if (!activeSession) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await socratesService.endSession(activeSession.id);
      setActiveSession(res.session);
      setReport(res.report);
      setView('report');
      refreshHistory();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate reflection report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="study" />

      <CustomHeader
        title="OBITO SOCRATES"
        subtitle="Discover knowledge through questions."
        showBackButton
        onBackPress={() => {
          if (view !== 'home') {
            setView('home');
            setErrorMsg('');
          } else {
            router.back();
          }
        }}
      />

      {view === 'home' ? (
        <ScrollView contentContainerStyle={styles.homeContent} showsVerticalScrollIndicator={false}>
          <View style={styles.orbSection}>
            <SharinganEnergyOrb size={156} state="idle" />
            <Text style={styles.heroTitle}>OBITO SOCRATES</Text>
            <Text style={styles.heroSub}>Discover knowledge through questions.</Text>
            <PrimaryButton
              title="Start Learning"
              rightIcon={<Ionicons name="arrow-forward" size={18} color={THEME.colors.textPrimary} />}
              onPress={() => {
                setErrorMsg('');
                setView('setup');
              }}
              style={styles.startBtn}
            />
          </View>

          {errorMsg ? <ErrorMessage title="Obito Socrates" message={errorMsg} /> : null}

          {/* Real Learning Statistics */}
          <View style={styles.statsRow}>
            <GlassCard style={styles.statCard}>
              <Text style={styles.statVal}>{stats.totalSessions}</Text>
              <Text style={styles.statLabel}>Sessions</Text>
            </GlassCard>
            <GlassCard style={styles.statCard}>
              <Text style={styles.statVal}>{stats.questionsAnswered}</Text>
              <Text style={styles.statLabel}>Answered</Text>
            </GlassCard>
            <GlassCard style={styles.statCard}>
              <Text style={styles.statVal}>{stats.hintsUsed}</Text>
              <Text style={styles.statLabel}>Hints Used</Text>
            </GlassCard>
          </View>

          {/* Subject Selection */}
          <SectionTitle title="Select Subject" accent="purple" />
          <View style={styles.chipGrid}>
            {HOME_SUBJECTS.map((sub) => (
              <Pressable
                key={sub}
                onPress={() => setSelectedSubject(sub)}
                style={[styles.chip, selectedSubject === sub && styles.chipActive]}
              >
                <Text style={[styles.chipText, selectedSubject === sub && styles.chipTextActive]}>
                  {sub}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Suggested Topics */}
          <SectionTitle title="Suggested Topics" accent="crimson" />
          <View style={styles.topicsList}>
            {SUGGESTED_TOPICS.map((item) => (
              <Pressable
                key={item.topic}
                onPress={() => handleQuickTopic(item.subject, item.topic)}
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <GlassCard style={styles.topicCard}>
                  <View style={styles.topicRow}>
                    <Ionicons name="help-buoy-outline" size={20} color={THEME.colors.purpleGlow} />
                    <View style={styles.topicTextWrap}>
                      <Text style={styles.topicTitle}>{item.topic}</Text>
                      <Text style={styles.topicSub}>{item.subject} • Guided Inquiry</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={THEME.colors.silverMuted} />
                  </View>
                </GlassCard>
              </Pressable>
            ))}
          </View>

          {/* Recent Learning Sessions */}
          <SectionTitle title="Recent Learning Sessions" accent="purple" />
          {sessions.length === 0 ? (
            <EmptyState
              title="No Socratic Sessions Yet"
              description="Tap Start Learning or pick a suggested topic to begin your first guided inquiry."
              actionLabel="Start Learning"
              onAction={() => setView('setup')}
            />
          ) : (
            <View style={styles.topicsList}>
              {sessions.map((sess) => (
                <GlassCard key={sess.id} style={styles.topicCard}>
                  <View style={styles.topicRow}>
                    <Pressable
                      onPress={() => void handleOpenSession(sess)}
                      style={styles.topicTextWrap}
                    >
                      <Text numberOfLines={1} style={styles.topicTitle}>
                        {sess.topic}
                      </Text>
                      <Text style={styles.topicSub}>
                        {sess.subject} • {sess.status === 'completed' ? 'Report Ready' : 'In Progress'}
                      </Text>
                    </Pressable>
                    <IconButton
                      icon="trash-outline"
                      variant="crimson"
                      accessibilityLabel="Delete session"
                      onPress={() => void handleDeleteSession(sess.id)}
                    />
                  </View>
                </GlassCard>
              ))}
            </View>
          )}
        </ScrollView>
      ) : null}

      {view === 'setup' ? (
        <SocratesSetupView
          initialGrade={onboarding?.educationLevel || 'Grade 10'}
          initialSubject={selectedSubject}
          initialLanguage={onboarding?.preferredLanguage || 'English'}
          loading={busy}
          error={errorMsg}
          onStart={(setup) => void handleStartSession(setup)}
          onCancel={() => setView('home')}
        />
      ) : null}

      {view === 'session' && activeSession ? (
        <SocratesSessionView
          session={activeSession}
          messages={messages}
          busy={busy}
          error={errorMsg}
          onSendAnswer={(ans) => void handleSendAnswer(ans)}
          onRequestHint={(lvl) => void handleRequestHint(lvl)}
          onToggleMode={(mode) => void handleToggleMode(mode)}
          onEndSession={() => void handleEndSession()}
          onChangeLanguage={(lang) =>
            setActiveSession((prev) => (prev ? { ...prev, language: lang } : prev))
          }
        />
      ) : null}

      {view === 'report' && report ? (
        <SocratesReportView
          report={report}
          onStartNew={() => setView('setup')}
          onBackHome={() => setView('home')}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  homeContent: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  orbSection: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: THEME.spacing.sm,
  },
  heroTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 22,
    letterSpacing: 1.5,
    marginTop: 4,
  },
  heroSub: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 13,
    marginBottom: 6,
  },
  startBtn: {
    width: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 20,
    textAlign: 'center',
  },
  statLabel: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 11,
    textAlign: 'center',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.xs,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  chipActive: {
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
  topicsList: {
    gap: THEME.spacing.sm,
  },
  pressed: {
    opacity: 0.82,
  },
  topicCard: {
    paddingVertical: 2,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  topicTextWrap: {
    flex: 1,
  },
  topicTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 14,
  },
  topicSub: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 11.5,
  },
});
