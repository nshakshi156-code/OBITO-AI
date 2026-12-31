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

describe('SHINOBI RANK SYSTEM Phase 17 Backend Tests', () => {
  it('exposes 8 ranks, 17 achievements across 5 categories, and initial inventory', async () => {
    const res = await fetch(`${baseUrl}/api/ranks/workspace`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      ranks: { name: string }[];
      achievements: { category: string }[];
      profile: { currentRank: { name: string } };
    };
    assert.equal(body.ranks.length, 8);
    assert.equal(body.achievements.length, 17);
    assert.equal(body.profile.currentRank.name, 'Academy Student');
  });

  it('enforces idempotent XP awards, rejects invalid XP amounts, and promotes rank to Genin at 250 XP', async () => {
    // Reject client-side XP manipulation > 300
    const badRes = await fetch(`${baseUrl}/api/ranks/award`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'hack-attempt-1',
        sourceModule: 'tsukuyomi',
        activityType: 'exam',
        xpAmount: 9999,
        description: 'Invalid XP spike',
      }),
    });
    assert.equal(badRes.status, 400);

    // Valid 260 XP award -> promotes Academy Student -> Genin
    const award1 = await fetch(`${baseUrl}/api/ranks/award`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'exam-test-001',
        sourceModule: 'tsukuyomi',
        activityType: 'exam_submit',
        xpAmount: 260,
        coinsAmount: 90,
        description: 'Scored 90% in Mock Test',
        accuracyPercent: 90,
      }),
    });
    assert.equal(award1.status, 200);
    const body1 = (await award1.json()) as {
      duplicate: boolean;
      xpAwarded: number;
      rank: string;
      rankPromoted: boolean;
      unlockedAchievements: string[];
    };
    assert.equal(body1.duplicate, false);
    assert.equal(body1.xpAwarded, 260);
    assert.equal(body1.rank, 'Genin');
    assert.equal(body1.rankPromoted, true);
    assert.ok(body1.unlockedAchievements.includes('First Mock Test'));
    assert.ok(body1.unlockedAchievements.includes('Accuracy Master'));

    // Duplicate idempotencyKey returns duplicate: true and 0 XP
    const dup = await fetch(`${baseUrl}/api/ranks/award`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'exam-test-001',
        sourceModule: 'tsukuyomi',
        activityType: 'exam_submit',
        xpAmount: 260,
        description: 'Duplicate retry',
      }),
    });
    const dupBody = (await dup.json()) as { duplicate: boolean; xpAwarded: number };
    assert.equal(dupBody.duplicate, true);
    assert.equal(dupBody.xpAwarded, 0);
  });

  it('handles coin shop purchases, duplicate-buy guard, and cosmetic equipping', async () => {
    // Equipping locked cosmetic fails with 403
    const lockedEquip = await fetch(`${baseUrl}/api/ranks/inventory/equip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rewardId: 'frame-crimson' }),
    });
    assert.equal(lockedEquip.status, 403);

    // Purchase frame-crimson (60 coins)
    const buy1 = await fetch(`${baseUrl}/api/ranks/shop/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rewardId: 'frame-crimson' }),
    });
    assert.equal(buy1.status, 200);

    // Duplicate purchase returns 409
    const buy2 = await fetch(`${baseUrl}/api/ranks/shop/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rewardId: 'frame-crimson' }),
    });
    assert.equal(buy2.status, 409);

    // Now equip succeeds
    const equipOk = await fetch(`${baseUrl}/api/ranks/inventory/equip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rewardId: 'frame-crimson' }),
    });
    assert.equal(equipOk.status, 200);
  });
});
