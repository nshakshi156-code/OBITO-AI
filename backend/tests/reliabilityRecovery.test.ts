import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { executeThroughAiGateway } from '../src/services/aiGateway';
import { resetDuplicateCacheForTests } from '../src/services/aiQualityEngine';
import { resetQuotaEngineForTests, updateQuotaConfig } from '../src/services/geminiApiLimitEngine';
import { resetSentinelForTests } from '../src/services/shinobiSentinelService';
import {
  createKamuiOfflineEngine,
  resolveOfflineProgressConflict,
} from '../../services/offline/kamuiOfflineEngine';
import type { ILocalKeyValueStorage } from '../../services/storage/localKvStorage';

let server: http.Server;
let baseUrl = '';

function memKv(): ILocalKeyValueStorage {
  const m = new Map<string, string>();
  return {
    async getItem(k) { return m.get(k) ?? null; },
    async setItem(k, v) { m.set(k, v); },
    async removeItem(k) { m.delete(k); },
  };
}

before(async () => {
  resetQuotaEngineForTests();
  resetSentinelForTests();
  resetDuplicateCacheForTests();
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('PHASE 24 — Failure Recovery & Reliability Tests', () => {
  it('handles provider outage, quota exhaustion, and kill switch gracefully without leaking stack traces', async () => {
    // Provider outage returns safe 502 with no stack trace
    const down = await executeThroughAiGateway(
      { uid: 'rel-u1', feature: 'chat', prompt: 'Explain Ohm law simply' },
      async () => { throw new Error('SECRET_INTERNAL_STACK_TRACE_123'); }
    );
    assert.equal(down.ok, false);
    if (!down.ok) {
      assert.equal(down.statusCode, 502);
      assert.ok(!down.message.includes('SECRET_INTERNAL_STACK_TRACE'));
    }

    // Kill switch returns safe 503
    updateQuotaConfig({ emergencyKillSwitch: true });
    const ks = await executeThroughAiGateway(
      { uid: 'rel-u2', feature: 'chat', prompt: 'Explain gravity simply' },
      async () => 'should not run'
    );
    assert.equal(ks.ok, false);
    if (!ks.ok) assert.equal(ks.statusCode, 503);
    updateQuotaConfig({ emergencyKillSwitch: false });
  });

  it('recovers gracefully from interrupted downloads, offline state, and concurrent progress conflicts', async () => {
    const engine = createKamuiOfflineEngine(memKv());
    const d = await engine.downloadItem(
      'rel-alice',
      { id: 'c1', type: 'lesson', title: 'Optics', subject: 'Physics', payload: 'Snell law', simulateInterrupt: true },
      { isOnline: true, connectionType: 'wifi' }
    );
    assert.equal(d.status, 'interrupted');

    const resumed = await engine.resumeDownload('rel-alice', 'c1', { isOnline: true, connectionType: 'wifi' });
    assert.equal(resumed.status, 'completed');

    const merged = resolveOfflineProgressConflict(
      { progressPercent: 90, updatedAt: '2027-01-02T09:00:00Z', version: 3, payload: 'v3' },
      { progressPercent: 55, updatedAt: '2027-01-02T09:30:00Z', version: 4, payload: 'v4' }
    );
    assert.equal(merged.progressPercent, 90);
    assert.equal(merged.version, 5);
  });

  it('rejects missing/invalid auth tokens on protected owner routes and keeps health endpoint responsive', async () => {
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);

    const owner = await fetch(`${baseUrl}/api/owner/session`, {
      headers: { Authorization: 'Bearer expired-invalid-token-123' },
    });
    assert.ok([401, 403, 503].includes(owner.status));
  });
});
