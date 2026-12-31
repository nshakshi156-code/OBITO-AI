import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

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
import { THEME } from '@/constants/theme';
import {
  LeaderboardCategory,
  leaderboardService,
  LeaderboardWorkspace,
} from '@/services/api/leaderboardService';

const SHINOBI_AVATAR = require('@/assets/images/shinobi-avatar.jpg');

type MainTab = 'leaderboards' | 'challenges' | 'personal' | 'teams' | 'seasons' | 'privacy';

const LB_CATEGORIES: { id: LeaderboardCategory; label: string }[] = [
  { id: 'weekly_learning', label: 'Weekly Learning' },
  { id: 'monthly_achievement', label: 'Monthly Achievements' },
  { id: 'subject_mastery', label: 'Subject Mastery' },
  { id: 'quiz_performance', label: 'Quiz Performance' },
  { id: 'coding_challenge', label: 'Coding' },
  { id: 'robotics_challenge', label: 'Robotics' },
  { id: 'personal_improvement', label: 'Improvement' },
  { id: 'personal_best', label: 'Personal Best' },
];

export default function LeaderboardsScreen() {
  const eventCounterRef = useRef(1);
  const [tab, setTab] = useState<MainTab>('leaderboards');
  const [category, setCategory] = useState<LeaderboardCategory>('weekly_learning');
  const [page, setPage] = useState(1);
  const [workspace, setWorkspace] = useState<LeaderboardWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Team & Moderation inputs
  const [teamName, setTeamName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [reportAliasInput, setReportAliasInput] = useState('');
  const [reportReasonInput, setReportReasonInput] = useState('');

  const loadWorkspace = useCallback((cat = category, p = page) => {
    setErrorText(null);
    return leaderboardService
      .getWorkspace(cat, p, 10)
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Leaderboards.');
        setLoading(false);
      });
  }, [category, page]);

  useEffect(() => {
    let active = true;
    leaderboardService
      .getWorkspace(category, page, 10)
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Leaderboards.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, page]);

  const handleToggleOptIn = async (next: boolean) => {
    setErrorText(null);
    try {
      await leaderboardService.updatePrivacy({ optedIn: next });
      setBanner(next ? 'Opted into pseudonymous leaderboards.' : 'Your scores are now hidden.');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to update privacy.');
    }
  };

  const handleToggleEnabled = async (next: boolean) => {
    setErrorText(null);
    try {
      await leaderboardService.updatePrivacy({ leaderboardEnabled: next });
      setBanner(next ? 'Leaderboards enabled.' : 'Leaderboards disabled for your account.');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to update setting.');
    }
  };

  const handleCompleteChallengeStep = async (challengeId: string) => {
    setErrorText(null);
    const eventId = `ui-ch-${challengeId}-${eventCounterRef.current++}`;
    try {
      await leaderboardService.submitChallengeProgress(challengeId, eventId, 1);
      setBanner('Challenge progress verified! Rewards synced with Shinobi Rank System.');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to submit challenge step.');
    }
  };

  const handleCreateTeam = async () => {
    if (!teamName.trim()) {
      setErrorText('Enter a team name.');
      return;
    }
    setErrorText(null);
    try {
      await leaderboardService.createTeam(teamName.trim());
      setTeamName('');
      setBanner('Created classroom/study team! Share your invite code safely.');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to create team.');
    }
  };

  const handleJoinTeam = async () => {
    if (!joinCode.trim()) {
      setErrorText('Enter an invite code.');
      return;
    }
    setErrorText(null);
    try {
      await leaderboardService.joinTeam(joinCode.trim());
      setJoinCode('');
      setBanner('Joined team!');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Invalid invite code.');
    }
  };

  const handleReport = async () => {
    if (!reportAliasInput.trim() || !reportReasonInput.trim()) {
      setErrorText('Enter alias and reason to submit a moderation report.');
      return;
    }
    setErrorText(null);
    try {
      await leaderboardService.reportAlias(reportAliasInput.trim(), reportReasonInput.trim());
      setReportAliasInput('');
      setReportReasonInput('');
      setBanner('Moderation report submitted.');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="analytics" />
      <CustomHeader
        title="SHINOBI LEADERBOARDS"
        subtitle="Fair Challenges, Seasons & Privacy-First Arena"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
          {(
            [
              { id: 'leaderboards', label: 'Leaderboards', icon: 'podium-outline' },
              { id: 'challenges', label: 'Challenges', icon: 'flag-outline' },
              { id: 'personal', label: 'Personal', icon: 'person-outline' },
              { id: 'teams', label: 'Teams', icon: 'people-outline' },
              { id: 'seasons', label: 'Seasons', icon: 'sparkles-outline' },
              { id: 'privacy', label: 'Privacy & Safety', icon: 'shield-checkmark-outline' },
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

        {banner ? (
          <GlassCard style={styles.bannerCard}>
            <Text style={styles.bannerText}>{banner}</Text>
            <Pressable onPress={() => setBanner(null)}>
              <Ionicons name="close" size={16} color={THEME.colors.textMuted} />
            </Pressable>
          </GlassCard>
        ) : null}

        {errorText ? <ErrorMessage message={errorText} onRetry={() => void loadWorkspace()} /> : null}
        {loading && !workspace ? <LoadingAnimation label="Loading Shinobi Arena..." /> : null}

        {/* LEADERBOARDS TAB */}
        {tab === 'leaderboards' && workspace ? (
          <View style={{ gap: 12 }}>
            <GlowingCard style={styles.heroCard}>
              <Text style={styles.eyebrow}>
                PSEUDONYM: {workspace.privacy.pseudonymousAlias} •{' '}
                {workspace.privacy.optedIn ? 'OPTED IN' : 'HIDDEN (OPT-IN)'}
              </Text>
              <Text style={styles.heroTitle}>
                Your Validated Score: {workspace.currentUserScore}{' '}
                {workspace.currentUserPosition ? `(Rank #${workspace.currentUserPosition})` : ''}
              </Text>
              {!workspace.privacy.optedIn && workspace.privacy.leaderboardEnabled ? (
                <PrimaryButton
                  title="Opt In to Pseudonymous Leaderboard"
                  onPress={() => void handleToggleOptIn(true)}
                />
              ) : null}
            </GlowingCard>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
              {LB_CATEGORIES.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    setCategory(c.id);
                    setPage(1);
                  }}
                  style={[styles.catChip, category === c.id && styles.catChipActive]}
                >
                  <Text style={styles.catText}>{c.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {!workspace.privacy.leaderboardEnabled ? (
              <EmptyState
                title="Leaderboards Disabled"
                description="You have disabled leaderboard features. Re-enable anytime in Privacy & Safety."
              />
            ) : workspace.entries.length === 0 ? (
              <EmptyState
                title="No Opted-In Entries Yet"
                description="Participation is opt-in only. Opt in above to appear under your pseudonymous Shinobi alias."
              />
            ) : (
              <>
                {workspace.entries.map((e) => (
                  <GlassCard key={`${e.position}-${e.alias}`} style={[styles.entryRow, e.isCurrentUser && styles.myRow]}>
                    <Text style={styles.posNum}>#{e.position}</Text>
                    <Image source={SHINOBI_AVATAR} style={styles.miniAvatar} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.entryAlias}>
                        {e.alias} {e.isCurrentUser ? '(You)' : ''}
                      </Text>
                      <Text style={styles.entryRank}>
                        {e.rankBadge} • {e.achievementsUnlocked ?? 0} Achievements
                      </Text>
                    </View>
                    <Text style={styles.entryScore}>{e.score}</Text>
                  </GlassCard>
                ))}
                {workspace.pagination && workspace.pagination.totalPages > 1 ? (
                  <View style={styles.paginationRow}>
                    <SecondaryButton
                      title="Previous"
                      disabled={page <= 1}
                      onPress={() => setPage((p) => Math.max(1, p - 1))}
                    />
                    <Text style={styles.metaText}>
                      Page {workspace.pagination.page} of {workspace.pagination.totalPages}
                    </Text>
                    <SecondaryButton
                      title="Next"
                      disabled={!workspace.pagination.hasMore}
                      onPress={() => setPage((p) => p + 1)}
                    />
                  </View>
                ) : null}
              </>
            )}
          </View>
        ) : null}

        {/* CHALLENGES TAB */}
        {tab === 'challenges' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle
              title="Shinobi Challenge Centre"
              subtitle="9 validated categories synced with Phase 17 XP & Coins"
            />
            {workspace.challenges.map((ch) => (
              <GlassCard key={ch.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.catBadge}>{ch.category.toUpperCase()}</Text>
                  <Text style={styles.rewardBadge}>
                    +{ch.xpReward} XP • +{ch.coinsReward} Coins
                  </Text>
                </View>
                <Text style={styles.cardTitle}>{ch.title}</Text>
                <Text style={styles.descText}>{ch.description}</Text>
                <Text style={styles.metaText}>
                  {ch.difficulty.toUpperCase()} • {ch.instructions}
                </Text>
                <ProgressBar
                  progress={ch.progress / Math.max(1, ch.targetCount)}
                  label={`${ch.progress}/${ch.targetCount} (${ch.startDate} to ${ch.endDate})`}
                />
                {!ch.completed ? (
                  <PrimaryButton
                    title="Log Verified Challenge Step"
                    onPress={() => void handleCompleteChallengeStep(ch.id)}
                  />
                ) : (
                  <Text style={styles.doneText}>✓ Challenge Completed</Text>
                )}
              </GlassCard>
            ))}
          </View>
        ) : null}

        {/* PERSONAL CHALLENGE MODE */}
        {tab === 'personal' && workspace ? (
          <View style={{ gap: 12 }}>
            <GlowingCard style={styles.heroCard}>
              <Text style={styles.eyebrow}>PERSONAL CHALLENGE MODE</Text>
              <Text style={styles.heroTitle}>{workspace.personalGoals.encouragement}</Text>
            </GlowingCard>

            <GlassCard style={styles.card}>
              <Text style={styles.cardTitle}>Daily & Weekly Mastery Targets</Text>
              <ProgressBar
                progress={
                  workspace.personalGoals.dailyCompleted /
                  Math.max(1, workspace.personalGoals.dailyTarget)
                }
                label={`Daily Goal: ${workspace.personalGoals.dailyCompleted}/${workspace.personalGoals.dailyTarget}`}
              />
              <ProgressBar
                progress={
                  workspace.personalGoals.weeklyCompleted /
                  Math.max(1, workspace.personalGoals.weeklyTarget)
                }
                label={`Weekly Mastery: ${workspace.personalGoals.weeklyCompleted}/${workspace.personalGoals.weeklyTarget}`}
              />
              <Text style={styles.metaText}>
                Focus Subject Goal: {workspace.personalGoals.subjectGoal}
              </Text>
            </GlassCard>
          </View>
        ) : null}

        {/* TEAM CHALLENGES */}
        {tab === 'teams' && workspace ? (
          <View style={{ gap: 12 }}>
            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>CREATE STUDY TEAM (INVITE-CODE ONLY)</Text>
              <TextInput
                value={teamName}
                onChangeText={setTeamName}
                placeholder="Team Name (e.g., Grade 10 Physics Squad)"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              <PrimaryButton title="Create Safe Team" onPress={() => void handleCreateTeam()} />

              <Text style={[styles.eyebrow, { marginTop: 6 }]}>JOIN BY INVITE CODE</Text>
              <View style={styles.row}>
                <TextInput
                  value={joinCode}
                  onChangeText={setJoinCode}
                  placeholder="Invite Code"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={[styles.input, { flex: 1 }]}
                />
                <SecondaryButton title="Join" onPress={() => void handleJoinTeam()} />
              </View>
            </GlassCard>

            {workspace.teams.length === 0 ? (
              <EmptyState
                title="No Teams Created Yet"
                description="Create a classroom or study team above and share its invite code privately."
              />
            ) : (
              workspace.teams.map((tm) => (
                <GlassCard key={tm.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{tm.name}</Text>
                    <Text style={styles.rewardBadge}>{tm.memberCount} member(s)</Text>
                  </View>
                  {tm.inviteCode ? (
                    <Text style={styles.metaText}>Invite Code: {tm.inviteCode}</Text>
                  ) : null}
                  <Text style={styles.descText}>{tm.groupMissionTitle}</Text>
                  <ProgressBar
                    progress={tm.groupProgress / Math.max(1, tm.groupTarget)}
                    label={`${tm.groupProgress}/${tm.groupTarget}`}
                  />
                  {tm.isMember ? (
                    <SecondaryButton
                      title="Contribute +1 Team Step"
                      onPress={() =>
                        void leaderboardService.contributeTeam(tm.id).then(() => loadWorkspace())
                      }
                    />
                  ) : null}
                </GlassCard>
              ))
            )}
          </View>
        ) : null}

        {/* SEASONS */}
        {tab === 'seasons' && workspace ? (
          <View style={{ gap: 10 }}>
            {workspace.seasons.map((s) => (
              <GlassCard key={s.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.catBadge}>{s.isActive ? 'ACTIVE SEASON' : 'PAST SEASON'}</Text>
                  <Text style={styles.metaText}>
                    {s.startDate} → {s.endDate}
                  </Text>
                </View>
                <Text style={styles.cardTitle}>{s.name}</Text>
                <Text style={styles.descText}>
                  Theme: {s.theme} • Badge: {s.badgeReward}
                </Text>
                {s.personalProgress ? (
                  <Text style={styles.rewardBadge}>
                    Your Progress: {s.personalProgress.challengesCompleted} Challenges •{' '}
                    {s.personalProgress.seasonalXp} Seasonal XP
                  </Text>
                ) : null}
              </GlassCard>
            ))}
          </View>
        ) : null}

        {/* PRIVACY & SAFETY */}
        {tab === 'privacy' && workspace ? (
          <View style={{ gap: 12 }}>
            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>STUDENT PRIVACY & SAFETY CONTROLS</Text>
              <Text style={styles.descText}>
                Your real name, email, and location are never shown. Only your pseudonymous alias (
                {workspace.privacy.pseudonymousAlias}) is used when you opt in.
              </Text>
              <PrimaryButton
                title={workspace.privacy.optedIn ? 'Hide My Score (Opt Out)' : 'Opt In to Leaderboards'}
                onPress={() => void handleToggleOptIn(!workspace.privacy.optedIn)}
              />
              <SecondaryButton
                title={
                  workspace.privacy.leaderboardEnabled
                    ? 'Disable Leaderboard Features Entirely'
                    : 'Re-Enable Leaderboard Features'
                }
                onPress={() => void handleToggleEnabled(!workspace.privacy.leaderboardEnabled)}
              />
              <SecondaryButton
                title="Leave Competitions"
                onPress={() =>
                  void leaderboardService.leaveCompetition().then(() => loadWorkspace())
                }
              />
            </GlassCard>

            <GlassCard style={styles.card}>
              <Text style={styles.eyebrow}>MODERATION: REPORT OR BLOCK ALIAS</Text>
              <TextInput
                value={reportAliasInput}
                onChangeText={setReportAliasInput}
                placeholder="Pseudonymous Alias (e.g., ShadowOwl-7F2A)"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              <TextInput
                value={reportReasonInput}
                onChangeText={setReportReasonInput}
                placeholder="Reason for report..."
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              <View style={styles.row}>
                <PrimaryButton
                  title="Submit Report"
                  onPress={() => void handleReport()}
                  style={{ flex: 1 }}
                />
                <SecondaryButton
                  title="Block Alias"
                  onPress={() => {
                    if (reportAliasInput.trim()) {
                      void leaderboardService
                        .blockAlias(reportAliasInput.trim())
                        .then(() => loadWorkspace());
                    }
                  }}
                />
              </View>
            </GlassCard>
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
  bannerCard: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderColor: THEME.colors.success,
  },
  bannerText: { flex: 1, color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  heroCard: { padding: 16, gap: 8 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  heroTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  catChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  catText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  entryRow: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  myRow: { borderColor: THEME.colors.crimsonGlow },
  posNum: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md, width: 32 },
  miniAvatar: { width: 34, height: 34, borderRadius: 17 },
  entryAlias: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.sm },
  entryRank: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  entryScore: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  card: { padding: 14, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  catBadge: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.8 },
  rewardBadge: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 11 },
  cardTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  descText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  metaText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
  doneText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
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
  row: { flexDirection: 'row', gap: 8 },
  paginationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
});
