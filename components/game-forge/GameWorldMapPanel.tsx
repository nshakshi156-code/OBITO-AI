import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { GameArenaPlayer } from '@/components/game-forge/GameArenaPlayer';
import { THEME } from '@/constants/theme';
import {
  gameForgeApi,
  type GameForgeDocument,
  type GeneratedGame,
} from '@/services/api/gameForgeService';
import type { GameAttemptRecord } from '@/services/game-forge/gameAnalyticsEngine';
import {
  buildChapterWorld,
  buildDailyMissions,
  computeIslandCompletion,
  resolveStageStates,
  type ResolvedStage,
} from '@/services/game-forge/gameWorldEngine';

export function GameWorldMapPanel({
  document,
  onRecordAttempt,
}: {
  document: GameForgeDocument;
  onRecordAttempt?: (record: GameAttemptRecord) => void;
}) {
  const islands = useMemo(() => buildChapterWorld(document.chapters), [document.chapters]);
  const [islandIdx, setIslandIdx] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [loadingStage, setLoadingStage] = useState(false);
  const [activeGame, setActiveGame] = useState<GeneratedGame | null>(null);
  const [activeStage, setActiveStage] = useState<ResolvedStage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const island = islands[islandIdx] ?? islands[0];
  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const resolvedStages = useMemo(
    () => (island ? resolveStageStates(island.stages, completedSet) : []),
    [completedSet, island]
  );
  const completion = useMemo(
    () => (island ? computeIslandCompletion(island.stages, completedSet) : { done: 0, total: 5, percent: 0 }),
    [completedSet, island]
  );
  const missions = useMemo(() => {
    const flashcardsDone = completedIds.filter((id) => id.endsWith('-s2')).length;
    const bossesDone = completedIds.filter((id) => id.endsWith('-s5')).length;
    return buildDailyMissions({
      stagesCompletedToday: completedIds.length,
      flashcardsCompletedToday: flashcardsDone,
      bossesDefeatedToday: bossesDone,
    });
  }, [completedIds]);

  const focusedStage =
    resolvedStages.find((s) => s.id === selectedStageId) ??
    resolvedStages.find((s) => s.state === 'unlocked') ??
    resolvedStages[0];

  const handleLaunchStage = async (stage: ResolvedStage) => {
    if (stage.state === 'locked') return;
    setLoadingStage(true);
    setError(null);
    try {
      const game = await gameForgeApi.generateGame({
        documentId: document.id,
        chapterIds: [stage.chapterId],
        subject: document.title,
        gameType: stage.gameType,
        difficulty: stage.difficulty,
        questionCount: stage.isBoss ? 5 : 3,
      });
      setActiveStage(stage);
      setActiveGame(game);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch stage.');
    } finally {
      setLoadingStage(false);
    }
  };

  const handleExitArena = () => {
    if (activeStage && !completedIds.includes(activeStage.id)) {
      setCompletedIds((prev) => [...prev, activeStage.id]);
    }
    setActiveGame(null);
    setActiveStage(null);
  };

  if (activeGame) {
    return (
      <GameArenaPlayer
        game={activeGame}
        onExit={handleExitArena}
        onRecordAttempt={onRecordAttempt}
      />
    );
  }

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 4 • SHINOBI GAME WORLD MAP</Text>
      <Text style={styles.sub}>
        Document World: {document.title} • {completion.done}/{completion.total} stages ({completion.percent}%)
      </Text>

      {/* Chapter Islands Strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {islands.map((isl, idx) => {
          const stat = computeIslandCompletion(isl.stages, completedSet);
          return (
            <Pressable
              key={isl.chapterId}
              onPress={() => {
                setIslandIdx(idx);
                setSelectedStageId(null);
              }}
              style={[styles.islandChip, islandIdx === idx && styles.islandChipActive]}
            >
              <Text style={styles.chipText}>
                {isl.title} ({stat.done}/5)
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Glowing SVG Pathway Map */}
      {resolvedStages.length > 0 ? (
        <View style={styles.mapBox}>
          <Svg width="100%" height={106} viewBox="0 0 300 106">
            {resolvedStages.slice(0, -1).map((st, i) => {
              const x1 = 36 + i * 57;
              const x2 = 36 + (i + 1) * 57;
              const y1 = i % 2 === 0 ? 40 : 66;
              const y2 = (i + 1) % 2 === 0 ? 40 : 66;
              return (
                <Line
                  key={`path-${st.id}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={st.state === 'completed' ? THEME.colors.success : '#3f3856'}
                  strokeWidth={3}
                  strokeDasharray={st.state === 'completed' ? undefined : '4,4'}
                />
              );
            })}
            {resolvedStages.map((st, i) => {
              const cx = 36 + i * 57;
              const cy = i % 2 === 0 ? 40 : 66;
              const fill =
                st.state === 'completed'
                  ? 'rgba(16,185,129,0.28)'
                  : st.state === 'unlocked'
                    ? st.isBoss
                      ? 'rgba(255,23,79,0.35)'
                      : 'rgba(164,92,255,0.3)'
                    : '#181424';
              const stroke =
                st.state === 'completed'
                  ? THEME.colors.success
                  : st.state === 'unlocked'
                    ? st.isBoss
                      ? THEME.colors.crimsonGlow
                      : THEME.colors.purpleGlow
                    : '#475569';
              return (
                <React.Fragment key={st.id}>
                  <Circle
                    cx={cx}
                    cy={cy}
                    r={st.isBoss ? 19 : 15}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={focusedStage?.id === st.id ? 3 : 1.8}
                    onPress={() => setSelectedStageId(st.id)}
                  />
                  <SvgText
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={st.isBoss ? 9 : 10}
                    fontWeight="bold"
                  >
                    {st.state === 'completed' ? '✓' : st.isBoss ? 'BOSS' : st.order}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        </View>
      ) : null}

      {/* Selected Stage Card */}
      {focusedStage ? (
        <View style={[styles.stageBox, focusedStage.isBoss && styles.bossBox]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.stageTitle}>
              {focusedStage.isBoss ? 'BOSS • ' : `Stage ${focusedStage.order} • `}{focusedStage.title}
            </Text>
            <Text style={styles.xpBadge}>+{focusedStage.xpReward} XP</Text>
          </View>
          <Text style={styles.sub}>
            Mode: {focusedStage.gameType.replace('_', ' ').toUpperCase()} • {focusedStage.difficulty.toUpperCase()} • Status: {focusedStage.state.toUpperCase()}
          </Text>
          {loadingStage ? <ActivityIndicator color={THEME.colors.crimsonGlow} /> : null}
          {error ? <ErrorMessage message={error} /> : null}
          {focusedStage.state === 'locked' ? (
            <SecondaryButton title="Locked — Complete Previous Stage" disabled onPress={() => undefined} />
          ) : (
            <PrimaryButton
              title={focusedStage.state === 'completed' ? 'Replay Stage' : focusedStage.isBoss ? 'Enter Boss Challenge' : 'Start Stage'}
              onPress={() => void handleLaunchStage(focusedStage)}
              icon={<Ionicons name={focusedStage.isBoss ? 'flame' : 'play'} size={15} color="#fff" />}
            />
          )}
        </View>
      ) : null}

      {/* Daily Learning Missions */}
      <View style={styles.missionBox}>
        <Text style={styles.eyebrow}>DAILY LEARNING MISSIONS</Text>
        {missions.map((m) => (
          <View key={m.id} style={styles.missionRow}>
            <Ionicons
              name={m.completed ? 'checkmark-circle' : 'ellipse-outline'}
              size={16}
              color={m.completed ? THEME.colors.success : THEME.colors.textMuted}
            />
            <Text style={styles.missionText}>{m.title}</Text>
            <Text style={styles.xpBadge}>+{m.xpReward} XP</Text>
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  sub: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  strip: { maxHeight: 36 },
  islandChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  islandChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  mapBox: {
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 4,
  },
  stageBox: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    gap: 8,
  },
  bossBox: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: 'rgba(255,23,79,0.08)',
  },
  stageTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 13 },
  xpBadge: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  missionBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  missionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  missionText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: 11, flex: 1 },
});
