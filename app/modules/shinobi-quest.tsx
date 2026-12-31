import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ProgressBar,
  ScreenContainer,
  SectionTitle,
} from '@/components/common';
import { LearningCompanion } from '@/components/quest/LearningCompanion';
import { LessonStageView } from '@/components/quest/LessonStageModal';
import { ExamRunnerView } from '@/components/tsukuyomi/ExamRunnerView';
import { THEME } from '@/constants/theme';
import {
  QuestNodeView,
  shinobiQuestService,
  ShinobiQuestWorkspace,
} from '@/services/api/shinobiQuestService';
import { ExamQuestion, TsukuyomiTestSession } from '@/services/api/tsukuyomiService';

type QuestTab = 'worlds' | 'path' | 'quests' | 'rewards' | 'progress';

export default function ShinobiQuestScreen() {
  const [tab, setTab] = useState<QuestTab>('worlds');
  const [workspace, setWorkspace] = useState<ShinobiQuestWorkspace | null>(null);
  const [selectedWorldId, setSelectedWorldId] = useState('academy-entrance');
  const [activeNode, setActiveNode] = useState<QuestNodeView | null>(null);
  const [bossSession, setBossSession] = useState<{
    nodeId: string;
    test: TsukuyomiTestSession;
    questions: ExamQuestion[];
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadWorkspace = useCallback(() => {
    setErrorText(null);
    return shinobiQuestService
      .getWorkspace()
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Shinobi Quest.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    shinobiQuestService
      .getWorkspace()
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Shinobi Quest.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCompleteNode = async (nodeId: string, answer: string) => {
    setSubmitting(true);
    setErrorText(null);
    try {
      const res = await shinobiQuestService.completeNode(nodeId, answer);
      setBannerText(
        res.xpAwardedNow > 0
          ? `Stage Cleared! +${res.xpAwardedNow} XP & +${res.coinsAwardedNow} Coins.${
              res.unlockedNextWorld ? ` Unlocked ${res.unlockedNextWorld}!` : ''
            }`
          : 'Stage verified (already completed).'
      );
      setActiveNode(null);
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to complete stage.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartBoss = async (nodeId: string) => {
    setSubmitting(true);
    setErrorText(null);
    try {
      const res = await shinobiQuestService.launchBoss(nodeId);
      setActiveNode(null);
      setBossSession({ nodeId, test: res.test, questions: res.questions });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to launch Boss Challenge.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimQuest = async (questId: string) => {
    setErrorText(null);
    try {
      const res = await shinobiQuestService.claimQuest(questId);
      setBannerText(`Quest Claimed! +${res.xpAwarded} XP & +${res.coinsAwarded} Coins!`);
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to claim quest reward.');
    }
  };

  const handleEquipGear = async (itemId: string) => {
    setErrorText(null);
    try {
      await shinobiQuestService.equipGear(itemId);
      setBannerText('Equipped new Shinobi gear!');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to equip gear.');
    }
  };

  const worlds = workspace?.worlds ?? [];
  const activeWorld = worlds.find((w) => w.id === selectedWorldId) ?? worlds[0];

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="missions" />
      <CustomHeader
        title="SHINOBI QUEST"
        subtitle="Gamified Learning Worlds & Mastery Path"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {workspace && !bossSession ? (
          <LearningCompanion
            message={workspace.companionMessage}
            equippedGear={workspace.progress.equippedGear}
            onJumpToRecommended={() => {
              const rec = workspace.progress.recommendedNextNode;
              setSelectedWorldId(rec.worldId);
              setTab('path');
              setActiveNode(rec);
            }}
          />
        ) : null}

        {!bossSession ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
            {(
              [
                { id: 'worlds', label: '9 Worlds', icon: 'map-outline' },
                { id: 'path', label: 'Learning Path', icon: 'git-branch-outline' },
                { id: 'quests', label: 'Quests', icon: 'flag-outline' },
                { id: 'rewards', label: 'Rewards & Gear', icon: 'trophy-outline' },
                { id: 'progress', label: 'Progress', icon: 'stats-chart-outline' },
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

        {bannerText ? (
          <GlassCard style={styles.bannerCard}>
            <Text style={styles.bannerText}>{bannerText}</Text>
            <Pressable onPress={() => setBannerText(null)}>
              <Ionicons name="close" size={16} color={THEME.colors.textMuted} />
            </Pressable>
          </GlassCard>
        ) : null}

        {errorText ? <ErrorMessage message={errorText} onRetry={() => void loadWorkspace()} /> : null}
        {loading && !workspace ? <LoadingAnimation label="Loading Shinobi Quest World..." /> : null}

        {/* EMBEDDED BOSS CHALLENGE (INFINITE TSUKUYOMI) */}
        {bossSession ? (
          <ExamRunnerView
            session={bossSession.test}
            questions={bossSession.questions}
            onSubmitted={(test) => {
              const nodeId = bossSession.nodeId;
              setBossSession(null);
              void shinobiQuestService
                .verifyBoss(nodeId, test.id)
                .then((res) => {
                  setBannerText(
                    `Boss Defeated (${res.scorePercent}%)! +${res.xpAwardedNow} XP & +${res.coinsAwardedNow} Coins.${
                      res.unlockedNextWorld ? ` Unlocked ${res.unlockedNextWorld}!` : ''
                    }`
                  );
                  return loadWorkspace();
                })
                .catch((err) => {
                  setErrorText(err instanceof Error ? err.message : 'Boss verification failed.');
                  return loadWorkspace();
                });
            }}
            onExit={() => setBossSession(null)}
          />
        ) : null}

        {/* 9 WORLDS MAP */}
        {!bossSession && tab === 'worlds' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle
              title="Shinobi Quest World Map"
              subtitle={`${workspace.progress.worldsUnlocked}/${workspace.progress.totalWorlds} Worlds Unlocked`}
            />
            {worlds.map((world) => (
              <Pressable
                key={world.id}
                onPress={() => {
                  if (!world.unlocked) {
                    setErrorText(`Complete the Boss Challenge in the previous world to unlock ${world.name}.`);
                    return;
                  }
                  setSelectedWorldId(world.id);
                  setTab('path');
                }}
              >
                <GlassCard
                  style={[
                    styles.worldCard,
                    { borderColor: world.unlocked ? world.accentColor : THEME.colors.border },
                    !world.unlocked && styles.worldLocked,
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={[styles.worldOrder, { color: world.accentColor }]}>
                      WORLD {world.order} • {world.unlocked ? 'UNLOCKED' : 'LOCKED'}
                    </Text>
                    <Ionicons
                      name={world.unlocked ? 'lock-open-outline' : 'lock-closed-outline'}
                      size={16}
                      color={world.unlocked ? world.accentColor : THEME.colors.textMuted}
                    />
                  </View>
                  <Text style={styles.worldName}>{world.name}</Text>
                  <Text style={styles.worldSub}>{world.subtitle}</Text>
                  <Text style={styles.worldObj}>{world.learningObjective}</Text>
                  <ProgressBar
                    progress={world.progressPercent / 100}
                    label={`${world.completedCount}/${world.nodes.length} stages (${world.progressPercent}%)`}
                  />
                </GlassCard>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* INTERACTIVE LEARNING PATH */}
        {!bossSession && tab === 'path' && activeWorld ? (
          <View style={{ gap: 12 }}>
            <SectionTitle
              title={activeWorld.name}
              subtitle={activeWorld.learningObjective}
            />

            {activeNode ? (
              <LessonStageView
                node={activeNode}
                submitting={submitting}
                errorText={errorText}
                onCompleteLesson={(id, ans) => void handleCompleteNode(id, ans)}
                onStartBoss={(id) => void handleStartBoss(id)}
                onClose={() => setActiveNode(null)}
              />
            ) : null}

            {activeWorld.nodes.map((node, idx) => (
              <View key={node.id} style={styles.pathNodeWrap}>
                {idx > 0 ? <View style={styles.pathConnector} /> : null}
                <Pressable
                  onPress={() => {
                    if (!node.unlocked) {
                      setErrorText('Complete the previous stage first to unlock this node.');
                      return;
                    }
                    setErrorText(null);
                    setActiveNode(node);
                  }}
                >
                  <GlassCard
                    style={[
                      styles.nodeCard,
                      node.completed && styles.nodeCompleted,
                      !node.unlocked && styles.worldLocked,
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.nodeType}>
                        {node.type.replace('_', ' ').toUpperCase()}
                      </Text>
                      <Ionicons
                        name={
                          node.completed
                            ? 'checkmark-circle'
                            : node.unlocked
                              ? 'play-circle-outline'
                              : 'lock-closed-outline'
                        }
                        size={18}
                        color={
                          node.completed
                            ? THEME.colors.success
                            : node.unlocked
                              ? THEME.colors.crimsonGlow
                              : THEME.colors.textMuted
                        }
                      />
                    </View>
                    <Text style={styles.nodeTitle}>{node.title}</Text>
                    <Text style={styles.nodeMeta}>
                      {node.subject} • +{node.xpReward} XP • +{node.coinReward} Coins
                    </Text>
                  </GlassCard>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {/* 8 QUEST TYPES */}
        {!bossSession && tab === 'quests' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle title="Active Quests" subtitle="8 quest categories synced to your learning progress" />
            {workspace.quests.map((q) => (
              <GlassCard key={q.id} style={styles.questCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.questCat}>{q.category.toUpperCase()}</Text>
                  <Text style={styles.questReward}>
                    +{q.xpReward} XP • +{q.coinReward} Coins
                  </Text>
                </View>
                <Text style={styles.nodeTitle}>{q.title}</Text>
                <Text style={styles.worldObj}>{q.objective}</Text>
                <ProgressBar
                  progress={q.progress / Math.max(1, q.targetCount)}
                  label={`${q.progress}/${q.targetCount}`}
                />
                {q.completed && !q.claimed ? (
                  <PrimaryButton
                    title="Claim Quest Reward"
                    onPress={() => void handleClaimQuest(q.id)}
                  />
                ) : q.claimed ? (
                  <Text style={styles.claimedText}>✓ Reward Claimed</Text>
                ) : null}
              </GlassCard>
            ))}
          </View>
        ) : null}

        {/* REWARDS & CHARACTER CUSTOMIZATION */}
        {!bossSession && tab === 'rewards' && workspace ? (
          <View style={{ gap: 12 }}>
            <GlowingCard style={styles.heroCard}>
              <Text style={styles.questCat}>
                {workspace.progress.shinobiRank.toUpperCase()} • LV.{workspace.progress.level}
              </Text>
              <Text style={styles.heroScore}>
                {workspace.progress.xp} XP • {workspace.progress.coins} Coins
              </Text>
              <Text style={styles.worldObj}>
                Badges: {workspace.progress.badges.join(', ') || 'Complete a World Boss to earn badges!'}
              </Text>
            </GlowingCard>

            <SectionTitle title="Character Gear Customization" />
            {workspace.gearCatalog.map((item) => (
              <GlassCard key={item.id} style={styles.questCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.nodeTitle}>{item.name}</Text>
                  <Text style={styles.questCat}>
                    {item.equipped ? 'EQUIPPED' : item.unlocked ? 'UNLOCKED' : 'LOCKED'}
                  </Text>
                </View>
                <Text style={styles.worldObj}>{item.description}</Text>
                {item.unlocked && !item.equipped ? (
                  <PrimaryButton title="Equip Gear" onPress={() => void handleEquipGear(item.id)} />
                ) : null}
              </GlassCard>
            ))}
          </View>
        ) : null}

        {/* PROGRESS DASHBOARD */}
        {!bossSession && tab === 'progress' && workspace ? (
          <View style={{ gap: 12 }}>
            <GlowingCard style={styles.heroCard}>
              <Text style={styles.questCat}>QUEST PROGRESS DASHBOARD</Text>
              <Text style={styles.heroScore}>
                {workspace.progress.lessonsCompleted}/{workspace.progress.totalNodes} Stages Completed
              </Text>
              <Text style={styles.worldObj}>
                Worlds Unlocked: {workspace.progress.worldsUnlocked}/{workspace.progress.totalWorlds} •
                Achievements: {workspace.progress.achievements.length}
              </Text>
            </GlowingCard>

            <SectionTitle title="Subject Mastery" />
            <GlassCard style={styles.questCard}>
              {workspace.progress.subjectMastery.map((sm) => (
                <ProgressBar
                  key={sm.subject}
                  progress={sm.percent / 100}
                  label={`${sm.subject}: ${sm.completed}/${sm.total} (${sm.percent}%)`}
                />
              ))}
            </GlassCard>

            {workspace.progress.achievements.length === 0 ? (
              <EmptyState
                title="No Achievements Unlocked Yet"
                description="Complete your first Quest Node to unlock your first Shinobi Quest achievement."
              />
            ) : null}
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
  worldCard: { padding: 14, gap: 6 },
  worldLocked: { opacity: 0.55 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  worldOrder: { fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  worldName: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  worldSub: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.bodyMedium, fontSize: THEME.fontSizes.xs },
  worldObj: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  pathNodeWrap: { alignItems: 'stretch' },
  pathConnector: {
    width: 3,
    height: 18,
    backgroundColor: THEME.colors.purpleGlow,
    alignSelf: 'center',
    marginBottom: 4,
  },
  nodeCard: { padding: 14, gap: 6 },
  nodeCompleted: { borderColor: THEME.colors.success },
  nodeType: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.8 },
  nodeTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  nodeMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  questCard: { padding: 14, gap: 8 },
  questCat: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.8 },
  questReward: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  claimedText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  heroCard: { padding: 16, gap: 6 },
  heroScore: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.xl },
});
