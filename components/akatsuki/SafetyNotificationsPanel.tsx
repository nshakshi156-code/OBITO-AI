import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { GlassCard, GlowingCard } from '@/components/cards';
import { EmptyState, ErrorMessage, PrimaryButton, SecondaryButton, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  akatsukiSafetyService,
  type AgeTier,
  type AgeTierPolicy,
  type AkatsukiP7Notification,
  type AkatsukiP7Preferences,
  type ModerationAppeal,
  type SafetyScanResult,
} from '@/services/api/akatsukiSafetyService';

export function SafetyNotificationsPanel() {
  const [notifications, setNotifications] = useState<AkatsukiP7Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnread, setFilterUnread] = useState(false);
  const [prefs, setPrefs] = useState<AkatsukiP7Preferences | null>(null);
  const [agePolicies, setAgePolicies] = useState<Record<AgeTier, AgeTierPolicy> | null>(null);
  const [blockedAliases, setBlockedAliases] = useState<string[]>([]);
  const [mutedAliases, setMutedAliases] = useState<string[]>([]);
  const [appeals, setAppeals] = useState<ModerationAppeal[]>([]);

  const [safetyTarget, setSafetyTarget] = useState('');
  const [scanText, setScanText] = useState('');
  const [scanResult, setScanResult] = useState<SafetyScanResult | null>(null);
  const [appealQueueId, setAppealQueueId] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3000);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      setErrorText(null);
      const [notifRes, prefRes, ctrlRes, appealRes] = await Promise.all([
        akatsukiSafetyService.getNotifications({ unreadOnly: filterUnread }),
        akatsukiSafetyService.getPreferences(),
        akatsukiSafetyService.getControls(),
        akatsukiSafetyService.getAppeals(),
      ]);
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unreadCount);
      setPrefs(prefRes.preferences);
      setAgePolicies(prefRes.agePolicies);
      setBlockedAliases(ctrlRes.controls.blockedAliases);
      setMutedAliases(ctrlRes.controls.mutedAliases);
      setAppeals(appealRes.appeals);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to load notification & safety centre.');
    }
  }, [filterUnread]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [notifRes, prefRes, ctrlRes, appealRes] = await Promise.all([
          akatsukiSafetyService.getNotifications({ unreadOnly: filterUnread }),
          akatsukiSafetyService.getPreferences(),
          akatsukiSafetyService.getControls(),
          akatsukiSafetyService.getAppeals(),
        ]);
        if (!active) return;
        setNotifications(notifRes.notifications);
        setUnreadCount(notifRes.unreadCount);
        setPrefs(prefRes.preferences);
        setAgePolicies(prefRes.agePolicies);
        setBlockedAliases(ctrlRes.controls.blockedAliases);
        setMutedAliases(ctrlRes.controls.mutedAliases);
        setAppeals(appealRes.appeals);
      } catch (err) {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load notification & safety centre.');
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [filterUnread]);

  const togglePref = async (key: keyof AkatsukiP7Preferences, value: boolean | AgeTier) => {
    if (!prefs) return;
    const res = await akatsukiSafetyService.updatePreferences({ [key]: value });
    setPrefs(res.preferences);
    flash('Preferences saved.');
  };

  return (
    <View style={styles.root}>
      {toast ? (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={15} color="#fff" />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
      {errorText ? <ErrorMessage message={errorText} /> : null}

      {/* Notification Centre */}
      <GlowingCard variant="crimson" style={styles.card}>
        <View style={styles.headerRow}>
          <SectionTitle title={`Notification Centre (${unreadCount} unread)`} />
        </View>
        <View style={styles.chipRow}>
          <Pressable
            onPress={() => setFilterUnread((v) => !v)}
            style={[styles.chip, filterUnread && styles.chipActive]}>
            <Text style={styles.chipText}>{filterUnread ? 'Unread Only' : 'Show All'}</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              await akatsukiSafetyService.markAllRead();
              flash('All notifications marked read.');
              await refreshAll();
            }}
            style={styles.chip}>
            <Text style={styles.chipText}>Mark All Read</Text>
          </Pressable>
        </View>

        {notifications.length === 0 ? (
          <EmptyState
            title="All caught up"
            description="Friend requests, collaboration invites, study announcements, exam reminders, and milestone updates appear here."
          />
        ) : (
          notifications.map((n) => (
            <View key={n.id} style={[styles.notifItem, !n.read && styles.notifUnread]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.notifTitle}>{n.title}</Text>
                <Text style={styles.notifBody}>{n.message}</Text>
                <Text style={styles.meta}>
                  {n.type.replace(/_/g, ' ')}
                  {n.suppressedByQuietHours ? ' · Quiet Hours' : ''}
                  {n.pushQueued ? ' · Push Queued' : ''}
                </Text>
              </View>
              <View style={styles.notifActions}>
                {!n.read ? (
                  <Pressable onPress={async () => { await akatsukiSafetyService.markRead(n.id); await refreshAll(); }}>
                    <Ionicons name="checkmark-done-outline" size={18} color="#34D399" />
                  </Pressable>
                ) : null}
                <Pressable onPress={async () => { await akatsukiSafetyService.deleteNotification(n.id); await refreshAll(); }}>
                  <Ionicons name="trash-outline" size={18} color="#F87171" />
                </Pressable>
              </View>
            </View>
          ))
        )}
      </GlowingCard>

      {/* Preferences, Quiet Hours & Age Safety Tier */}
      {prefs ? (
        <GlassCard style={styles.card}>
          <SectionTitle title="Preferences & Quiet Hours" />
          {(
            [
              ['friendRequests', 'Friend & Collaboration Requests'],
              ['groupAnnouncements', 'Study Group Announcements'],
              ['assignmentReminders', 'Assignment Reminders'],
              ['examReminders', 'Examination Reminders'],
              ['projectMilestones', 'Project Milestone Alerts'],
              ['moderationDecisions', 'Moderation & Appeal Updates'],
              ['quietHoursEnabled', `Quiet Hours (${prefs.quietStartHour}:00 – ${prefs.quietEndHour}:00)`],
              ['pushEnabled', 'Android Push Ready (requires native FCM build)'],
            ] as const
          ).map(([key, label]) => (
            <View key={key} style={styles.switchRow}>
              <Text style={styles.label}>{label}</Text>
              <Switch
                value={Boolean(prefs[key])}
                onValueChange={(v) => void togglePref(key, v)}
                trackColor={{ true: '#C81E3A', false: '#334155' }}
              />
            </View>
          ))}

          <Text style={styles.subHeading}>Age-Appropriate Safety Tier</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(['junior', 'teen', 'adult_student'] as AgeTier[]).map((tier) => (
              <Pressable
                key={tier}
                onPress={() => void togglePref('ageTier', tier)}
                style={[styles.chip, prefs.ageTier === tier && styles.chipActive]}>
                <Text style={styles.chipText}>{agePolicies?.[tier]?.label ?? tier}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {agePolicies?.[prefs.ageTier] ? (
            <Text style={styles.meta}>{agePolicies[prefs.ageTier].summary}</Text>
          ) : null}
        </GlassCard>
      ) : null}

      {/* AI-Assisted Safety Pre-Check */}
      <GlassCard style={styles.card}>
        <SectionTitle title="AI-Assisted Safety Check" />
        <TextInput
          value={scanText}
          onChangeText={setScanText}
          placeholder="Check a draft post for bullying, spam, harassment, or PII..."
          placeholderTextColor={THEME.colors.textMuted}
          style={[styles.input, { minHeight: 68 }]}
          multiline
        />
        <SecondaryButton
          title="Scan Message"
          onPress={async () => {
            if (!scanText.trim()) return;
            const res = await akatsukiSafetyService.scanContent(scanText.trim(), false);
            setScanResult(res);
          }}
        />
        {scanResult ? (
          <View style={styles.scanBox}>
            <Text style={[styles.notifTitle, { color: scanResult.safe ? '#34D399' : '#F87171' }]}>
              {scanResult.safe ? 'SAFE' : `FLAGGED · ${scanResult.severity.toUpperCase()}`}
            </Text>
            <Text style={styles.notifBody}>{scanResult.aiSummary}</Text>
            <Text style={styles.meta}>{scanResult.aiDisclaimer}</Text>
          </View>
        ) : null}
      </GlassCard>

      {/* Block & Mute Controls */}
      <GlassCard style={styles.card}>
        <SectionTitle title="Block & Mute Controls" />
        <TextInput
          value={safetyTarget}
          onChangeText={setSafetyTarget}
          placeholder="Enter community alias (e.g. Shinobi-1A2B)"
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.input}
        />
        <View style={styles.chipRow}>
          <Pressable
            style={styles.chip}
            onPress={async () => {
              if (!safetyTarget.trim()) return;
              await akatsukiSafetyService.updateControls('mute', safetyTarget.trim());
              setSafetyTarget('');
              await refreshAll();
            }}>
            <Text style={styles.chipText}>Mute</Text>
          </Pressable>
          <Pressable
            style={[styles.chip, { backgroundColor: '#7F1D1D' }]}
            onPress={async () => {
              if (!safetyTarget.trim()) return;
              await akatsukiSafetyService.updateControls('block', safetyTarget.trim());
              setSafetyTarget('');
              await refreshAll();
            }}>
            <Text style={styles.chipText}>Block</Text>
          </Pressable>
        </View>
        <Text style={styles.meta}>Muted: {mutedAliases.length ? mutedAliases.join(', ') : 'None'}</Text>
        <Text style={styles.meta}>Blocked: {blockedAliases.length ? blockedAliases.join(', ') : 'None'}</Text>
      </GlassCard>

      {/* Moderation Appeals */}
      <GlassCard style={styles.card}>
        <SectionTitle title="Moderation Appeals" />
        <TextInput
          value={appealQueueId}
          onChangeText={setAppealQueueId}
          placeholder="Decision / Report ID"
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.input}
        />
        <TextInput
          value={appealReason}
          onChangeText={setAppealReason}
          placeholder="Explain why this decision should be re-reviewed by a human moderator..."
          placeholderTextColor={THEME.colors.textMuted}
          style={[styles.input, { minHeight: 60 }]}
          multiline
        />
        <PrimaryButton
          title="Submit Appeal"
          onPress={async () => {
            try {
              await akatsukiSafetyService.submitAppeal(appealQueueId.trim(), appealReason.trim());
              setAppealQueueId('');
              setAppealReason('');
              flash('Appeal submitted for human review.');
              await refreshAll();
            } catch (err) {
              setErrorText(err instanceof Error ? err.message : 'Appeal submission failed.');
            }
          }}
        />
        {appeals.map((a) => (
          <View key={a.id} style={styles.notifItem}>
            <Text style={styles.notifTitle}>{a.status.toUpperCase()} · {a.queueItemId.slice(0, 8)}</Text>
            <Text style={styles.notifBody}>{a.reason}</Text>
          </View>
        ))}
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12, marginTop: 12 },
  card: { padding: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: 'rgba(30,32,48,0.88)', borderWidth: 1, borderColor: 'rgba(255,59,92,0.25)' },
  chipActive: { backgroundColor: '#C81E3A', borderColor: '#FF3B5C' },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: 10, backgroundColor: '#059669' },
  toastText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  notifItem: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.03)', marginBottom: 8 },
  notifUnread: { borderLeftWidth: 3, borderLeftColor: '#FF3B5C', backgroundColor: 'rgba(200,30,58,0.08)' },
  notifTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  notifBody: { color: THEME.colors.textSecondary, fontSize: 12, marginTop: 2 },
  notifActions: { flexDirection: 'row', gap: 10 },
  meta: { color: THEME.colors.textMuted, fontSize: 11, marginTop: 3 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  label: { color: THEME.colors.textSecondary, fontSize: 13, flex: 1, paddingRight: 8 },
  subHeading: { color: '#FF6B84', fontSize: 13, fontWeight: '700', marginTop: 10 },
  input: { backgroundColor: 'rgba(9,10,18,0.85)', borderWidth: 1, borderColor: 'rgba(148,163,184,0.22)', borderRadius: 10, color: '#fff', paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, marginBottom: 8 },
  scanBox: { marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: 'rgba(9,10,18,0.75)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.3)' },
});
