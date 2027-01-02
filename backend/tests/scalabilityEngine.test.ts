import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import {
  cancelScalableTask,
  CircuitBreaker,
  enqueueScalableTask,
  publicCacheGet,
  publicCacheInvalidate,
  publicCacheSet,
  resetScalabilityForTests,
} from '../src/services/scalabilityEngine';

let server: http.Server;
let baseUrl = '';

before(async () => {
  resetScalabilityForTests();
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('PHASE 23 — SHINOBI Scalability & Performance Engine', () => {
  it('enforces public-only cache prefix, TTL expiration, and invalidation', () => {
    assert.throws(() => publicCacheSet('private:user1:chat', 'secret'), /public:/i);
    publicCacheSet('public:curriculum:grade10', { topic: 'Light' }, 5000);
    assert.deepEqual(publicCacheGet('public:curriculum:grade10'), { topic: 'Light' });
    assert.equal(publicCacheInvalidate('public:curriculum:'), 1);
    assert.equal(publicCacheGet('public:curriculum:grade10'), null);
  });

  it('transitions circuit breaker closed -> open -> half_open -> closed', () => {
    const cb = new CircuitBreaker('test-provider', 2, 1000);
    assert.equal(cb.canExecute(100), true);
    cb.recordFailure(100);
    cb.recordFailure(200);
    assert.equal(cb.getSnapshot().state, 'open');
    assert.equal(cb.canExecute(500), false);
    assert.equal(cb.canExecute(1300), true);
    assert.equal(cb.getSnapshot().state, 'half_open');
    cb.recordSuccess();
    assert.equal(cb.getSnapshot().state, 'closed');
  });

  it('deduplicates tasks by idempotency key, supports cancel, and blocks students from owner dashboard', async () => {
    const t1 = enqueueScalableTask('document_processing', 'doc-hash-1');
    const t2 = enqueueScalableTask('document_processing', 'doc-hash-1');
    assert.equal(t1.created, true);
    assert.equal(t2.created, false);
    assert.equal(t1.task.id, t2.task.id);
    assert.equal(cancelScalableTask(t1.task.id), true);

    const ownerRes = await fetch(`${baseUrl}/api/owner/scalability/dashboard`, {
      headers: { 'x-shinobi-client': 'student-1' },
    });
    assert.ok([401, 403, 503].includes(ownerRes.status));
  });
});
