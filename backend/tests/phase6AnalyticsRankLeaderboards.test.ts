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

describe('PHASE 6: Progress, Analytics & Leaderboards Tests', () => {
  it('computes real learning time, daily/weekly progress, monthly XP trend, and goal completion in Rinnegan Analytics', async () => {
    await fetch(`${baseUrl}/api/ranks/award`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'phase6-rinnegan-xp-1',
        sourceModule: 'curriculum',
        activityType: 'lesson_completed',
        xpAmount: 120,
        description: 'Completed Algebra Lesson 1',
      }),
    });

    await fetch(`${baseUrl}/api/rinnegan/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Master Linear Equations', subject: 'Mathematics', targetCount: 1 }),
    });

    const ws = (await (await fetch(`${baseUrl}/api/rinnegan/workspace?range=30d`)).json()) as {
      summary: {
        totalLearningMinutes: number;
        lessonsCompleted: number;
        chaptersCompleted: number;
        dailyProgressCount: number;
        weeklyProgressCount: number;
        goalCompletion: { total: number; completed: number; percent: number };
      };
      trends: {
        learningTimeTrend: { date: string; minutes: number }[];
        monthlyXpTrend: { month: string; xp: number }[];
      };
    };

    assert.ok(ws.summary.dailyProgressCount >= 1);
    assert.ok(ws.summary.weeklyProgressCount >= 1);
    assert.ok(ws.summary.goalCompletion.total >= 1);
    assert.ok(ws.trends.learningTimeTrend.length >= 1);
    assert.ok(ws.trends.monthlyXpTrend.length >= 1);
  });

  it('tracks chronological rankHistory and prevents duplicate XP awards', async () => {
    const award1 = await fetch(`${baseUrl}/api/ranks/award`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'phase6-rank-promote-genin',
        sourceModule: 'shinobi-quest',
        activityType: 'stage_clear',
        xpAmount: 180,
        description: 'Cleared Quest Boss',
      }),
    });
    assert.equal(award1.status, 200);

    const dup = await fetch(`${baseUrl}/api/ranks/award`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'phase6-rank-promote-genin',
        sourceModule: 'shinobi-quest',
        activityType: 'stage_clear',
        xpAmount: 180,
        description: 'Duplicate replay attempt',
      }),
    });
    const dupJson = (await dup.json()) as { duplicate: boolean };
    assert.equal(dupJson.duplicate, true);

    const rankWs = (await (await fetch(`${baseUrl}/api/ranks/workspace`)).json()) as {
      rankHistory: { rankId: string; rankName: string; unlockedAt: string | null }[];
    };
    assert.ok(rankWs.rankHistory.some((r) => r.rankId === 'academy-student'));
    assert.ok(rankWs.rankHistory.some((r) => r.rankId === 'genin' && r.unlockedAt !== null));
  });

  it('supports leaderboard pagination and never exposes personal email, fullName, or school details', async () => {
    await fetch(`${baseUrl}/api/leaderboards/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ optedIn: true }),
    });

    const lb = (await (
      await fetch(`${baseUrl}/api/leaderboards/workspace?category=weekly_learning&page=1&pageSize=5`)
    ).json()) as {
      entries: Record<string, unknown>[];
      pagination: { page: number; pageSize: number; totalEntries: number; totalPages: number; hasMore: boolean };
    };

    assert.equal(lb.pagination.page, 1);
    assert.equal(lb.pagination.pageSize, 5);
    assert.ok(lb.entries.length >= 1);
    const first = lb.entries[0];
    assert.ok(typeof first.alias === 'string');
    assert.ok(typeof first.achievementsUnlocked === 'number');
    assert.equal('email' in first, false);
    assert.equal('fullName' in first, false);
    assert.equal('schoolName' in first, false);
  });
});
