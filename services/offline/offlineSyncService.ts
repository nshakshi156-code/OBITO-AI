import type { ILocalKeyValueStorage } from '@/services/storage/localKvStorage';

export type OfflineActionType =
  | 'curriculum_topic_complete'
  | 'mission_complete'
  | 'scroll_note_save'
  | 'library_progress'
  | 'quest_progress';

export type QueuedActionStatus = 'pending' | 'syncing' | 'failed';

export interface QueuedOfflineAction {
  id: string;
  idempotencyKey: string;
  type: OfflineActionType;
  endpoint: string;
  method: 'POST' | 'PUT' | 'PATCH';
  body: unknown;
  status: QueuedActionStatus;
  attempts: number;
  lastError?: string;
  createdAt: string;
}

export type SyncExecutor = (action: QueuedOfflineAction) => Promise<void>;

const QUEUE_KEY = 'obito_offline_sync_queue_v1';
const MAX_RETRIES = 3;

/**
 * Modular offline action queue & synchronization engine with idempotency deduplication
 * and bounded retry handling.
 */
export function createOfflineSyncService(storage: ILocalKeyValueStorage) {
  async function readQueue(): Promise<QueuedOfflineAction[]> {
    try {
      const raw = await storage.getItem(QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as QueuedOfflineAction[]) : [];
    } catch {
      return [];
    }
  }

  async function writeQueue(queue: QueuedOfflineAction[]): Promise<void> {
    await storage.setItem(QUEUE_KEY, JSON.stringify(queue));
  }

  return {
    async getQueue(): Promise<QueuedOfflineAction[]> {
      return readQueue();
    },

    async enqueue(input: {
      idempotencyKey: string;
      type: OfflineActionType;
      endpoint: string;
      method: 'POST' | 'PUT' | 'PATCH';
      body: unknown;
    }): Promise<{ queued: boolean; duplicate: boolean; queue: QueuedOfflineAction[] }> {
      const queue = await readQueue();
      if (queue.some((item) => item.idempotencyKey === input.idempotencyKey)) {
        return { queued: false, duplicate: true, queue };
      }

      const item: QueuedOfflineAction = {
        id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        idempotencyKey: input.idempotencyKey,
        type: input.type,
        endpoint: input.endpoint,
        method: input.method,
        body: input.body,
        status: 'pending',
        attempts: 0,
        createdAt: new Date().toISOString(),
      };
      const next = [...queue, item];
      await writeQueue(next);
      return { queued: true, duplicate: false, queue: next };
    },

    async syncPending(executor: SyncExecutor): Promise<{
      syncedCount: number;
      failedCount: number;
      remainingCount: number;
      queue: QueuedOfflineAction[];
    }> {
      const queue = await readQueue();
      if (queue.length === 0) {
        return { syncedCount: 0, failedCount: 0, remainingCount: 0, queue: [] };
      }

      const remaining: QueuedOfflineAction[] = [];
      let syncedCount = 0;
      let failedCount = 0;

      for (const item of queue) {
        if (item.status === 'failed' && item.attempts >= MAX_RETRIES) {
          remaining.push(item);
          continue;
        }

        try {
          await executor({ ...item, status: 'syncing' });
          syncedCount += 1;
        } catch (err) {
          const attempts = item.attempts + 1;
          const message = err instanceof Error ? err.message : 'Sync failed';
          const nextStatus: QueuedActionStatus = attempts >= MAX_RETRIES ? 'failed' : 'pending';
          if (nextStatus === 'failed') failedCount += 1;
          remaining.push({
            ...item,
            attempts,
            status: nextStatus,
            lastError: message,
          });
        }
      }

      await writeQueue(remaining);
      return {
        syncedCount,
        failedCount,
        remainingCount: remaining.length,
        queue: remaining,
      };
    },

    async retryFailed(): Promise<QueuedOfflineAction[]> {
      const queue = await readQueue();
      const reset = queue.map((item) =>
        item.status === 'failed' ? { ...item, status: 'pending' as const, attempts: 0 } : item
      );
      await writeQueue(reset);
      return reset;
    },

    async clearQueue(): Promise<void> {
      await writeQueue([]);
    },
  };
}
