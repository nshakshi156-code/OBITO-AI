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

describe('SHINOBI ARCADE Phase 16 Backend Tests', () => {
  it('returns all 7 categories, playable games, and daily challenge', async () => {
    const res = await fetch(`${baseUrl}/api/arcade/workspace`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      categories: string[];
      games: { id: string; engine: string }[];
      dailyChallengeGame: { id: string };
    };
    assert.equal(body.categories.length, 7);
    assert.ok(body.games.length >= 18);
    assert.ok(body.dailyChallengeGame.id);
  });

  it('awards XP, unlocks next level, and prevents repeated XP farming on the same level', async () => {
    // First valid clear of number-ninja Lv.1
    const firstRes = await fetch(`${baseUrl}/api/arcade/runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId: 'number-ninja',
        difficulty: 'beginner',
        level: 1,
        score: 3,
        maxScore: 3,
        durationSeconds: 18,
      }),
    });
    assert.equal(firstRes.status, 201);
    const first = (await firstRes.json()) as {
      xpAwarded: number;
      unlockedNextLevel: boolean;
      newBadge: string | null;
    };
    assert.ok(first.xpAwarded > 0);
    assert.equal(first.unlockedNextLevel, true);
    assert.equal(first.newBadge, 'Number Ninja');

    // Re-farming same (number-ninja, level 1) awards 0 XP
    const farmRes = await fetch(`${baseUrl}/api/arcade/runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId: 'number-ninja',
        difficulty: 'beginner',
        level: 1,
        score: 3,
        maxScore: 3,
        durationSeconds: 12,
      }),
    });
    const farm = (await farmRes.json()) as { xpAwarded: number };
    assert.equal(farm.xpAwarded, 0);

    // Zero-duration spam awards 0 XP
    const spamRes = await fetch(`${baseUrl}/api/arcade/runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId: 'equation-master',
        difficulty: 'beginner',
        level: 1,
        score: 3,
        maxScore: 3,
        durationSeconds: 0,
      }),
    });
    const spam = (await spamRes.json()) as { xpAwarded: number };
    assert.equal(spam.xpAwarded, 0);
  });

  it('updates adaptive difficulty and privacy-preserving leaderboard', async () => {
    const ws = (await (await fetch(`${baseUrl}/api/arcade/workspace`)).json()) as {
      profile: { playerAlias: string; recommendedDifficulty: string };
      leaderboard: { playerAlias: string; accuracyPercent: number }[];
    };
    assert.ok(ws.profile.playerAlias.startsWith('Shinobi-'));
    assert.equal(ws.profile.recommendedDifficulty, 'advanced');
    assert.ok(ws.leaderboard.length >= 1);
  });
});
