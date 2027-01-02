import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';

import { ObitoAnimatedLogo, SkeletonCard } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  ErrorMessage,
  OfflineStatusBanner,
  ProgressBar,
  ScreenContainer,
} from '@/components/common';
import { AdaptiveLearningCard } from '@/components/dashboard/AdaptiveLearningCard';
import {
  AcademyLobbyEnvironment,
  AiSenseiCard,
  DashboardCustomizerBar,
  DashboardTopBar,
  HeroBannerCard,
  LearningOverviewCard,
  NextRankCard,
  QuickAccessGrid,
  ShinobiStatusPanel,
  StudyStreakStrip,
} from '@/components/dashboard';
import { BottomNavigation, type TabBarItem } from '@/components/navigation';
import { KAMUI_NIGHTFALL, THEME } from '@/constants/theme';
import { useVisualPreferencesStore } from '@/stores/useVisualPreferencesStore';
import { notificationApiService } from '@/services/api/notificationService';
import { rankEngineService } from '@/services/api/rankEngineService';
import { rinneganService } from '@/services/api/rinneganService';
import { offlineCacheService } from '@/services/offline';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { fetchStudentProfile, resolveAuthenticatedHomeRoute } from '@/services/firebase/studentProfileService';
import { useAppStore } from '@/stores/useAppStore';

const NAV_TABS: TabBarItem[] = [
  { key: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'learn', label: 'Learn', icon: 'book-outline', activeIcon: 'book' },
  { key: 'ai', label: 'AI Sensei', icon: 'eye-outline', activeIcon: 'eye' },
  { key: 'tools', label: 'Tools', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

const FEATURED_MODULES = [
  {
    title: 'Infinite Tsukuyomi',
    subtitle: 'Quiz Arena',
    route: '/modules/tsukuyomi',
    image: require('@/assets/images/welcome-hero.jpg'),
    accent: THEME.colors.crimsonGlow,
  },
  {
    title: 'Hokage Exam Hall',
    subtitle: 'Prepare & Conquer',
    route: '/modules/hokage-exam',
    image: require('@/assets/images/dashboard-banner.jpg'),
    accent: THEME.colors.orangeGlow,
  },
  {
    title: 'Training Ground',
    subtitle: 'Labs & Projects',
    route: '/modules/training-ground',
    image: require('@/assets/images/kamui-portal.jpg'),
    accent: THEME.colors.cyan,
  },
  {
    title: 'Shinobi Quest',
    subtitle: 'Your Learning Adventure',
    route: '/modules/shinobi-quest',
    image: require('@/assets/images/shinobi-avatar.jpg'),
    accent: THEME.colors.purpleGlow,
  },
];

const ALL_SEARCH_DESTINATIONS = [
  { title: 'OBITO LIVE', tag: 'LIVE AI', route: '/modules/obito-live' },
  { title: 'Sharingan AI', tag: 'AI TUTOR', route: '/modules/sharingan-ai' },
  { title: 'Obito Socrates', tag: 'INQUIRY', route: '/modules/obito-socrates' },
  { title: 'Kamui Library', tag: 'LIBRARY', route: '/modules/kamui-library' },
  { title: 'School Curriculum', tag: 'SYLLABUS', route: '/modules/curriculum' },
  { title: 'Scrolls of Knowledge', tag: 'NOTES', route: '/modules/scrolls' },
  { title: 'Shinobi Missions', tag: 'PLANNER', route: '/modules/shinobi-missions' },
  { title: 'Infinite Tsukuyomi', tag: 'QUIZ ARENA', route: '/modules/tsukuyomi' },
  { title: 'Hokage Exam Hall', tag: 'EXAMS', route: '/modules/hokage-exam' },
  { title: 'Training Ground', tag: 'VIRTUAL LABS', route: '/modules/training-ground' },
  { title: 'Shinobi Quest', tag: 'QUEST', route: '/modules/shinobi-quest' },
  { title: 'Shinobi Arcade', tag: 'GAMES', route: '/modules/shinobi-arcade' },
  { title: 'Power Evolution (Ranks)', tag: 'RANKS', route: '/modules/power-evolution' },
  { title: 'Shinobi Leaderboards', tag: 'COMPETE', route: '/modules/leaderboards' },
  { title: 'Rinnegan Analytics', tag: 'ANALYTICS', route: '/modules/rinnegan' },
  { title: 'Akatsuki Community', tag: 'COMMUNITY', route: '/modules/akatsuki' },
  { title: 'Forge Mode', tag: 'BUILDER', route: '/modules/forge-mode' },
  { title: 'Shinobi Game Forge', tag: 'GAME FORGE', route: '/modules/game-forge' },
  { title: 'Shinobi Focus Guard', tag: 'FOCUS', route: '/modules/focus-guard' },
  { title: 'Shinobi Profile', tag: 'PROFILE', route: '/dashboard/profile' },
];

export default function DashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { status, user } = useFirebaseAuth();
  const onboardingCompleted = useAppStore((s) => s.onboardingCompleted);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/auth');
      return;
    }
    if (status === 'authenticated' && user) {
      void fetchStudentProfile()
        .then((res) => {
          if (res.studentProfile) {
            const sp = res.studentProfile;
            useAppStore.setState((state) => ({
              onboardingCompleted: Boolean(sp.onboardingCompleted),
              student: {
                ...state.student,
                fullName: sp.fullName || state.student.fullName,
                displayName: sp.displayName || sp.fullName || state.student.displayName,
                username: sp.normalizedUsername || sp.username || state.student.username,
                photoURL: sp.photoURL ?? state.student.photoURL,
                classGrade: sp.classGrade || state.student.classGrade,
                preferredLanguage: sp.preferredLanguage || state.student.preferredLanguage,
              },
            }));
          }
        })
        .catch(() => undefined);
      if (!onboardingCompleted) {
        void resolveAuthenticatedHomeRoute(user.uid).then((route) => {
          if (route === '/onboarding') {
            router.replace('/onboarding');
          }
        });
      }
    }
  }, [onboardingCompleted, router, status, user]);
  const [activeTab, setActiveTab] = useState('home');
  const [showAllModules, setShowAllModules] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);

  const lobbyTimeMode = useVisualPreferencesStore((s) => s.lobbyTimeMode);
  const setLobbyTimeMode = useVisualPreferencesStore((s) => s.setLobbyTimeMode);
  const showStreakStrip = useVisualPreferencesStore((s) => s.showStreakStrip);
  const setShowStreakStrip = useVisualPreferencesStore((s) => s.setShowStreakStrip);
  const showFeaturedModules = useVisualPreferencesStore((s) => s.showFeaturedModules);
  const setShowFeaturedModules = useVisualPreferencesStore((s) => s.setShowFeaturedModules);

  const student = useAppStore((s) => s.student);
  const onboarding = useAppStore((s) => s.onboarding);
  const dailyMission = useAppStore((s) => s.dailyMission);
  const notificationsCount = useAppStore((s) => s.notificationsCount);
  const dashboardLoading = useAppStore((s) => s.dashboardLoading);
  const dashboardError = useAppStore((s) => s.dashboardError);
  const fetchDashboard = useAppStore((s) => s.fetchDashboard);

  const [liveMastery, setLiveMastery] = useState(0);
  const [liveSubjects, setLiveSubjects] = useState<{ subject: string; masteryPercent: number }[]>([]);
  const [liveMissionsDone, setLiveMissionsDone] = useState(0);
  const [liveUnreadNotifs, setLiveUnreadNotifs] = useState(0);
  const [liveRank, setLiveRank] = useState<{ current: string; next: string; xp: number; nextLevelXp: number; level: number; streak: number } | null>(null);

  useEffect(() => {
    void fetchDashboard();
    let active = true;
    Promise.allSettled([
      rinneganService.getWorkspace('7d'),
      rankEngineService.getWorkspace(),
      notificationApiService.getAll(),
    ]).then(([rinRes, rankRes, notifRes]) => {
      if (!active) return;
      if (rinRes.status === 'fulfilled') {
        setLiveMastery(rinRes.value.summary.overallProgressPercent);
        setLiveMissionsDone(rinRes.value.summary.missionsCompleted);
        setLiveSubjects(
          rinRes.value.subjectMastery.map((s) => ({
            subject: s.subject,
            masteryPercent: s.masteryPercent,
          }))
        );
        void offlineCacheService.save('dashboard_rinnegan', rinRes.value);
      } else {
        void offlineCacheService.load<{ summary: { overallProgressPercent: number; missionsCompleted: number }; subjectMastery: { subject: string; masteryPercent: number }[] }>('dashboard_rinnegan').then((cached) => {
          if (!active || !cached) return;
          setLiveMastery(cached.data.summary.overallProgressPercent);
          setLiveMissionsDone(cached.data.summary.missionsCompleted);
          setLiveSubjects(cached.data.subjectMastery.map((s) => ({ subject: s.subject, masteryPercent: s.masteryPercent })));
        });
      }
      if (rankRes.status === 'fulfilled') {
        const p = rankRes.value.profile;
        setLiveRank({
          current: p.currentRank.name,
          next: p.nextRank?.name ?? 'Legendary Shinobi',
          xp: p.totalXp,
          nextLevelXp: p.nextLevelXp,
          level: p.level,
          streak: p.currentStreak,
        });
      }
      if (notifRes.status === 'fulfilled') {
        setLiveUnreadNotifs(notifRes.value.unreadCount);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchDashboard]);

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const isDesktop = width >= 1024;
  const isTablet = width >= 720;

  const subjectRows = useMemo(() => {
    if (liveSubjects.length > 0) return liveSubjects;
    if (onboarding?.subjects?.length) {
      return onboarding.subjects.map((sub) => ({ subject: sub, masteryPercent: 0 }));
    }
    return [];
  }, [liveSubjects, onboarding]);

  const handleTabSelect = (key: string) => {
    setActiveTab(key);
    if (key === 'learn') router.push('/modules/kamui-library');
    if (key === 'ai') router.push('/modules/sharingan-ai');
    if (key === 'tools') setShowAllModules((prev) => !prev);
    if (key === 'profile') router.push('/dashboard/profile');
  };

  const displayRank = liveRank?.current ?? student.shinobiRank;
  const displayNextRank = liveRank?.next ?? 'Genin';
  const displayLevel = liveRank?.level ?? student.level;
  const displayXp = liveRank?.xp ?? student.xp;
  const displayNextXp = liveRank?.nextLevelXp ?? student.xpForNextLevel;
  const displayStreak = liveRank?.streak ?? student.learningStreak;
  const displayMastery = liveMastery || student.overallProgress;

  return (
    <ScreenContainer padded={false}>
      <AcademyLobbyEnvironment mode={lobbyTimeMode} paused={!isFocused} />

      <ScreenContainer scrollable padded={false} edges={['left', 'right']} style={styles.transparentBg}>
        <View style={[styles.content, isDesktop && styles.desktopContent]}>
          {/* Mobile Header Emblem */}
          {!isDesktop ? (
            <View style={styles.mobileHeader}>
              <View style={styles.mobileBrand}>
                <ObitoAnimatedLogo size={42} showWordmark={false} paused={!isFocused} />
                <View>
                  <Text style={styles.mobileTitle}>
                    OBITO <Text style={styles.mobileAccent}>AI</Text>
                  </Text>
                  <Text style={styles.mobileSub}>THE SHINOBI ACADEMY</Text>
                </View>
              </View>
              <Pressable
                onPress={() => router.push('/settings' as never)}
                style={styles.profileChip}
                accessibilityLabel="Open Settings"
              >
                <Ionicons name="settings-outline" size={18} color={THEME.colors.textPrimary} />
              </Pressable>
            </View>
          ) : null}

          {/* Top Search & Status Bar */}
          <DashboardTopBar
            notificationsCount={liveUnreadNotifs || notificationsCount}
            destinations={ALL_SEARCH_DESTINATIONS}
            onNavigate={(route) => router.push(route as never)}
            onOpenNotifications={() => router.push('/notifications' as never)}
            username={student.username}
            photoURL={student.photoURL}
            onOpenProfile={() => router.push('/dashboard/profile')}
            compact={!isTablet}
          />

          {/* Quick Actions & Academy Overview Bar */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[
              { label: 'OBITO LIVE', icon: 'radio-outline' as const, route: '/modules/obito-live' },
              { label: 'Continue Learning', icon: 'book-outline' as const, route: '/modules/curriculum' },
              { label: 'Start a Mission', icon: 'flame-outline' as const, route: '/modules/shinobi-missions' },
              { label: 'Open AI Tutor', icon: 'eye-outline' as const, route: '/modules/sharingan-ai' },
              { label: 'Enter Focus Mode', icon: 'shield-checkmark-outline' as const, route: '/modules/focus-guard' },
              { label: 'Game Forge', icon: 'game-controller-outline' as const, route: '/modules/game-forge' },
              { label: 'Forge Mode', icon: 'flash-outline' as const, route: '/modules/forge-mode' },
            ].map((qa) => (
              <Pressable
                key={qa.route}
                onPress={() => router.push(qa.route as never)}
                accessibilityRole="button"
                accessibilityLabel={qa.label}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  minHeight: 44,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: KAMUI_NIGHTFALL.colors.glassFill,
                  borderWidth: 1,
                  borderColor: KAMUI_NIGHTFALL.colors.violetBorder,
                }}
              >
                <Ionicons name={qa.icon} size={15} color={THEME.colors.crimsonGlow} />
                <Text style={{ color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: 12 }}>
                  {qa.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <OfflineStatusBanner />

          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Pressable
              onPress={() => setShowCustomizer((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Edit dashboard layout and atmosphere"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                minHeight: 38,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: KAMUI_NIGHTFALL.colors.glassFill,
                borderWidth: 1,
                borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
              }}
            >
              <Ionicons name="options-outline" size={14} color={KAMUI_NIGHTFALL.colors.lavender} />
              <Text style={{ color: KAMUI_NIGHTFALL.colors.textSecondary, fontFamily: THEME.fonts.nav, fontSize: 11.5, letterSpacing: 0.6 }}>
                {showCustomizer ? 'Hide Customiser' : 'Edit Dashboard'}
              </Text>
            </Pressable>
          </View>

          {showCustomizer ? (
            <DashboardCustomizerBar
              lobbyTimeMode={lobbyTimeMode}
              onChangeTimeMode={setLobbyTimeMode}
              showStreak={showStreakStrip}
              onToggleStreak={() => setShowStreakStrip(!showStreakStrip)}
              showFeatured={showFeaturedModules}
              onToggleFeatured={() => setShowFeaturedModules(!showFeaturedModules)}
              onClose={() => setShowCustomizer(false)}
              onReset={() => {
                setLobbyTimeMode('AUTO');
                setShowStreakStrip(true);
                setShowFeaturedModules(true);
              }}
            />
          ) : null}

          {showStreakStrip ? (
            <StudyStreakStrip
              currentStreak={displayStreak}
              missionsCompletedToday={dailyMission.tasksCompleted}
            />
          ) : null}

          <AdaptiveLearningCard />

          {dashboardLoading ? <SkeletonCard /> : null}

          {dashboardError ? (
            <ErrorMessage
              title="Command Centre Sync Issue"
              message={dashboardError}
              onRetry={() => void fetchDashboard()}
            />
          ) : null}

          {/* ROW 1: Hero Banner (2/3) + Shinobi Status (1/3) */}
          <View style={[styles.bentoRow, isDesktop && styles.bentoRowDesktop]}>
            <View style={isDesktop ? styles.colHero : undefined}>
              <HeroBannerCard
                studentName={student.fullName}
                onContinue={() => router.push('/modules/shinobi-quest')}
                compact={!isTablet}
              />
            </View>
            <View style={isDesktop ? styles.colStatus : undefined}>
              <ShinobiStatusPanel
                rankName={displayRank}
                level={displayLevel}
                xp={displayXp}
                xpForNextLevel={displayNextXp}
                missionsCompleted={liveMissionsDone || dailyMission.tasksCompleted}
                streak={displayStreak}
                masteryPercent={displayMastery}
              />
            </View>
          </View>

          {/* ROW 2: Daily Missions + Quick Access + AI Sensei */}
          <View style={[styles.bentoRow, isDesktop && styles.bentoRowDesktop]}>
            <View style={isDesktop ? styles.colMissions : undefined}>
              <GlassCard style={styles.fullHeight}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardTitleGroup}>
                    <Ionicons name="star" size={14} color={THEME.colors.crimsonGlow} />
                    <Text style={styles.cardTitle}>Daily Missions</Text>
                  </View>
                  <Text style={styles.missionRatio}>
                    {dailyMission.tasksCompleted} / {dailyMission.totalTasks} Complete
                  </Text>
                </View>

                <Pressable
                  onPress={() => router.push('/modules/shinobi-missions')}
                  style={styles.missionItem}
                >
                  <Ionicons
                    name={dailyMission.tasksCompleted > 0 ? 'checkmark-circle' : 'ellipse-outline'}
                    size={18}
                    color={
                      dailyMission.tasksCompleted > 0
                        ? THEME.colors.crimsonGlow
                        : THEME.colors.textMuted
                    }
                  />
                  <Text numberOfLines={2} style={styles.missionItemText}>
                    {dailyMission.title}
                  </Text>
                  <Text style={styles.missionXp}>+{dailyMission.xpReward} XP</Text>
                </Pressable>

                <ProgressBar progress={dailyMission.progressPercent / 100} height={6} />

                <View style={styles.missionFooter}>
                  <Text style={styles.missionSub}>
                    {dailyMission.remainingTasks} task(s) remaining today
                  </Text>
                  <Pressable
                    onPress={() => router.push('/modules/shinobi-missions')}
                    style={styles.openMissionsBtn}
                  >
                    <Text style={styles.openMissionsText}>Open Planner →</Text>
                  </Pressable>
                </View>
              </GlassCard>
            </View>

            <View style={isDesktop ? styles.colQuick : undefined}>
              <QuickAccessGrid
                onNavigate={(route) => router.push(route as never)}
                onExploreAll={() => setShowAllModules((prev) => !prev)}
              />
            </View>

            <View style={isDesktop ? styles.colSensei : undefined}>
              <AiSenseiCard onOpenChat={() => router.push('/modules/sharingan-ai')} />
            </View>
          </View>

          {/* ROW 3: Featured Learning Modules + Learning Overview + Next Rank */}
          {showFeaturedModules ? (
          <View style={[styles.bentoRow, isDesktop && styles.bentoRowDesktop]}>
            <View style={isDesktop ? styles.colFeatured : undefined}>
              <GlassCard style={styles.fullHeight}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardTitleGroup}>
                    <Ionicons name="aperture" size={15} color={THEME.colors.crimsonGlow} />
                    <Text style={styles.cardTitle}>Featured Learning Modules</Text>
                  </View>
                  <Pressable onPress={() => setShowAllModules((prev) => !prev)}>
                    <Text style={styles.viewAllText}>
                      {showAllModules ? 'Show Featured' : 'View All →'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.featuredGrid}>
                  {FEATURED_MODULES.map((mod) => (
                    <Pressable
                      key={mod.route}
                      onPress={() => router.push(mod.route as never)}
                      style={({ pressed }) => [
                        styles.featuredCard,
                        !isTablet && styles.featuredCardMobile,
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Image source={mod.image} style={styles.featuredBg} resizeMode="cover" />
                      <LinearGradient
                        colors={['rgba(10, 8, 18, 0.25)', 'rgba(10, 8, 18, 0.94)']}
                        style={StyleSheet.absoluteFill}
                      />
                      <View style={styles.featuredContent}>
                        <Text numberOfLines={1} style={styles.featuredTitle}>
                          {mod.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.featuredSub}>
                          {mod.subtitle}
                        </Text>
                        <View style={[styles.startPill, { borderColor: mod.accent }]}>
                          <Text style={styles.startPillText}>Start Now →</Text>
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </GlassCard>
            </View>

            <View style={isDesktop ? styles.colOverview : undefined}>
              <LearningOverviewCard
                overallPercent={displayMastery}
                subjects={subjectRows}
              />
            </View>

            <View style={isDesktop ? styles.colNextRank : undefined}>
              <NextRankCard
                currentRank={displayRank}
                nextRank={displayNextRank}
                xp={displayXp}
                xpForNextLevel={displayNextXp}
                onViewRanks={() => router.push('/modules/power-evolution')}
              />
            </View>
          </View>
          ) : null}

          {/* Expandable Full 18+ Module Directory */}
          {showAllModules ? (
            <GlassCard>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>All Shinobi Academy Modules</Text>
                <Pressable onPress={() => setShowAllModules(false)}>
                  <Text style={styles.viewAllText}>Close</Text>
                </Pressable>
              </View>
              <View style={styles.allModulesGrid}>
                {ALL_SEARCH_DESTINATIONS.map((dest) => (
                  <Pressable
                    key={dest.route}
                    onPress={() => router.push(dest.route as never)}
                    style={styles.directoryPill}
                  >
                    <Text style={styles.directoryTitle}>{dest.title}</Text>
                    <Text style={styles.directoryTag}>{dest.tag}</Text>
                  </Pressable>
                ))}
              </View>
            </GlassCard>
          ) : null}

          {/* Footer Tagline */}
          <View style={styles.footerBar}>
            <Text style={styles.footerText}>Learn  •  Train  •  Evolve</Text>
          </View>
        </View>
      </ScreenContainer>

      {/* Mobile / Tablet Persistent Bottom Dock */}
      {!isDesktop ? (
        <View style={styles.navDock}>
          <View style={styles.navDockInner}>
            <BottomNavigation
              items={NAV_TABS}
              activeKey={activeTab}
              onSelect={handleTabSelect}
            />
          </View>
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  transparentBg: {
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 118,
    gap: 14,
    width: '100%',
    maxWidth: 1320,
    alignSelf: 'center',
  },
  desktopContent: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 30,
  },
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mobileBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mobileTitle: {
    fontFamily: THEME.typography.display.fontFamily,
    fontSize: 18,
    color: THEME.colors.textPrimary,
    letterSpacing: 1.8,
  },
  mobileAccent: {
    color: THEME.colors.crimsonGlow,
  },
  mobileSub: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 10,
    color: THEME.colors.purpleGlow,
    letterSpacing: 1.8,
  },
  profileChip: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoRow: {
    gap: 14,
  },
  bentoRowDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  colHero: {
    flex: 2,
  },
  colStatus: {
    flex: 1,
  },
  colMissions: {
    flex: 1,
  },
  colQuick: {
    flex: 1.2,
  },
  colSensei: {
    flex: 0.9,
  },
  colFeatured: {
    flex: 1.45,
  },
  colOverview: {
    flex: 0.95,
  },
  colNextRank: {
    flex: 0.8,
  },
  fullHeight: {
    flex: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  missionRatio: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 13,
    color: THEME.colors.textSecondary,
  },
  missionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 10, 24, 0.85)',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: 12,
  },
  missionItemText: {
    flex: 1,
    fontFamily: 'Exo2_500Medium',
    fontSize: 13,
    color: THEME.colors.textPrimary,
  },
  missionXp: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 12,
    color: THEME.colors.goldGlow,
  },
  missionFooter: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  missionSub: {
    fontFamily: 'Exo2_400Regular',
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  openMissionsBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(181, 9, 50, 0.2)',
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
  },
  openMissionsText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 11.5,
    color: THEME.colors.textPrimary,
  },
  viewAllText: {
    fontFamily: 'Exo2_500Medium',
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  featuredGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  featuredCard: {
    flex: 1,
    minWidth: 124,
    height: 148,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    justifyContent: 'flex-end',
  },
  featuredCardMobile: {
    minWidth: '47%',
  },
  featuredBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  featuredContent: {
    padding: 9,
    gap: 2,
  },
  featuredTitle: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  featuredSub: {
    fontFamily: 'Exo2_400Regular',
    fontSize: 10.5,
    color: THEME.colors.textSecondary,
    marginBottom: 5,
  },
  startPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(181, 9, 50, 0.85)',
    borderWidth: 1,
  },
  startPillText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 10.5,
    color: '#FFFFFF',
  },
  allModulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  directoryPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 10, 24, 0.85)',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    minWidth: 170,
    flex: 1,
  },
  directoryTitle: {
    fontFamily: 'Exo2_600SemiBold',
    fontSize: 13,
    color: THEME.colors.textPrimary,
  },
  directoryTag: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 10,
    color: THEME.colors.purpleGlow,
    marginTop: 2,
  },
  footerBar: {
    paddingTop: 6,
    alignItems: 'center',
  },
  footerText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 12,
    color: THEME.colors.textMuted,
    letterSpacing: 3,
  },
  navDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  navDockInner: {
    width: '100%',
    maxWidth: 520,
  },
});
