import type { ILocalKeyValueStorage } from '@/services/storage/localKvStorage';

export const OFFLINE_CONTENT_TYPES = [
  'lesson',
  'note',
  'book',
  'ai_explanation',
  'quiz',
  'flashcard',
  'revision',
  'schedule',
  'visual_lesson',
] as const;

export type OfflineContentType = (typeof OFFLINE_CONTENT_TYPES)[number];

export type DownloadStatus = 'queued' | 'downloading' | 'completed' | 'interrupted' | 'failed';

export interface OfflineItemRecord {
  id: string;
  accountUid: string;
  type: OfflineContentType;
  title: string;
  subject: string;
  payload: string; // serialized JSON or markdown/text
  sizeBytes: number;
  status: DownloadStatus;
  progressPercent: number; // learning progress 0..100
  downloadPercent: number; // transfer progress 0..100
  version: number;
  updatedAt: string;
  lastError?: string;
}

export interface OfflineSettings {
  wifiOnlyDownloads: boolean;
  storageQuotaBytes: number;
  autoSyncOnReconnect: boolean;
  updatedAt: string;
}

export interface OfflineSyncMutation {
  id: string;
  idempotencyKey: string;
  accountUid: string;
  itemId: string;
  type: 'progress_update' | 'item_save' | 'item_delete';
  payload: unknown;
  attempts: number;
  status: 'pending' | 'failed';
  lastError?: string;
  createdAt: string;
}

export interface NetworkState {
  isOnline: boolean;
  connectionType: 'wifi' | 'cellular' | 'none' | 'unknown';
}

export const ONLINE_ONLY_FEATURES = [
  { id: 'gemini_live_chat', label: 'Live Gemini AI Tutoring', reason: 'Requires internet connection to reach Gemini API servers.' },
  { id: 'ai_visual_generation', label: 'New AI Visual Lesson Generation', reason: 'Generating fresh explanations via Gemini requires internet.' },
  { id: 'akatsuki_live_feed', label: 'Akatsuki Community Feed & Challenges', reason: 'Real-time community posts, invites, and moderation require internet.' },
  { id: 'cloud_moderation', label: 'AI-Assisted Safety Moderation', reason: 'Owner review queue and live Gemini safety enrichment require internet.' },
] as const;

const DEFAULT_QUOTA_BYTES = 100 * 1024 * 1024; // 100 MB
const MAX_SYNC_RETRIES = 3;

function safeAccountScope(accountUid: string): string {
  const cleaned = accountUid.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!cleaned) throw new Error('Account UID is required for isolated offline storage.');
  return cleaned;
}

function byteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else bytes += 3;
  }
  return bytes;
}

/**
 * Resolves offline vs. server learning progress conflicts deterministically:
 * - Preserves the highest completed learning progress percentage (monotonic)
 * - Uses the newer timestamp when choosing payload text/metadata
 */
export function resolveOfflineProgressConflict(
  local: Pick<OfflineItemRecord, 'progressPercent' | 'updatedAt' | 'version' | 'payload'>,
  remote: Pick<OfflineItemRecord, 'progressPercent' | 'updatedAt' | 'version' | 'payload'>
): { progressPercent: number; payload: string; version: number; winner: 'local' | 'remote' | 'merged' } {
  const maxProgress = Math.max(local.progressPercent, remote.progressPercent);
  const localTime = Date.parse(local.updatedAt) || 0;
  const remoteTime = Date.parse(remote.updatedAt) || 0;
  const winner: 'local' | 'remote' | 'merged' =
    local.progressPercent !== remote.progressPercent && localTime !== remoteTime
      ? 'merged'
      : localTime >= remoteTime
        ? 'local'
        : 'remote';
  return {
    progressPercent: maxProgress,
    payload: localTime >= remoteTime ? local.payload : remote.payload,
    version: Math.max(local.version, remote.version) + 1,
    winner,
  };
}

/**
 * SQLite-ready account-isolated Offline Learning Engine.
 * Uses the existing ILocalKeyValueStorage adapter (AsyncStorage on native,
 * localStorage on web, or in-memory test store) with strict per-account keys.
 */
export function createKamuiOfflineEngine(storage: ILocalKeyValueStorage) {
  const itemsKey = (uid: string) => `kamui_offline_v2:${safeAccountScope(uid)}:items`;
  const settingsKey = (uid: string) => `kamui_offline_v2:${safeAccountScope(uid)}:settings`;
  const queueKey = (uid: string) => `kamui_offline_v2:${safeAccountScope(uid)}:sync_queue`;

  async function readJson<T>(key: string, fallback: T): Promise<T> {
    try {
      const raw = await storage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  async function writeJson<T>(key: string, value: T): Promise<void> {
    await storage.setItem(key, JSON.stringify(value));
  }

  async function getSettings(accountUid: string): Promise<OfflineSettings> {
    const fallback: OfflineSettings = {
      wifiOnlyDownloads: true,
      storageQuotaBytes: DEFAULT_QUOTA_BYTES,
      autoSyncOnReconnect: true,
      updatedAt: new Date().toISOString(),
    };
    return readJson<OfflineSettings>(settingsKey(accountUid), fallback);
  }

  async function updateSettings(
    accountUid: string,
    patch: Partial<Omit<OfflineSettings, 'updatedAt'>>
  ): Promise<OfflineSettings> {
    const current = await getSettings(accountUid);
    const next: OfflineSettings = {
      ...current,
      ...(typeof patch.wifiOnlyDownloads === 'boolean' ? { wifiOnlyDownloads: patch.wifiOnlyDownloads } : {}),
      ...(typeof patch.autoSyncOnReconnect === 'boolean' ? { autoSyncOnReconnect: patch.autoSyncOnReconnect } : {}),
      ...(typeof patch.storageQuotaBytes === 'number' && patch.storageQuotaBytes > 0
        ? { storageQuotaBytes: Math.floor(patch.storageQuotaBytes) }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    await writeJson(settingsKey(accountUid), next);
    return next;
  }

  async function listItems(accountUid: string, typeFilter?: OfflineContentType): Promise<OfflineItemRecord[]> {
    const all = await readJson<OfflineItemRecord[]>(itemsKey(accountUid), []);
    const scoped = all.filter((item) => item.accountUid === accountUid);
    return typeFilter ? scoped.filter((item) => item.type === typeFilter) : scoped;
  }

  async function getStorageUsage(accountUid: string) {
    const [items, settings] = await Promise.all([listItems(accountUid), getSettings(accountUid)]);
    const byType: Record<string, { count: number; bytes: number }> = {};
    let totalBytes = 0;
    for (const item of items) {
      totalBytes += item.sizeBytes;
      byType[item.type] ??= { count: 0, bytes: 0 };
      byType[item.type].count += 1;
      byType[item.type].bytes += item.sizeBytes;
    }
    return {
      accountUid,
      totalItems: items.length,
      totalBytes,
      quotaBytes: settings.storageQuotaBytes,
      usedPercent: settings.storageQuotaBytes > 0 ? Math.min(100, Math.round((totalBytes / settings.storageQuotaBytes) * 100)) : 0,
      byType,
    };
  }

  async function downloadItem(
    accountUid: string,
    input: {
      id: string;
      type: OfflineContentType;
      title: string;
      subject: string;
      payload: string;
      simulateInterrupt?: boolean;
    },
    network: NetworkState
  ): Promise<OfflineItemRecord> {
    if (!network.isOnline) {
      throw new Error('Cannot download new content while offline. Connect to internet first.');
    }
    const settings = await getSettings(accountUid);
    if (settings.wifiOnlyDownloads && network.connectionType === 'cellular') {
      throw new Error('Wi-Fi-only download preference is enabled. Switch to Wi-Fi or disable the restriction.');
    }

    const sizeBytes = byteLength(input.payload);
    const existing = await listItems(accountUid);
    const withoutSame = existing.filter((i) => i.id !== input.id);
    const usedBytes = withoutSame.reduce((sum, i) => sum + i.sizeBytes, 0);
    if (usedBytes + sizeBytes > settings.storageQuotaBytes) {
      throw new Error('Insufficient offline storage quota. Delete unused downloads to free space.');
    }

    const prev = existing.find((i) => i.id === input.id);
    const record: OfflineItemRecord = {
      id: input.id,
      accountUid,
      type: input.type,
      title: input.title.trim().slice(0, 120),
      subject: input.subject.trim().slice(0, 60),
      payload: input.payload,
      sizeBytes,
      status: input.simulateInterrupt ? 'interrupted' : 'completed',
      progressPercent: prev?.progressPercent ?? 0,
      downloadPercent: input.simulateInterrupt ? 45 : 100,
      version: (prev?.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
      ...(input.simulateInterrupt ? { lastError: 'Download interrupted before completion.' } : {}),
    };

    await writeJson(itemsKey(accountUid), [record, ...withoutSame]);
    return record;
  }

  async function resumeDownload(
    accountUid: string,
    itemId: string,
    network: NetworkState
  ): Promise<OfflineItemRecord> {
    if (!network.isOnline) {
      throw new Error('Cannot resume download while offline.');
    }
    const settings = await getSettings(accountUid);
    if (settings.wifiOnlyDownloads && network.connectionType === 'cellular') {
      throw new Error('Wi-Fi-only download preference is enabled.');
    }
    const items = await listItems(accountUid);
    const target = items.find((i) => i.id === itemId);
    if (!target) throw new Error('Offline item not found.');
    const updated: OfflineItemRecord = {
      ...target,
      status: 'completed',
      downloadPercent: 100,
      lastError: undefined,
      updatedAt: new Date().toISOString(),
    };
    await writeJson(
      itemsKey(accountUid),
      items.map((i) => (i.id === itemId ? updated : i))
    );
    return updated;
  }

  async function deleteItem(accountUid: string, itemId: string): Promise<boolean> {
    const items = await listItems(accountUid);
    const next = items.filter((i) => i.id !== itemId);
    if (next.length === items.length) return false;
    await writeJson(itemsKey(accountUid), next);
    return true;
  }

  async function clearAccountOfflineData(accountUid: string): Promise<void> {
    await storage.removeItem(itemsKey(accountUid));
    await storage.removeItem(queueKey(accountUid));
  }

  async function recordOfflineProgress(
    accountUid: string,
    itemId: string,
    progressPercent: number
  ): Promise<OfflineItemRecord> {
    const clamped = Math.max(0, Math.min(100, Math.round(progressPercent)));
    const items = await listItems(accountUid);
    const target = items.find((i) => i.id === itemId);
    if (!target) throw new Error('Offline item not found for this account.');
    const now = new Date().toISOString();
    const updated: OfflineItemRecord = {
      ...target,
      progressPercent: Math.max(target.progressPercent, clamped),
      version: target.version + 1,
      updatedAt: now,
    };
    await writeJson(
      itemsKey(accountUid),
      items.map((i) => (i.id === itemId ? updated : i))
    );

    // Enqueue idempotent sync mutation
    const queue = await readJson<OfflineSyncMutation[]>(queueKey(accountUid), []);
    const idem = `progress:${accountUid}:${itemId}:${updated.progressPercent}`;
    if (!queue.some((q) => q.idempotencyKey === idem)) {
      queue.push({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        idempotencyKey: idem,
        accountUid,
        itemId,
        type: 'progress_update',
        payload: { progressPercent: updated.progressPercent, version: updated.version, updatedAt: now },
        attempts: 0,
        status: 'pending',
        createdAt: now,
      });
      await writeJson(queueKey(accountUid), queue);
    }
    return updated;
  }

  async function getSyncQueue(accountUid: string): Promise<OfflineSyncMutation[]> {
    return readJson<OfflineSyncMutation[]>(queueKey(accountUid), []);
  }

  async function syncOnReconnect(
    accountUid: string,
    network: NetworkState,
    executor: (mutation: OfflineSyncMutation) => Promise<void>
  ): Promise<{ synced: number; failed: number; remaining: number }> {
    if (!network.isOnline) {
      const q = await getSyncQueue(accountUid);
      return { synced: 0, failed: 0, remaining: q.length };
    }
    const queue = await getSyncQueue(accountUid);
    const remaining: OfflineSyncMutation[] = [];
    let synced = 0;
    let failed = 0;

    for (const mut of queue) {
      if (mut.accountUid !== accountUid) continue;
      if (mut.status === 'failed' && mut.attempts >= MAX_SYNC_RETRIES) {
        remaining.push(mut);
        continue;
      }
      try {
        await executor(mut);
        synced += 1;
      } catch (err) {
        const attempts = mut.attempts + 1;
        const status = attempts >= MAX_SYNC_RETRIES ? 'failed' : 'pending';
        if (status === 'failed') failed += 1;
        remaining.push({
          ...mut,
          attempts,
          status,
          lastError: err instanceof Error ? err.message : 'Sync failed',
        });
      }
    }

    await writeJson(queueKey(accountUid), remaining);
    return { synced, failed, remaining: remaining.length };
  }

  return {
    getSettings,
    updateSettings,
    listItems,
    getStorageUsage,
    downloadItem,
    resumeDownload,
    deleteItem,
    clearAccountOfflineData,
    recordOfflineProgress,
    getSyncQueue,
    syncOnReconnect,
  };
}
