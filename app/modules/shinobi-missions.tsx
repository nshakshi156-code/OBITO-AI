import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ProgressBar,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { AiStudyPlanView } from '@/components/missions/AiStudyPlanView';
import { FocusModeView } from '@/components/missions/FocusModeView';
import { SmartSchedulerView } from '@/components/missions/SmartSchedulerView';
import { THEME } from '@/constants/theme';
import {
  FocusSessionRecord,
  MissionDifficulty,
  MissionPreferences,
  MissionPriority,
  missionsService,
  MissionsWorkspace,
  StudyMission,
  StudyPlan,
} from '@/services/api/missionsService';
import { useAppStore } from '@/stores/useAppStore';

type MissionsTab = 'command' | 'ai_plan' | 'scheduler' | 'focus' | 'create';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function ShinobiMissionsScreen() {
  const params = useLocalSearchParams<{
    title?: string;
    subject?: string;
    chapter?: string;
    sourceModule?: string;
  }>();
  const onboarding = useAppStore((s) => s.onboarding);
  const defaultGrade = onboarding?.educationLevel || 'Grade 10';
  const defaultBoard = onboarding?.educationBoard || 'CBSE';
  const defaultSubjects = onboarding?.subjects ?? ['Mathematics', 'Physics'];

  const [tab, setTab] = useState<MissionsTab>(params.title ? 'create' : 'command');
  const [workspace, setWorkspace] = useState<MissionsWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [focusMission, setFocusMission] = useState<StudyMission | null>(null);

  // Create / Edit Custom Mission state
  const [editingMissionId, setEditingMissionId] = useState<string | null>(null);
  const [mTitle, setMTitle] = useState(params.title || '');
  const [mSubject, setMSubject] = useState(params.subject || defaultSubjects[0] || 'Mathematics');
  const [mChapter, setMChapter] = useState(params.chapter || '');
  const [mTopic, setMTopic] = useState('');
  const [mDesc, setMDesc] = useState('');
  const [mDuration, setMDuration] = useState('30');
  const [mDifficulty, setMDifficulty] = useState<MissionDifficulty>('medium');
  const [mPriority, setMPriority] = useState<MissionPriority>('medium');
  const [mDueDate, setMDueDate] = useState(() => todayIso());
  const [mStartTime, setMStartTime] = useState('16:00');
  const [mXp, setMXp] = useState('60');

  const refreshWorkspace = useCallback(() => {
    setErrorText(null);
    return missionsService
      .getWorkspace()
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Shinobi Missions.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    missionsService
      .getWorkspace()
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Shinobi Missions.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openEditorForMission = (m: StudyMission | null) => {
    if (m) {
      setEditingMissionId(m.id);
      setMTitle(m.title);
      setMSubject(m.subject);
      setMChapter(m.chapter);
      setMTopic(m.topic);
      setMDesc(m.description);
      setMDuration(String(m.durationMinutes));
      setMDifficulty(m.difficulty);
      setMPriority(m.priority);
      setMDueDate(m.dueDate);
      setMStartTime(m.startTime);
      setMXp(String(m.xpReward));
    } else {
      setEditingMissionId(null);
      setMTitle('');
      setMSubject(defaultSubjects[0] || 'Mathematics');
      setMChapter('');
      setMTopic('');
      setMDesc('');
      setMDuration('30');
      setMDifficulty('medium');
      setMPriority('medium');
      setMDueDate(todayIso());
      setMStartTime('16:00');
      setMXp('60');
    }
    setTab('create');
  };

  const handleSaveMission = async () => {
    setErrorText(null);
    if (!mTitle.trim()) {
      setErrorText('Mission title is required.');
      return;
    }
    const payload = {
      title: mTitle.trim(),
      subject: mSubject.trim() || 'General',
      chapter: mChapter.trim(),
      topic: mTopic.trim(),
      description: mDesc.trim(),
      durationMinutes: Math.max(10, Math.min(240, Number(mDuration) || 30)),
      difficulty: mDifficulty,
      priority: mPriority,
      dueDate: mDueDate.trim() || todayIso(),
      startTime: mStartTime.trim() || '16:00',
      xpReward: Math.max(10, Math.min(500, Number(mXp) || 60)),
      sourceModule: params.sourceModule || 'shinobi-missions',
    };

    try {
      if (editingMissionId) {
        await missionsService.updateMission(editingMissionId, payload);
        setBannerText('Mission updated.');
      } else {
        await missionsService.createMission(payload);
        setBannerText('New mission added to your schedule.');
      }
      await refreshWorkspace();
      setTab('command');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to save mission.');
    }
  };

  const handleCompleteMission = async (missionId: string) => {
    setErrorText(null);
    try {
      const res = await missionsService.completeMission(missionId);
      setBannerText(
        res.xpAwardedNow > 0
          ? `Mission complete! +${res.xpAwardedNow} XP earned (Total: ${res.totalXp} XP).`
          : 'Mission already completed (duplicate XP prevented).'
      );
      await refreshWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to complete mission.');
    }
  };

  const handleDeleteMission = async (missionId: string) => {
    setErrorText(null);
    try {
      await missionsService.deleteMission(missionId);
      await refreshWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to delete mission.');
    }
  };

  const handleAdaptiveReplan = async () => {
    setErrorText(null);
    try {
      const res = await missionsService.applyAdaptiveReplan();
      setBannerText(
        `Adaptive Planner rescheduled ${res.rescheduled.length} mission(s)${
          res.addedRevision ? ` and added "${res.addedRevision.title}"` : ''
        }.`
      );
      await refreshWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Adaptive replan failed.');
    }
  };

  const handlePlanGenerated = (_plan: StudyPlan, _created: StudyMission[]) => {
    setBannerText('AI Study Plan generated and scheduled without overlaps.');
    void refreshWorkspace();
    setTab('command');
  };

  const renderMissionCard = (m: StudyMission, isMissed = false) => (
    <GlassCard key={m.id} style={styles.missionCard}>
      <View style={styles.mTopRow}>
        <View style={styles.mBadges}>
          <View style={[styles.badge, styles.badgeSub]}>
            <Text style={styles.badgeText}>{m.subject}</Text>
          </View>
          <View style={[styles.badge, m.priority === 'high' ? styles.badgeHigh : styles.badgeNormal]}>
            <Text style={styles.badgeText}>{m.priority.toUpperCase()}</Text>
          </View>
          <View style={[styles.badge, styles.badgeXp]}>
            <Text style={styles.badgeText}>+{m.xpReward} XP</Text>
          </View>
        </View>
        <Text style={styles.mDuration}>{m.durationMinutes}m</Text>
      </View>

      <Text style={styles.mTitle}>{m.title}</Text>
      {m.chapter || m.topic ? (
        <Text style={styles.mChapter}>
          {[m.chapter, m.topic].filter(Boolean).join(' • ')}
        </Text>
      ) : null}
      {m.description ? <Text style={styles.mDesc}>{m.description}</Text> : null}

      <Text style={[styles.mSchedule, isMissed && { color: THEME.colors.gold }]}>
        {isMissed ? `Unfinished from ${m.dueDate}` : `${m.dueDate} • ${m.startTime}–${m.endTime}`} •{' '}
        Difficulty: {m.difficulty}
      </Text>

      <View style={styles.mActions}>
        {m.status !== 'completed' ? (
          <>
            <Pressable
              onPress={() => {
                setFocusMission(m);
                setTab('focus');
              }}
              style={styles.actionBtnPurple}
            >
              <Ionicons name="timer-outline" size={14} color={THEME.colors.textPrimary} />
              <Text style={styles.actionText}>Focus</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleCompleteMission(m.id)}
              style={styles.actionBtnCrimson}
            >
              <Ionicons name="checkmark-done" size={14} color={THEME.colors.textPrimary} />
              <Text style={styles.actionText}>Complete</Text>
            </Pressable>
          </>
        ) : null}

        <Pressable onPress={() => openEditorForMission(m)} style={styles.actionIconBtn}>
          <Ionicons name="create-outline" size={16} color={THEME.colors.textSecondary} />
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/modules/sharingan-ai',
              params: { prompt: `Help me complete my study mission: ${m.title} (${m.subject} - ${m.chapter})` },
            })
          }
          style={styles.actionIconBtn}
        >
          <Ionicons name="sparkles-outline" size={16} color={THEME.colors.crimsonGlow} />
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/modules/obito-socrates',
              params: { topic: `${m.subject}: ${m.chapter || m.title}` },
            })
          }
          style={styles.actionIconBtn}
        >
          <Ionicons name="help-circle-outline" size={16} color={THEME.colors.purpleGlow} />
        </Pressable>
        <Pressable onPress={() => void handleDeleteMission(m.id)} style={styles.actionIconBtn}>
          <Ionicons name="trash-outline" size={16} color={THEME.colors.error} />
        </Pressable>
      </View>
    </GlassCard>
  );

  const overview = workspace?.progressOverview;
  const adaptive = workspace?.adaptiveInsights;
  const todayMissions = workspace?.todayMissions ?? [];
  const upcomingMissions = workspace?.upcomingMissions ?? [];
  const missedMissions = workspace?.missedMissions ?? [];
  const completedMissions = workspace?.completedMissions ?? [];

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="missions" />
      <CustomHeader
        title="SHINOBI MISSIONS"
        subtitle="AI Study Planner, Smart Scheduler & Focus Mode"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Progress Overview Hero */}
        <GlowingCard style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroRank}>
                {overview?.shinobiRank || 'Academy Student'} • LV.{overview?.level || 1}
              </Text>
              <Text style={styles.heroXp}>{overview?.totalXp ?? 0} XP Earned</Text>
              <Text style={styles.heroMeta}>
                {overview?.missionsCompleted ?? 0}/{overview?.totalMissions ?? 0} Missions •{' '}
                {overview?.focusSessionsCompleted ?? 0} Focus Sessions ({overview?.totalFocusMinutes ?? 0}m)
              </Text>
            </View>
            <Pressable onPress={() => openEditorForMission(null)} style={styles.newMissionBtn}>
              <Ionicons name="add" size={18} color={THEME.colors.textPrimary} />
              <Text style={styles.newMissionText}>Mission</Text>
            </Pressable>
          </View>

          {overview && overview.subjectProgress.length > 0 ? (
            <View style={styles.subjectProgressWrap}>
              {overview.subjectProgress.slice(0, 3).map((sp) => (
                <ProgressBar
                  key={sp.subject}
                  progress={sp.percent / 100}
                  label={`${sp.subject} (${sp.completed}/${sp.total})`}
                />
              ))}
            </View>
          ) : null}
        </GlowingCard>

        {/* Workspace Navigation Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
          {(
            [
              { id: 'command', label: 'Command', icon: 'planet-outline' },
              { id: 'ai_plan', label: 'AI Planner', icon: 'sparkles-outline' },
              { id: 'scheduler', label: 'Scheduler', icon: 'calendar-outline' },
              { id: 'focus', label: 'Focus Mode', icon: 'timer-outline' },
              { id: 'create', label: editingMissionId ? 'Edit Mission' : 'Create Mission', icon: 'add-circle-outline' },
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

        {bannerText ? (
          <GlassCard style={styles.bannerCard}>
            <Text style={styles.bannerText}>{bannerText}</Text>
            <Pressable onPress={() => setBannerText(null)}>
              <Ionicons name="close" size={16} color={THEME.colors.textMuted} />
            </Pressable>
          </GlassCard>
        ) : null}

        {errorText ? <ErrorMessage message={errorText} onRetry={() => void refreshWorkspace()} /> : null}

        {loading && !workspace ? <LoadingAnimation label="Loading Mission Command Centre..." /> : null}

        {/* COMMAND CENTRE TAB */}
        {tab === 'command' && workspace ? (
          <View style={{ gap: 14 }}>
            {/* Adaptive AI Planner Insight */}
            {adaptive ? (
              <GlassCard style={styles.adaptiveCard}>
                <View style={styles.adaptiveHeader}>
                  <Ionicons name="bulb-outline" size={18} color={THEME.colors.purpleGlow} />
                  <Text style={styles.adaptiveTitle}>ADAPTIVE AI PLANNER</Text>
                </View>
                <Text style={styles.adaptiveText}>{adaptive.recommendation}</Text>
                {adaptive.difficultTopics.length > 0 ? (
                  <Text style={styles.adaptiveTopics}>
                    Focus Areas: {adaptive.difficultTopics.join(' • ')}
                  </Text>
                ) : null}
                <SecondaryButton title="Run Adaptive Replan" onPress={() => void handleAdaptiveReplan()} />
              </GlassCard>
            ) : null}

            <SectionTitle title={`Today's Missions (${todayMissions.length})`} />
            {todayMissions.length === 0 ? (
              <EmptyState
                title="No Missions Scheduled Today"
                description="Generate an AI Study Plan or tap + Mission to schedule today's training."
              />
            ) : (
              todayMissions.map((m) => renderMissionCard(m))
            )}

            {missedMissions.length > 0 ? (
              <>
                <SectionTitle
                  title={`Unfinished Missions (${missedMissions.length})`}
                  subtitle="No penalties — reschedule anytime into open slots"
                />
                {missedMissions.map((m) => renderMissionCard(m, true))}
              </>
            ) : null}

            <SectionTitle title={`Upcoming Missions (${upcomingMissions.length})`} />
            {upcomingMissions.length === 0 ? (
              <EmptyState
                title="No Upcoming Missions"
                description="Use the AI Planner or Scheduler to map out your upcoming week."
              />
            ) : (
              upcomingMissions.map((m) => renderMissionCard(m))
            )}

            <SectionTitle title={`Completed Missions (${completedMissions.length})`} />
            {completedMissions.length === 0 ? (
              <EmptyState
                title="No Completed Missions Yet"
                description="Complete any mission to earn XP and build your Shinobi consistency."
              />
            ) : (
              completedMissions.map((m) => renderMissionCard(m))
            )}
          </View>
        ) : null}

        {/* AI STUDY PLAN GENERATOR TAB */}
        {tab === 'ai_plan' && workspace ? (
          <AiStudyPlanView
            defaultGrade={defaultGrade}
            defaultBoard={defaultBoard}
            defaultSubjects={defaultSubjects}
            studyPlans={workspace.studyPlans}
            missions={workspace.missions}
            onPlanGenerated={handlePlanGenerated}
            onEditMission={openEditorForMission}
          />
        ) : null}

        {/* SMART SCHEDULER TAB */}
        {tab === 'scheduler' && workspace ? (
          <SmartSchedulerView
            missions={workspace.missions}
            preferences={workspace.preferences}
            onMissionUpdated={() => void refreshWorkspace()}
            onPreferencesUpdated={(prefs: MissionPreferences) =>
              setWorkspace((prev) => (prev ? { ...prev, preferences: prefs } : prev))
            }
            onStartFocus={(m) => {
              setFocusMission(m);
              setTab('focus');
            }}
          />
        ) : null}

        {/* FOCUS MODE TAB */}
        {tab === 'focus' && workspace ? (
          <FocusModeView
            missions={workspace.missions}
            activeMission={focusMission}
            focusSessions={workspace.focusSessions}
            preferences={workspace.preferences}
            onSelectMission={setFocusMission}
            onSessionRecorded={(session: FocusSessionRecord) =>
              setWorkspace((prev) =>
                prev ? { ...prev, focusSessions: [session, ...prev.focusSessions] } : prev
              )
            }
            onCompleteMission={(id) => void handleCompleteMission(id)}
          />
        ) : null}

        {/* CREATE / EDIT CUSTOM MISSION TAB */}
        {tab === 'create' ? (
          <GlassCard style={styles.formCard}>
            <Text style={styles.adaptiveTitle}>
              {editingMissionId ? 'EDIT MISSION' : 'CREATE CUSTOM MISSION'}
            </Text>

            <TextInput
              value={mTitle}
              onChangeText={setMTitle}
              placeholder="Mission Title (e.g., Master Quadratic Equations)"
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />

            <View style={styles.formRow}>
              <TextInput
                value={mSubject}
                onChangeText={setMSubject}
                placeholder="Subject"
                placeholderTextColor={THEME.colors.textMuted}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={mChapter}
                onChangeText={setMChapter}
                placeholder="Chapter"
                placeholderTextColor={THEME.colors.textMuted}
                style={[styles.input, { flex: 1 }]}
              />
            </View>

            <TextInput
              value={mTopic}
              onChangeText={setMTopic}
              placeholder="Topic (optional)"
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />

            <TextInput
              value={mDesc}
              onChangeText={setMDesc}
              placeholder="Mission description or checklist goal..."
              placeholderTextColor={THEME.colors.textMuted}
              multiline
              style={[styles.input, { minHeight: 72 }]}
            />

            <View style={styles.formRow}>
              <TextInput
                value={mDueDate}
                onChangeText={setMDueDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={THEME.colors.textMuted}
                style={[styles.input, { flex: 1.2 }]}
              />
              <TextInput
                value={mStartTime}
                onChangeText={setMStartTime}
                placeholder="HH:MM (16:00)"
                placeholderTextColor={THEME.colors.textMuted}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={mDuration}
                onChangeText={setMDuration}
                keyboardType="numeric"
                placeholder="Min"
                placeholderTextColor={THEME.colors.textMuted}
                style={[styles.input, { flex: 0.7 }]}
              />
            </View>

            <Text style={styles.formLabel}>Difficulty & Priority</Text>
            <View style={styles.formRow}>
              {(['easy', 'medium', 'hard'] as const).map((d) => (
                <Pressable
                  key={d}
                  onPress={() => setMDifficulty(d)}
                  style={[styles.optionChip, mDifficulty === d && styles.optionChipActive]}
                >
                  <Text style={styles.optionText}>{d.toUpperCase()}</Text>
                </Pressable>
              ))}
              {(['low', 'medium', 'high'] as const).map((p) => (
                <Pressable
                  key={`p-${p}`}
                  onPress={() => setMPriority(p)}
                  style={[styles.optionChip, mPriority === p && styles.optionChipCrimson]}
                >
                  <Text style={styles.optionText}>P:{p.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.formRow}>
              <PrimaryButton
                title={editingMissionId ? 'Update Mission' : 'Schedule Mission'}
                onPress={() => void handleSaveMission()}
                style={{ flex: 1 }}
              />
              <SecondaryButton title="Cancel" onPress={() => setTab('command')} />
            </View>
          </GlassCard>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  heroCard: { padding: 16, gap: 12 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroRank: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  heroXp: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.xl,
    marginTop: 2,
  },
  heroMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, marginTop: 4 },
  newMissionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.colors.crimson,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  newMissionText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  subjectProgressWrap: { gap: 8 },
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
  tabChipActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  tabChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  bannerCard: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderColor: THEME.colors.success,
  },
  bannerText: { flex: 1, color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  adaptiveCard: { padding: 14, gap: 8, borderColor: THEME.colors.purpleBorder },
  adaptiveHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  adaptiveTitle: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  adaptiveText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  adaptiveTopics: { color: THEME.colors.gold, fontFamily: THEME.fonts.bodyMedium, fontSize: THEME.fontSizes.xs },
  missionCard: { padding: 14, gap: 8 },
  mTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mBadges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeSub: { backgroundColor: THEME.colors.purpleMuted },
  badgeHigh: { backgroundColor: THEME.colors.crimsonMuted },
  badgeNormal: { backgroundColor: THEME.colors.surfaceElevated },
  badgeXp: { backgroundColor: THEME.colors.warningMuted },
  badgeText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  mDuration: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  mTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  mChapter: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.bodyMedium, fontSize: THEME.fontSizes.xs },
  mDesc: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  mSchedule: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
  mActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  actionBtnPurple: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.purple,
  },
  actionBtnCrimson: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.crimson,
  },
  actionText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  actionIconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
  },
  formCard: { padding: 14, gap: 10 },
  formRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  formLabel: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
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
  optionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  optionChipActive: {
    backgroundColor: THEME.colors.purpleMuted,
    borderColor: THEME.colors.purpleGlow,
  },
  optionChipCrimson: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  optionText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
});
