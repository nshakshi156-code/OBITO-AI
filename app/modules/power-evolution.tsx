import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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
import { CelebrationCard } from '@/components/ranks/CelebrationModal';
import { THEME } from '@/constants/theme';
import {
  AchievementCategory,
  rankEngineService,
  RankWorkspace,
} from '@/services/api/rankEngineService';

const SHINOBI_AVATAR = require('@/assets/images/shinobi-avatar.jpg');

type RankTab = 'ranks' | 'achievements' | 'inventory' | 'shop' | 'history';

const ACHIEVEMENT_CATEGORIES: ('All' | AchievementCategory)[] = [
  'All',
  'Learning',
  'Examination',
  'Laboratory',
  'Quest',
  'Consistency',
];

export default function PowerEvolutionScreen() {
  const [tab, setTab] = useState<RankTab>('ranks');
  const [achFilter, setAchFilter] = useState<'All' | AchievementCategory>('All');
  const [workspace, setWorkspace] = useState<RankWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [celebration, setCelebration] = useState<{ title: string; subtitle: string } | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadWorkspace = useCallback(() => {
    setErrorText(null);
    return rankEngineService
      .getWorkspace()
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Rank System.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    rankEngineService
      .getWorkspace()
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Rank System.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePurchase = async (rewardId: string) => {
    setErrorText(null);
    try {
      const res = await rankEngineService.purchaseReward(rewardId);
      setCelebration({
        title: 'Reward Acquired!',
        subtitle: `Unlocked "${res.reward.name}" (${res.coins} coins remaining).`,
      });
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to purchase reward.');
    }
  };

  const handleEquip = async (rewardId: string, name: string) => {
    setErrorText(null);
    try {
      await rankEngineService.equipReward(rewardId);
      setCelebration({
        title: 'Cosmetic Equipped!',
        subtitle: `"${name}" is now active on your Shinobi Profile.`,
      });
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to equip cosmetic.');
    }
  };

  const profile = workspace?.profile;
  const achievements = workspace?.achievements ?? [];
  const filteredAch =
    achFilter === 'All'
      ? achievements
      : achievements.filter((a) => a.category === achFilter);

  const levelDenominator = Math.max(
    1,
    (profile?.xpIntoLevel ?? 0) + (profile?.xpNeededForNext ?? 150)
  );
  const levelProgress = (profile?.xpIntoLevel ?? 0) / levelDenominator;

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="analytics" />
      <CustomHeader
        title="SHINOBI RANK SYSTEM"
        subtitle="XP Engine, Ranks, Achievements & Rewards"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Shinobi Profile Hero */}
        {profile ? (
          <GlowingCard style={styles.profileCard}>
            <View style={styles.profileTop}>
              <Image source={SHINOBI_AVATAR} style={styles.avatar} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.rankEyebrow}>
                  {profile.currentRank.name.toUpperCase()} • LEVEL {profile.level}
                </Text>
                <Text style={styles.xpBig}>{profile.totalXp} XP</Text>
                <Text style={styles.metaText}>
                  {profile.coins} Coins • Streak: {profile.currentStreak}d • {achievements.filter((a) => a.completed).length}/{achievements.length} Badges
                </Text>
              </View>
              <View style={styles.rankBadge3D} accessibilityLabel={`Current rank emblem: ${profile.currentRank.name}`}>
                <Ionicons
                  name={(profile.currentRank.emblemIcon as keyof typeof Ionicons.glyphMap) || 'shield-outline'}
                  size={24}
                  color={THEME.colors.gold}
                />
              </View>
            </View>
            <ProgressBar
              progress={levelProgress}
              label={`Level ${profile.level} Progress: ${profile.xpNeededForNext} XP to Level ${profile.level + 1}`}
            />
            {profile.nextRank ? (
              <ProgressBar
                progress={
                  (profile.totalXp - profile.currentRank.xpThreshold) /
                  Math.max(1, profile.nextRank.xpThreshold - profile.currentRank.xpThreshold)
                }
                label={`Rank Progress: ${Math.max(0, profile.nextRank.xpThreshold - profile.totalXp)} XP to ${profile.nextRank.name}`}
              />
            ) : (
              <Text style={styles.nextRankText}>Maximum Rank Achieved: Legendary Shinobi!</Text>
            )}
          </GlowingCard>
        ) : null}

        {celebration ? (
          <CelebrationCard
            title={celebration.title}
            subtitle={celebration.subtitle}
            onDismiss={() => setCelebration(null)}
          />
        ) : null}

        {/* Navigation Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
          {(
            [
              { id: 'ranks', label: '8-Rank Ladder', icon: 'shield-half-outline' },
              { id: 'achievements', label: 'Achievements', icon: 'medal-outline' },
              { id: 'inventory', label: 'Inventory', icon: 'briefcase-outline' },
              { id: 'shop', label: 'Coin Shop', icon: 'cart-outline' },
              { id: 'history', label: 'Streak & Ledger', icon: 'time-outline' },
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
        {loading && !workspace ? <LoadingAnimation label="Loading Shinobi Rank Engine..." /> : null}

        {/* 8-RANK LADDER & HISTORY */}
        {tab === 'ranks' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle title="Academy Rank Progression" subtitle="Rise from Academy Student to Legendary Shinobi" />
            {workspace.ranks.map((r) => (
              <GlassCard key={r.id} style={[styles.itemCard, !r.unlocked && styles.locked]}>
                <View style={styles.rowBetween}>
                  <View style={styles.rowLeft}>
                    <View style={[styles.badge3D, r.unlocked && styles.badge3DUnlocked]}>
                      <Ionicons
                        name={(r.emblemIcon as keyof typeof Ionicons.glyphMap) || 'shield-outline'}
                        size={18}
                        color={r.unlocked ? THEME.colors.gold : THEME.colors.textMuted}
                      />
                    </View>
                    <Text style={styles.rankTitle}>
                      {r.order}. {r.name}
                    </Text>
                  </View>
                  <Text style={[styles.statusBadge, { color: r.unlocked ? THEME.colors.success : THEME.colors.textMuted }]}>
                    {r.unlocked ? 'UNLOCKED' : `${r.xpThreshold} XP`}
                  </Text>
                </View>
                <Text style={styles.descText}>{r.description}</Text>
              </GlassCard>
            ))}

            {workspace.rankHistory && workspace.rankHistory.length > 0 ? (
              <>
                <SectionTitle title="Rank History" subtitle="Verified promotion milestones" />
                {workspace.rankHistory.map((rh) => (
                  <GlassCard key={rh.rankId} style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.rankTitle}>{rh.rankName}</Text>
                      <Text style={styles.metaText}>
                        {rh.unlockedAt ? new Date(rh.unlockedAt).toLocaleDateString() : 'Academy Start'}
                      </Text>
                    </View>
                  </GlassCard>
                ))}
              </>
            ) : null}
          </View>
        ) : null}

        {/* ACHIEVEMENTS */}
        {tab === 'achievements' && workspace ? (
          <View style={{ gap: 10 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
              {ACHIEVEMENT_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setAchFilter(cat)}
                  style={[styles.catChip, achFilter === cat && styles.catChipActive]}
                >
                  <Text style={styles.catText}>{cat}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {filteredAch.map((a) => (
              <GlassCard key={a.id} style={[styles.itemCard, a.completed && styles.completedCard]}>
                <View style={styles.rowBetween}>
                  <View style={styles.rowLeft}>
                    <View style={[styles.badge3D, a.completed && styles.badge3DUnlocked]}>
                      <Ionicons
                        name={(a.icon as keyof typeof Ionicons.glyphMap) || 'medal-outline'}
                        size={18}
                        color={a.completed ? THEME.colors.gold : THEME.colors.textMuted}
                      />
                    </View>
                    <Text style={styles.rankTitle}>{a.name}</Text>
                  </View>
                  <Text style={styles.statusBadge}>
                    {a.completed ? '✓ UNLOCKED' : `${a.progress}/${a.targetCount}`}
                  </Text>
                </View>
                <Text style={styles.descText}>
                  {a.category} • {a.description}
                </Text>
                {a.completed && a.completedAt ? (
                  <Text style={styles.ownedText}>
                    Unlocked on {new Date(a.completedAt).toLocaleDateString()}
                  </Text>
                ) : null}
                <ProgressBar progress={a.progress / Math.max(1, a.targetCount)} />
              </GlassCard>
            ))}
          </View>
        ) : null}

        {/* REWARD INVENTORY */}
        {tab === 'inventory' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle title="Cosmetic Reward Inventory" />
            {workspace.inventory
              .filter((item) => item.unlocked)
              .map((item) => (
                <GlassCard key={item.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.rankTitle}>{item.name}</Text>
                    <Text style={styles.statusBadge}>
                      {item.equipped ? 'EQUIPPED' : item.slot.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.descText}>{item.description}</Text>
                  {!item.equipped ? (
                    <PrimaryButton
                      title="Equip Cosmetic"
                      onPress={() => void handleEquip(item.id, item.name)}
                    />
                  ) : null}
                </GlassCard>
              ))}
          </View>
        ) : null}

        {/* OPTIONAL COIN SHOP */}
        {tab === 'shop' && workspace ? (
          <View style={{ gap: 10 }}>
            <SectionTitle
              title="Shinobi Cosmetic Shop"
              subtitle={`Balance: ${workspace.profile.coins} Coins • Purely cosmetic rewards`}
            />
            {workspace.inventory
              .filter((item) => item.shopAvailable)
              .map((item) => (
                <GlassCard key={item.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.rankTitle}>{item.name}</Text>
                    <Text style={styles.coinPrice}>{item.coinPrice} Coins</Text>
                  </View>
                  <Text style={styles.descText}>
                    {item.slot.toUpperCase()} • {item.description}
                  </Text>
                  {item.unlocked ? (
                    <Text style={styles.ownedText}>✓ Owned in Inventory</Text>
                  ) : (
                    <PrimaryButton
                      title={`Redeem (${item.coinPrice} Coins)`}
                      onPress={() => void handlePurchase(item.id)}
                    />
                  )}
                </GlassCard>
              ))}
          </View>
        ) : null}

        {/* STREAK & TRANSACTION LEDGER */}
        {tab === 'history' && workspace ? (
          <View style={{ gap: 10 }}>
            <GlassCard style={styles.itemCard}>
              <Text style={styles.rankTitle}>Learning Consistency</Text>
              <Text style={styles.descText}>
                Active Days Logged: {workspace.profile.activeDates.length} • Current Streak:{' '}
                {workspace.profile.currentStreak} day(s). Every study session builds lasting mastery!
              </Text>
            </GlassCard>

            <SectionTitle title="XP Transaction History" />
            {workspace.xpTransactions.length === 0 ? (
              <EmptyState
                title="No XP Transactions Yet"
                description="Complete lessons, missions, labs, exams, or arcade games to record verified XP."
              />
            ) : (
              workspace.xpTransactions.map((tx) => (
                <GlassCard key={tx.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.rankTitle}>{tx.sourceModule.toUpperCase()}</Text>
                    <Text style={styles.xpGain}>+{tx.xpAmount} XP</Text>
                  </View>
                  <Text style={styles.descText}>{tx.description}</Text>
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
  profileCard: { padding: 16, gap: 10 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rankBadge3D: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: THEME.colors.crimsonMuted,
    borderWidth: 1.5,
    borderColor: THEME.colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  badge3D: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge3DUnlocked: {
    backgroundColor: THEME.colors.purpleMuted,
    borderColor: THEME.colors.purpleGlow,
  },
  avatar: { width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: THEME.colors.crimsonGlow },
  rankEyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  xpBig: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.xl },
  metaText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  nextRankText: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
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
  itemCard: { padding: 14, gap: 6 },
  locked: { opacity: 0.55 },
  completedCard: { borderColor: THEME.colors.success },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rankTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  statusBadge: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: 11 },
  descText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  coinPrice: { color: THEME.colors.gold, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  ownedText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  xpGain: { color: THEME.colors.success, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
});
