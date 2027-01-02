import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { GlassCard, GlowingCard } from '@/components/cards';
import { EmptyState, ProgressBar, SecondaryButton, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  createKamuiOfflineEngine,
  OFFLINE_CONTENT_TYPES,
  ONLINE_ONLY_FEATURES,
  type OfflineContentType,
  type OfflineItemRecord,
  type OfflineSettings,
} from '@/services/offline/kamuiOfflineEngine';
import { localKvStorage } from '@/services/storage/localKvStorage';
import { useAppStore } from '@/stores/useAppStore';
import { useOfflineStore } from '@/stores/useOfflineStore';

const TYPE_LABELS: Record<OfflineContentType, string> = {
  lesson: 'Lesson',
  note: 'Note',
  book: 'Book',
  ai_explanation: 'AI Saved',
  quiz: 'Quiz',
  flashcard: 'Flashcard',
  revision: 'Revision',
  schedule: 'Schedule',
  visual_lesson: 'Visual',
};

function formatKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function KamuiOfflineManagerPanel() {
  const student = useAppStore((s) => s.student);
  const savedExplanations = useAppStore((s) => s.savedExplanations);
  const isOnline = useOfflineStore((s) => s.isOnline);
  const engine = useMemo(() => createKamuiOfflineEngine(localKvStorage), []);
  const accountUid = student?.username || student?.displayName || 'local-student';

  const [items, setItems] = useState<OfflineItemRecord[]>([]);
  const [settings, setSettings] = useState<OfflineSettings | null>(null);
  const [usedBytes, setUsedBytes] = useState(0);
  const [quotaBytes, setQuotaBytes] = useState(100 * 1024 * 1024);
  const [queueCount, setQueueCount] = useState(0);
  const [filterType, setFilterType] = useState<'all' | OfflineContentType>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const flash = useCallback((msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg((cur) => (cur === msg ? null : cur)), 3000);
  }, []);

  const refresh = useCallback(async () => {
    const [list, prefs, usage, queue] = await Promise.all([
      engine.listItems(accountUid, filterType === 'all' ? undefined : filterType),
      engine.getSettings(accountUid),
      engine.getStorageUsage(accountUid),
      engine.getSyncQueue(accountUid),
    ]);
    setItems(list);
    setSettings(prefs);
    setUsedBytes(usage.totalBytes);
    setQuotaBytes(usage.quotaBytes);
    setQueueCount(queue.length);
  }, [engine, accountUid, filterType]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [list, prefs, usage, queue] = await Promise.all([
        engine.listItems(accountUid, filterType === 'all' ? undefined : filterType),
        engine.getSettings(accountUid),
        engine.getStorageUsage(accountUid),
        engine.getSyncQueue(accountUid),
      ]);
      if (!active) return;
      setItems(list);
      setSettings(prefs);
      setUsedBytes(usage.totalBytes);
      setQuotaBytes(usage.quotaBytes);
      setQueueCount(queue.length);
    };
    void load();
    return () => {
      active = false;
    };
  }, [engine, accountUid, filterType]);

  const handleSaveCurrentAiExplanations = async () => {
    if (!isOnline) {
      flash('Connect to internet to pull new cloud items; already-saved items remain readable.');
      return;
    }
    const latest = savedExplanations.slice(0, 3);
    if (latest.length === 0) {
      flash('No saved Sharingan AI explanations yet — save one from Sharingan AI first.');
      return;
    }
    try {
      for (const exp of latest) {
        await engine.downloadItem(
          accountUid,
          {
            id: `ai-${exp.id}`,
            type: 'ai_explanation',
            title: exp.title,
            subject: exp.mode,
            payload: JSON.stringify(exp),
          },
          { isOnline: true, connectionType: 'wifi' }
        );
      }
      flash(`Cached ${latest.length} AI explanation(s) for offline revision.`);
      await refresh();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  return (
    <View style={styles.root}>
      {/* Connectivity + Online-Only Notice */}
      <GlowingCard variant={isOnline ? 'purple' : 'crimson'} style={styles.card}>
        <View style={styles.rowBetween}>
          <SectionTitle title="Kamui Offline Engine" />
          <View style={[styles.statusBadge, { backgroundColor: isOnline ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.22)' }]}>
            <Ionicons name={isOnline ? 'wifi' : 'cloud-offline-outline'} size={14} color={isOnline ? '#34D399' : '#FCD34D'} />
            <Text style={[styles.badgeText, { color: isOnline ? '#34D399' : '#FCD34D' }]}>
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </Text>
          </View>
        </View>
        <Text style={styles.meta}>
          Account-isolated storage ({accountUid.slice(0, 14)}…). Used {formatKb(usedBytes)} of {formatKb(quotaBytes)}.
        </Text>
        <View style={{ marginTop: 8 }}>
          <ProgressBar progress={quotaBytes > 0 ? Math.min(1, usedBytes / quotaBytes) : 0} />
        </View>

        {settings ? (
          <View style={styles.switchRow}>
            <Text style={styles.label}>Wi-Fi-Only Downloads</Text>
            <Switch
              value={settings.wifiOnlyDownloads}
              onValueChange={async (v) => {
                await engine.updateSettings(accountUid, { wifiOnlyDownloads: v });
                await refresh();
              }}
              trackColor={{ true: '#10B981', false: '#334155' }}
            />
          </View>
        ) : null}

        <View style={styles.actionRow}>
          <Pressable style={styles.btnPrimary} onPress={() => void handleSaveCurrentAiExplanations()}>
            <Ionicons name="download-outline" size={14} color="#fff" />
            <Text style={styles.btnText}>Cache Saved AI</Text>
          </Pressable>
          <Pressable
            style={styles.btnSecondary}
            onPress={async () => {
              await engine.clearAccountOfflineData(accountUid);
              flash('Cleared your account offline cache.');
              await refresh();
            }}>
            <Text style={styles.btnText}>Clear All</Text>
          </Pressable>
        </View>

        {queueCount > 0 ? (
          <Text style={styles.queueText}>
            {queueCount} offline progress update(s) queued to sync automatically on reconnect.
          </Text>
        ) : null}
        {statusMsg ? <Text style={styles.statusMsg}>{statusMsg}</Text> : null}
      </GlowingCard>

      {/* Downloaded Items */}
      <GlassCard style={styles.card}>
        <SectionTitle title={`Offline Library (${items.length})`} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable style={[styles.chip, filterType === 'all' && styles.chipActive]} onPress={() => setFilterType('all')}>
            <Text style={styles.chipText}>All</Text>
          </Pressable>
          {OFFLINE_CONTENT_TYPES.map((t) => (
            <Pressable key={t} style={[styles.chip, filterType === t && styles.chipActive]} onPress={() => setFilterType(t)}>
              <Text style={styles.chipText}>{TYPE_LABELS[t]}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {items.length === 0 ? (
          <EmptyState
            title="No offline items cached"
            description="Cache saved AI explanations, notes, lessons, quizzes, flashcards, or visual lessons to study without internet."
          />
        ) : (
          items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.meta}>
                  {TYPE_LABELS[item.type]} · {formatKb(item.sizeBytes)} · {item.status.toUpperCase()} · {item.progressPercent}% done
                </Text>
              </View>
              {item.status === 'interrupted' ? (
                <Pressable
                  style={styles.resumeBtn}
                  onPress={async () => {
                    try {
                      await engine.resumeDownload(accountUid, item.id, { isOnline, connectionType: 'wifi' });
                      flash('Download resumed and completed!');
                      await refresh();
                    } catch (err) {
                      flash(err instanceof Error ? err.message : 'Resume failed.');
                    }
                  }}>
                  <Ionicons name="refresh" size={14} color="#fff" />
                </Pressable>
              ) : null}
              <Pressable
                onPress={async () => {
                  await engine.deleteItem(accountUid, item.id);
                  await refresh();
                }}>
                <Ionicons name="trash-outline" size={18} color="#F87171" />
              </Pressable>
            </View>
          ))
        )}
      </GlassCard>

      {/* Honest Online-Only Feature Registry */}
      <GlassCard style={styles.card}>
        <SectionTitle title="Online-Only Features" />
        <Text style={styles.meta}>Live AI and cloud community services always require internet:</Text>
        {ONLINE_ONLY_FEATURES.map((f) => (
          <View key={f.id} style={styles.onlineRow}>
            <Ionicons name="globe-outline" size={14} color="#A78BFA" />
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{f.label}</Text>
              <Text style={styles.meta}>{f.reason}</Text>
            </View>
          </View>
        ))}
        <SecondaryButton title="Refresh Storage Stats" onPress={() => void refresh()} />
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12, marginBottom: 14 },
  card: { padding: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  meta: { color: THEME.colors.textMuted, fontSize: 12, marginTop: 2 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  label: { color: THEME.colors.textSecondary, fontSize: 13 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btnPrimary: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#5B21B6', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  btnSecondary: { backgroundColor: 'rgba(51,65,85,0.85)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  btnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  queueText: { color: '#FCD34D', fontSize: 11.5, marginTop: 8 },
  statusMsg: { color: '#34D399', fontSize: 12, marginTop: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: 'rgba(30,32,48,0.85)' },
  chipActive: { backgroundColor: '#C81E3A' },
  chipText: { color: '#fff', fontSize: 11.5, fontWeight: '600' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(148,163,184,0.18)' },
  itemTitle: { color: '#fff', fontSize: 13, fontWeight: '600' },
  resumeBtn: { backgroundColor: '#059669', padding: 6, borderRadius: 8 },
  onlineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 8 },
});
