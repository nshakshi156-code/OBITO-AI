import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createKamuiOfflineEngine,
  OFFLINE_CONTENT_TYPES,
  ONLINE_ONLY_FEATURES,
  resolveOfflineProgressConflict,
} from '../../services/offline/kamuiOfflineEngine';
import type { ILocalKeyValueStorage } from '../../services/storage/localKvStorage';

function createMemoryKv(): ILocalKeyValueStorage {
  const map = new Map<string, string>();
  return {
    async getItem(key) { return map.get(key) ?? null; },
    async setItem(key, value) { map.set(key, value); },
    async removeItem(key) { map.delete(key); },
  };
}

describe('KAMUI OFFLINE LEARNING ENGINE Tests', () => {
  it('supports all 9 offline content types, persists across simulated restart, and isolates accounts', async () => {
    const kv = createMemoryKv();
    const engine = createKamuiOfflineEngine(kv);

    for (const type of OFFLINE_CONTENT_TYPES) {
      await engine.downloadItem(
        'student-alice',
        {
          id: `item-${type}`,
          type,
          title: `Offline ${type}`,
          subject: 'Physics',
          payload: JSON.stringify({ kind: type, content: 'Offline study data' }),
        },
        { isOnline: true, connectionType: 'wifi' }
      );
    }

    // Simulated app restart: new engine instance over same storage
    const restartedEngine = createKamuiOfflineEngine(kv);
    const aliceItems = await restartedEngine.listItems('student-alice');
    assert.equal(aliceItems.length, 9);

    // Account isolation: Bob sees zero items and cannot delete Alice's items
    const bobItems = await restartedEngine.listItems('student-bob');
    assert.equal(bobItems.length, 0);
    const bobDeleted = await restartedEngine.deleteItem('student-bob', 'item-lesson');
    assert.equal(bobDeleted, false);

    // Storage usage calculation
    const usage = await restartedEngine.getStorageUsage('student-alice');
    assert.equal(usage.totalItems, 9);
    assert.ok(usage.totalBytes > 0);
  });

  it('enforces airplane mode, Wi-Fi-only download preference, and storage quota limits', async () => {
    const kv = createMemoryKv();
    const engine = createKamuiOfflineEngine(kv);

    // Airplane mode blocks new downloads
    await assert.rejects(
      () => engine.downloadItem(
        'alice',
        { id: 'd1', type: 'lesson', title: 'L1', subject: 'Math', payload: 'data' },
        { isOnline: false, connectionType: 'none' }
      ),
      /offline/i
    );

    // Wi-Fi-only blocks cellular download
    await engine.updateSettings('alice', { wifiOnlyDownloads: true });
    await assert.rejects(
      () => engine.downloadItem(
        'alice',
        { id: 'd1', type: 'lesson', title: 'L1', subject: 'Math', payload: 'data' },
        { isOnline: true, connectionType: 'cellular' }
      ),
      /Wi-Fi-only/i
    );

    // Storage quota enforcement
    await engine.updateSettings('alice', { storageQuotaBytes: 10 });
    await assert.rejects(
      () => engine.downloadItem(
        'alice',
        { id: 'd2', type: 'book', title: 'Big Book', subject: 'Science', payload: 'This payload is definitely larger than 10 bytes' },
        { isOnline: true, connectionType: 'wifi' }
      ),
      /storage quota/i
    );
  });

  it('recovers interrupted downloads and resolves offline progress conflicts safely', async () => {
    const kv = createMemoryKv();
    const engine = createKamuiOfflineEngine(kv);

    const interrupted = await engine.downloadItem(
      'alice',
      { id: 'v1', type: 'visual_lesson', title: 'Optics', subject: 'Physics', payload: 'svg-data', simulateInterrupt: true },
      { isOnline: true, connectionType: 'wifi' }
    );
    assert.equal(interrupted.status, 'interrupted');
    assert.equal(interrupted.downloadPercent, 45);

    const resumed = await engine.resumeDownload('alice', 'v1', { isOnline: true, connectionType: 'wifi' });
    assert.equal(resumed.status, 'completed');
    assert.equal(resumed.downloadPercent, 100);

    // Conflict resolution preserves highest progress (monotonic)
    const merged = resolveOfflineProgressConflict(
      { progressPercent: 80, updatedAt: '2027-01-02T09:00:00Z', version: 2, payload: 'local-new' },
      { progressPercent: 45, updatedAt: '2027-01-02T08:00:00Z', version: 1, payload: 'remote-old' }
    );
    assert.equal(merged.progressPercent, 80);
    assert.equal(merged.version, 3);
    assert.equal(merged.payload, 'local-new');
  });

  it('queues offline progress and syncs cleanly on reconnection with honest online-only manifest', async () => {
    const kv = createMemoryKv();
    const engine = createKamuiOfflineEngine(kv);

    await engine.downloadItem(
      'alice',
      { id: 'n1', type: 'note', title: 'Wave Notes', subject: 'Physics', payload: 'v = f * lambda' },
      { isOnline: true, connectionType: 'wifi' }
    );
    await engine.recordOfflineProgress('alice', 'n1', 65);
    await engine.recordOfflineProgress('alice', 'n1', 65); // duplicate idempotency check
    const queue = await engine.getSyncQueue('alice');
    assert.equal(queue.length, 1);

    // While offline, sync does not discard queue
    const offlineSync = await engine.syncOnReconnect('alice', { isOnline: false, connectionType: 'none' }, async () => {});
    assert.equal(offlineSync.synced, 0);
    assert.equal(offlineSync.remaining, 1);

    // After reconnect, sync succeeds & empties queue
    let executed = 0;
    const onlineSync = await engine.syncOnReconnect('alice', { isOnline: true, connectionType: 'wifi' }, async () => {
      executed += 1;
    });
    assert.equal(executed, 1);
    assert.equal(onlineSync.synced, 1);
    assert.equal(onlineSync.remaining, 0);

    // Gemini strictly listed as online-only
    assert.ok(ONLINE_ONLY_FEATURES.some((f) => f.id === 'gemini_live_chat'));
  });
});
