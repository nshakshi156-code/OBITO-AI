import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { GlowingCard } from '@/components/cards';
import { ProgressBar, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  adaptiveLearningService,
  type AdaptiveGoals,
  type DailyPlanLesson,
  type TopicMastery,
  type WeeklyLearningSummary,
} from '@/services/api/adaptiveLearningService';

const DAILY_MINUTE_OPTIONS = [15, 30, 45, 60] as const;

export function AdaptiveLearningCard() {
  const router = useRouter();
  const [goals, setGoals] = useState<AdaptiveGoals | null>(null);
  const [topics, setTopics] = useState<TopicMastery[]>([]);
  const [lessons, setLessons] = useState<DailyPlanLesson[]>([]);
  const [summary, setSummary] = useState<WeeklyLearningSummary | null>(null);
  const [planMessage, setPlanMessage] = useState<string>('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [prof, plan, sum] = await Promise.all([
          adaptiveLearningService.getProfile(),
          adaptiveLearningService.getDailyPlan(),
          adaptiveLearningService.getWeeklySummary(),
        ]);
        if (!active) return;
        setGoals(prof.profile.goals);
        setTopics(Object.values(prof.profile.topics).slice(0, 4));
        setLessons(plan.lessons);
        setPlanMessage(plan.message);
        setSummary(sum);
      } catch {
        // Non-fatal on offline / unauthenticated preview
      } finally {
        if (active) setLoaded(true);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (!loaded || !goals) return null;

  const updateGoal = async (patch: Partial<AdaptiveGoals>) => {
    try {
      const res = await adaptiveLearningService.updatePreferences(patch);
      setGoals(res.goals);
      const plan = await adaptiveLearningService.getDailyPlan();
      setLessons(plan.lessons);
      setPlanMessage(plan.message);
    } catch {
      // Safe no-op on transient network error
    }
  };

  return (
    <GlowingCard variant="purple" style={styles.card}>
      <View style={styles.headerRow}>
        <SectionTitle title="Adaptive Learning Path" />
        <Switch
          accessibilityLabel="Toggle personalized learning recommendations"
          value={goals.recommendationsEnabled}
          onValueChange={(v) => void updateGoal({ recommendationsEnabled: v })}
          trackColor={{ true: '#C81E3A', false: '#334155' }}
        />
      </View>

      {summary ? (
        <View style={styles.summaryStrip}>
          <View style={styles.statCol}>
            <Text style={styles.statVal}>{summary.averageMastery}%</Text>
            <Text style={styles.statLbl}>Avg Mastery</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={styles.statVal}>{summary.weeklyMinutes}m</Text>
            <Text style={styles.statLbl}>This Week</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={styles.statVal}>
              {summary.weeklySessionsCompleted}/{summary.weeklySessionsTarget}
            </Text>
            <Text style={styles.statLbl}>Sessions</Text>
          </View>
        </View>
      ) : null}

      <Text style={styles.meta}>{planMessage}</Text>

      {/* Progress visualization bars */}
      {topics.map((t) => (
        <View key={t.topicId} style={styles.topicRow}>
          <View style={styles.topicLabelRow}>
            <Text style={styles.topicTitle}>{t.label}</Text>
            <Text style={styles.topicStage}>
              {t.stage.toUpperCase()} · {t.masteryScore}%
            </Text>
          </View>
          <ProgressBar progress={t.masteryScore / 100} />
        </View>
      ))}

      {/* Daily recommended lessons */}
      {goals.recommendationsEnabled && lessons.length > 0 ? (
        <View style={{ marginTop: 10, gap: 6 }}>
          {lessons.slice(0, 2).map((l) => (
            <Pressable
              key={l.topicId}
              accessibilityRole="button"
              accessibilityLabel={`Open recommended lesson ${l.label}`}
              style={styles.lessonBtn}
              onPress={() =>
                router.push(
                  l.recommendedTool === 'sharingan-ai'
                    ? `/modules/sharingan-ai?topic=${encodeURIComponent(l.label)}`
                    : '/modules/shinobi-quest'
                )
              }>
              <View style={{ flex: 1 }}>
                <Text style={styles.lessonTitle}>
                  {l.label} ({l.difficulty})
                </Text>
                <Text style={styles.meta}>{l.prerequisiteHint || l.reason}</Text>
              </View>
              <Ionicons name="arrow-forward-circle" size={20} color="#FF3B5C" />
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Daily Minutes Goal selector */}
      <View style={styles.goalRow}>
        <Text style={styles.meta}>Daily goal:</Text>
        {DAILY_MINUTE_OPTIONS.map((m) => (
          <Pressable
            key={m}
            accessibilityRole="button"
            accessibilityLabel={`Set daily goal to ${m} minutes`}
            onPress={() => void updateGoal({ dailyMinutes: m })}
            style={[styles.goalChip, goals.dailyMinutes === m && styles.goalChipActive]}>
            <Text style={styles.goalChipText}>{m}m</Text>
          </Pressable>
        ))}
      </View>
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, marginVertical: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryStrip: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: 'rgba(9,10,18,0.65)', borderRadius: 10, paddingVertical: 10, marginVertical: 8 },
  statCol: { alignItems: 'center' },
  statVal: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  statLbl: { color: THEME.colors.textMuted, fontSize: 11 },
  meta: { color: THEME.colors.textMuted, fontSize: 12 },
  topicRow: { marginTop: 8, gap: 4 },
  topicLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  topicTitle: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },
  topicStage: { color: '#A78BFA', fontSize: 11, fontWeight: '700' },
  lessonBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 10, backgroundColor: 'rgba(200,30,58,0.14)', borderWidth: 1, borderColor: 'rgba(255,59,92,0.32)' },
  lessonTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  goalChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: 'rgba(30,32,48,0.9)' },
  goalChipActive: { backgroundColor: '#5B21B6' },
  goalChipText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '600' },
});
