import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { ArcadeGameRunner } from '@/components/arcade/ArcadeGameRunner';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ScreenContainer,
  SectionTitle,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  ArcadeCategory,
  ArcadeGameDef,
  shinobiArcadeService,
  ShinobiArcadeWorkspace,
} from '@/services/api/shinobiArcadeService';

type ArcadeTab = 'games' | 'scoreboard' | 'progress';

export default function ShinobiArcadeScreen() {
  const [tab, setTab] = useState<ArcadeTab>('games');
  const [categoryFilter, setCategoryFilter] = useState<ArcadeCategory | 'All'>('All');
  const [workspace, setWorkspace] = useState<ShinobiArcadeWorkspace | null>(null);
  const [activeGame, setActiveGame] = useState<{
    game: ArcadeGameDef;
    isDaily: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadWorkspace = useCallback(() => {
    setErrorText(null);
    return shinobiArcadeService
      .getWorkspace()
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Shinobi Arcade.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    shinobiArcadeService
      .getWorkspace()
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Shinobi Arcade.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const games = workspace?.games ?? [];
  const filteredGames =
    categoryFilter === 'All'
      ? games
      : games.filter((g) => g.category === categoryFilter);

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="missions" />
      <CustomHeader
        title="SHINOBI ARCADE"
        subtitle="Interactive Educational Gaming Centre"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {!activeGame ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
            {(
              [
                { id: 'games', label: 'Arcade Games', icon: 'game-controller-outline' },
                { id: 'scoreboard', label: 'Async Scoreboard', icon: 'podium-outline' },
                { id: 'progress', label: 'My Game Progress', icon: 'trophy-outline' },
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
        ) : null}

        {errorText ? <ErrorMessage message={errorText} onRetry={() => void loadWorkspace()} /> : null}
        {loading && !workspace ? <LoadingAnimation label="Powering Up Shinobi Arcade..." /> : null}

        {/* PLAYABLE GAME ARENA */}
        {activeGame && workspace ? (
          <ArcadeGameRunner
            game={activeGame.game}
            recommendedDifficulty={workspace.profile.recommendedDifficulty}
            isDailyChallenge={activeGame.isDaily}
            onFinished={() => void loadWorkspace()}
            onExit={() => setActiveGame(null)}
          />
        ) : null}

        {/* ARCADE GAMES TAB */}
        {!activeGame && tab === 'games' && workspace ? (
          <View style={{ gap: 14 }}>
            <GlowingCard style={styles.dailyCard}>
              <Text style={styles.eyebrow}>
                DAILY CHALLENGE • {workspace.dailyChallengeCompletedToday ? 'COMPLETED' : '+40 BONUS XP'}
              </Text>
              <Text style={styles.dailyTitle}>{workspace.dailyChallengeGame.title}</Text>
              <Text style={styles.dailyDesc}>{workspace.dailyChallengeGame.description}</Text>
              <PrimaryButton
                title="Play Daily Challenge"
                onPress={() =>
                  setActiveGame({ game: workspace.dailyChallengeGame, isDaily: true })
                }
              />
            </GlowingCard>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
              {(['All', ...workspace.categories] as const).map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCategoryFilter(cat)}
                  style={[styles.catChip, categoryFilter === cat && styles.catChipActive]}
                >
                  <Text style={styles.catText}>{cat}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <SectionTitle
              title={`${categoryFilter} Games (${filteredGames.length})`}
              subtitle={`Recommended Difficulty: ${workspace.profile.recommendedDifficulty.toUpperCase()}`}
            />

            <View style={styles.gameGrid}>
              {filteredGames.map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => setActiveGame({ game: g, isDaily: false })}
                  style={styles.gamePress}
                >
                  <GlassCard style={styles.gameCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.gameCat}>{g.category}</Text>
                      <Text style={styles.gameLv}>Lv.{g.unlockedLevel}</Text>
                    </View>
                    <Text style={styles.gameTitle}>{g.title}</Text>
                    <Text numberOfLines={2} style={styles.gameDesc}>
                      {g.description}
                    </Text>
                    <Text style={styles.playLink}>Play →</Text>
                  </GlassCard>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {/* ASYNC PRIVACY-PRESERVING SCOREBOARD */}
        {!activeGame && tab === 'scoreboard' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle
              title="Asynchronous Shinobi Scoreboard"
              subtitle={`Your Anonymous Alias: ${workspace.profile.playerAlias}`}
            />
            {workspace.leaderboard.length === 0 ? (
              <EmptyState
                title="No Scores Posted Yet"
                description="Complete any Arcade game to post your score under your privacy-preserving Shinobi alias."
              />
            ) : (
              workspace.leaderboard.map((entry, idx) => (
                <GlassCard key={entry.id} style={styles.scoreRow}>
                  <Text style={styles.rankNum}>#{idx + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.gameTitle}>
                      {entry.playerAlias} • {entry.gameTitle}
                    </Text>
                    <Text style={styles.gameDesc}>
                      Lv.{entry.level} ({entry.difficulty}) • {entry.score}/{entry.maxScore} (
                      {entry.accuracyPercent}%)
                    </Text>
                  </View>
                </GlassCard>
              ))
            )}
          </View>
        ) : null}

        {/* MY GAME PROGRESS */}
        {!activeGame && tab === 'progress' && workspace ? (
          <View style={{ gap: 12 }}>
            <GlowingCard style={styles.dailyCard}>
              <Text style={styles.eyebrow}>ARCADE PROFILE ({workspace.profile.playerAlias})</Text>
              <Text style={styles.dailyTitle}>{workspace.profile.totalXp} Arcade XP</Text>
              <Text style={styles.dailyDesc}>
                Badges ({workspace.profile.badges.length}):{' '}
                {workspace.profile.badges.join(', ') || 'None yet'}
              </Text>
              <Text style={styles.dailyDesc}>
                Cosmetics: {workspace.profile.cosmetics.join(', ')}
              </Text>
            </GlowingCard>

            <SectionTitle title={`Recent Game History (${workspace.history.length})`} />
            {workspace.history.length === 0 ? (
              <EmptyState
                title="No Games Played Yet"
                description="Launch any Mathematics, Science, Coding, or Robotics game to build your Arcade history."
              />
            ) : (
              workspace.history.map((h) => (
                <GlassCard key={h.id} style={styles.scoreRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.gameTitle}>
                      {h.gameTitle} (Lv.{h.level})
                    </Text>
                    <Text style={styles.gameDesc}>
                      Score: {h.score}/{h.maxScore} • +{h.xpAwarded} XP • {h.durationSeconds}s
                    </Text>
                  </View>
                </GlassCard>
              ))
            )}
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
  dailyCard: { padding: 16, gap: 8 },
  eyebrow: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  dailyTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.lg },
  dailyDesc: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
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
  gameGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gamePress: { width: '48%' },
  gameCard: { padding: 12, gap: 6, minHeight: 132, justifyContent: 'space-between' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gameCat: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  gameLv: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 10 },
  gameTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  gameDesc: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11, lineHeight: 15 },
  playLink: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  scoreRow: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankNum: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
});
