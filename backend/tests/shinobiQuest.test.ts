import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';

let server: http.Server;
let baseUrl = '';

before(async () => {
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
  await pool.end();
});

describe('SHINOBI QUEST Phase 15 Backend Tests', () => {
  it('returns all 9 worlds, 8 quest types, and initial unlock state', async () => {
    const res = await fetch(`${baseUrl}/api/quest/workspace`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      worlds: { id: string; unlocked: boolean }[];
      quests: { category: string }[];
      progress: { worldsUnlocked: number };
    };
    assert.equal(body.worlds.length, 9);
    assert.equal(body.quests.length, 8);
    assert.equal(body.progress.worldsUnlocked, 1);
    assert.equal(body.worlds[0].unlocked, true);
    assert.equal(body.worlds[1].unlocked, false);
  });

  it('enforces sequential stage unlocking, validates knowledge checks, and prevents duplicate XP', async () => {
    // Locked node 2 rejected with 403
    const lockedRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n2/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'Mathematics' }),
    });
    assert.equal(lockedRes.status, 403);

    // Wrong answer rejected with 400 and records difficult topic
    const wrongRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n1/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'Zero real roots' }),
    });
    assert.equal(wrongRes.status, 400);

    // Correct answer completes node 1 and awards XP
    const okRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n1/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'Two distinct real roots' }),
    });
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as { xpAwardedNow: number };
    assert.equal(okBody.xpAwardedNow, 60);

    // Replaying node 1 awards 0 duplicate XP
    const replayRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n1/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'Two distinct real roots' }),
    });
    const replayBody = (await replayRes.json()) as { xpAwardedNow: number };
    assert.equal(replayBody.xpAwardedNow, 0);
  });

  it('completes world path, clears Boss Challenge via Infinite Tsukuyomi, unlocks World 2, and claims Daily Quest once', async () => {
    // Complete n2 and n3
    const r2 = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n2/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'Mathematics' }),
    });
    assert.equal(r2.status, 200);

    const r3 = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n3/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'Yes, concepts reviewed!' }),
    });
    assert.equal(r3.status, 200);

    // Launch Boss Challenge
    const bossLaunch = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-boss/boss/launch`, {
      method: 'POST',
    });
    assert.equal(bossLaunch.status, 201);
    const launchBody = (await bossLaunch.json()) as {
      test: { id: string };
      questions: { id: string }[];
    };

    // Submit Tsukuyomi test with verified answers
    const submitRes = await fetch(`${baseUrl}/api/tsukuyomi/tests/${launchBody.test.id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: {
          'tq-math-10-mcq-1': 'b² - 4ac > 0',
          'tq-math-10-num-1': 3,
          'tq-math-10-img-1': '4/5',
        },
        elapsedSeconds: 45,
      }),
    });
    assert.equal(submitRes.status, 200);

    // Verify Boss Challenge -> unlocks Knowledge Forest + kamui-cloak
    const verifyRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-boss/boss/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testId: launchBody.test.id }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyBody = (await verifyRes.json()) as { unlockedNextWorld: string | null };
    assert.equal(verifyBody.unlockedNextWorld, 'Knowledge Forest');

    // Claim Daily Quest once, reject duplicate claim
    const claim1 = await fetch(`${baseUrl}/api/quest/quests/q-daily/claim`, { method: 'POST' });
    assert.equal(claim1.status, 200);
    const claim2 = await fetch(`${baseUrl}/api/quest/quests/q-daily/claim`, { method: 'POST' });
    assert.equal(claim2.status, 409);

    // Equip unlocked kamui-cloak
    const equipRes = await fetch(`${baseUrl}/api/quest/gear/equip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'kamui-cloak' }),
    });
    assert.equal(equipRes.status, 200);
  });
});
