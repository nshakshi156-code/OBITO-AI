import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createOfflineCacheService } from '../../services/offline/offlineCacheService';
import { createOfflineSyncService } from '../../services/offline/offlineSyncService';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    async getItem(key: string) {
      return store.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      store.set(key, value);
    },
    async removeItem(key: string) {
      store.delete(key);
    },
  };
}

describe('OFFLINE SUPPORT Phase 22 Unit Tests', () => {
  it('caches and retrieves learning content offline', async () => {
    const storage = createMemoryStorage();
    const cache = createOfflineCacheService(storage);

    await cache.save('curriculum_math', {
      grade: 'Grade 10',
      chapters: ['Quadratic Equations', 'Trigonometry'],
    });

    const loaded = await cache.load<{ grade: string; chapters: string[] }>('curriculum_math');
    assert.ok(loaded);
    assert.equal(loaded!.data.grade, 'Grade 10');
    assert.equal(loaded!.data.chapters.length, 2);
  });

  it('prevents duplicate queued actions, handles sync failures/retries, and syncs on reconnection', async () => {
    const storage = createMemoryStorage();
    const sync = createOfflineSyncService(storage);

    const first = await sync.enqueue({
      idempotencyKey: 'mission:m-101',
      type: 'mission_complete',
      endpoint: '/missions/m-101/complete',
      method: 'POST',
      body: {},
    });
    assert.equal(first.queued, true);
    assert.equal(first.duplicate, false);

    const dup = await sync.enqueue({
      idempotencyKey: 'mission:m-101',
      type: 'mission_complete',
      endpoint: '/missions/m-101/complete',
      method: 'POST',
      body: {},
    });
    assert.equal(dup.queued, false);
    assert.equal(dup.duplicate, true);

    for (let i = 0; i < 3; i += 1) {
      await sync.syncPending(async () => {
        throw new Error('Network unreachable');
      });
    }
    const afterFailures = await sync.getQueue();
    assert.equal(afterFailures.length, 1);
    assert.equal(afterFailures[0].status, 'failed');
    assert.equal(afterFailures[0].attempts, 3);

    await sync.retryFailed();
    const syncedEndpoints: string[] = [];
    const result = await sync.syncPending(async (action) => {
      syncedEndpoints.push(action.endpoint);
    });
    assert.equal(result.syncedCount, 1);
    assert.equal(result.failedCount, 0);
    assert.equal(result.remainingCount, 0);
    assert.deepEqual(syncedEndpoints, ['/missions/m-101/complete']);
  });
});
