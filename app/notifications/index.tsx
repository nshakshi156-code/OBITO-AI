import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { KamuiCinematicBackground, SkeletonCard } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  OfflineStatusBanner,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  notificationApiService,
  type CentralNotificationCategory,
  type CentralNotificationPrefs,
  type NotificationsPayload,
} from '@/services/api/notificationService';
import { offlineCacheService } from '@/services/offline';
import { useOfflineStore } from '@/stores/useOfflineStore';

const CATEGORIES: { id: CentralNotificationCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mission_update', label: 'Missions' },
  { id: 'learning_reminder', label: 'Reminders' },
  { id: 'exam_alert', label: 'Exams' },
  { id: 'achievement', label: 'Ranks & Badges' },
  { id: 'community', label: 'Community' },
  { id: 'security', label: 'Security' },
];

const PREF_LABELS: { key: keyof CentralNotificationPrefs; label: string }[] = [
  { key: 'mission_update', label: 'Mission Completion Alerts' },
  { key: 'learning_reminder', label: 'Daily Learning Reminders' },
  { key: 'exam_alert', label: 'Exam & Mock Test Alerts' },
  { key: 'achievement', label: 'Rank & Achievement Celebrations' },
  { key: 'challenge_update', label: 'Leaderboard & Challenge Updates' },
  { key: 'community', label: 'Akatsuki Community Replies' },
  { key: 'security', label: 'Account Security Alerts' },
];

export default function NotificationCenterScreen() {
  const isOnline = useOfflineStore((s) => s.isOnline);
  const [payload, setPayload] = useState<NotificationsPayload | null>(null);
  const [filter, setFilter] = useState<CentralNotificationCategory | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setErrorText(null);
    try {
      const data = await notificationApiService.getAll();
      setPayload(data);
      await offlineCacheService.save('notifications', data);
    } catch (err) {
      const cached = await offlineCacheService.load<NotificationsPayload>('notifications');
      if (cached) {
        setPayload(cached.data);
      } else {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Notification Center.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    notificationApiService
      .getAll()
      .then((data) => {
        if (!active) return;
        setPayload(data);
        setErrorText(null);
        setLoading(false);
        void offlineCacheService.save('notifications', data);
      })
      .catch(async (err) => {
        if (!active) return;
        const cached = await offlineCacheService.load<NotificationsPayload>('notifications');
        if (!active) return;
        if (cached) {
          setPayload(cached.data);
        } else {
          setErrorText(err instanceof Error ? err.message : 'Unable to load Notification Center.');
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleItems = useMemo(() => {
    if (!payload) return [];
    if (filter === 'all') return payload.notifications;
    return payload.notifications.filter((n) => n.category === filter);
  }, [filter, payload]);

  const handleTriggerReminder = async () => {
    if (!isOnline) return;
    await notificationApiService.trigger({
      category: 'learning_reminder',
      title: 'Shinobi Study Reminder',
      message: 'Spend 20 focused minutes revising a chapter or completing a daily mission.',
      sourceModule: 'shinobi-missions',
      dedupeKey: `study-reminder-${new Date().toISOString().slice(0, 10)}`,
    });
    await loadNotifications();
  };

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="dashboard" />
      <CustomHeader
        title="Notification Center"
        subtitle={
          payload
            ? `${payload.unreadCount} unread • ${isOnline ? 'Online' : 'Offline Cached'}`
            : 'Shinobi Alerts & Preferences'
        }
        showBackButton
        rightAction={
          payload && payload.unreadCount > 0 ? (
            <SecondaryButton
              title="Mark All Read"
              onPress={async () => {
                await notificationApiService.markAllRead();
                await loadNotifications();
              }}
            />
          ) : undefined
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <OfflineStatusBanner />

        {errorText ? (
          <ErrorMessage message={errorText} onRetry={() => void loadNotifications()} />
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipRow}>
            {CATEGORIES.map((cat) => (
              <Pressable
                key={cat.id}
                onPress={() => setFilter(cat.id)}
                style={[styles.chip, filter === cat.id && styles.chipActive]}
              >
                <Text style={styles.chipText}>{cat.label}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {loading && !payload ? (
          <View style={styles.gap}>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : visibleItems.length === 0 ? (
          <EmptyState
            title="No Notifications Yet"
            description="Mission completions, learning reminders, exam alerts, and rank promotions will appear here."
            actionLabel={isOnline ? 'Create Today Reminder' : undefined}
            onAction={isOnline ? () => void handleTriggerReminder() : undefined}
          />
        ) : (
          <View style={styles.gap}>
            {visibleItems.map((item) => (
              <Pressable
                key={item.id}
                onPress={async () => {
                  if (!item.read && isOnline) {
                    await notificationApiService.markRead(item.id);
                    await loadNotifications();
                  }
                }}
              >
                <GlowingCard
                  variant={item.read ? 'purple' : 'crimson'}
                  pulse={!item.read}
                  animated={false}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.rowLeft}>
                      <Ionicons
                        name={item.read ? 'notifications-outline' : 'notifications'}
                        size={16}
                        color={item.read ? THEME.colors.textMuted : THEME.colors.crimsonGlow}
                      />
                      <Text style={styles.catBadge}>{item.category.replace('_', ' ').toUpperCase()}</Text>
                    </View>
                    {!item.read ? (
                      <View style={styles.unreadPill}>
                        <Text style={styles.unreadText}>UNREAD</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.bodyText}>{item.message}</Text>
                  <Text style={styles.metaText}>
                    {item.sourceModule} • {new Date(item.createdAt).toLocaleString()}
                  </Text>
                </GlowingCard>
              </Pressable>
            ))}
          </View>
        )}

        {isOnline ? (
          <PrimaryButton
            title="Schedule Today's Learning Reminder"
            onPress={() => void handleTriggerReminder()}
          />
        ) : null}

        {payload ? (
          <GlassCard>
            <SectionTitle title="Notification Preferences" />
            <View style={styles.prefsList}>
              {PREF_LABELS.map((pref) => (
                <View key={pref.key} style={styles.prefRow}>
                  <Text style={styles.prefLabel}>{pref.label}</Text>
                  <Switch
                    value={payload.preferences[pref.key]}
                    disabled={!isOnline}
                    onValueChange={async (val) => {
                      await notificationApiService.updatePreferences({ [pref.key]: val });
                      await loadNotifications();
                    }}
                  />
                </View>
              ))}
            </View>
          </GlassCard>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  gap: {
    gap: 10,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 14, 28, 0.85)',
  },
  chipActive: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: 'rgba(181, 9, 50, 0.25)',
  },
  chipText: {
    fontFamily: 'Rajdhani_600SemiBold',
    fontSize: 12.5,
    color: THEME.colors.textPrimary,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  catBadge: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 11,
    color: THEME.colors.purpleGlow,
    letterSpacing: 1,
  },
  unreadPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: THEME.colors.crimsonGlow,
  },
  unreadText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 10,
    color: '#FFFFFF',
  },
  cardTitle: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 16,
    color: THEME.colors.textPrimary,
    marginBottom: 2,
  },
  bodyText: {
    fontFamily: 'Exo2_400Regular',
    fontSize: 13.5,
    color: THEME.colors.textSecondary,
    lineHeight: 19,
  },
  metaText: {
    marginTop: 6,
    fontFamily: 'Exo2_400Regular',
    fontSize: 11,
    color: THEME.colors.textMuted,
  },
  prefsList: {
    marginTop: 6,
    gap: 10,
  },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prefLabel: {
    flex: 1,
    fontFamily: 'Exo2_500Medium',
    fontSize: 13.5,
    color: THEME.colors.textSecondary,
  },
});
