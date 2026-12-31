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

describe('SHINOBI LEADERBOARDS & CHALLENGES Phase 18 Backend Tests', () => {
  it('enforces opt-in privacy by default, supports category switching, and allows leaving competition', async () => {
    const ws1 = (await (await fetch(`${baseUrl}/api/leaderboards/workspace`)).json()) as {
      privacy: { optedIn: boolean; pseudonymousAlias: string };
      entries: unknown[];
      challenges: unknown[];
    };
    assert.equal(ws1.privacy.optedIn, false);
    assert.equal(ws1.entries.length, 0);
    assert.equal(ws1.challenges.length, 9);

    // Opt in
    const optRes = await fetch(`${baseUrl}/api/leaderboards/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ optedIn: true }),
    });
    assert.equal(optRes.status, 200);

    const ws2 = (await (
      await fetch(`${baseUrl}/api/leaderboards/workspace?category=quiz_performance`)
    ).json()) as {
      entries: { alias: string; position: number; isCurrentUser: boolean }[];
      currentUserPosition: number | null;
    };
    assert.equal(ws2.entries.length, 1);
    assert.equal(ws2.entries[0].isCurrentUser, true);
    assert.equal(ws2.currentUserPosition, 1);

    // Leave competition hides entries again
    await fetch(`${baseUrl}/api/leaderboards/leave`, { method: 'POST' });
    const ws3 = (await (await fetch(`${baseUrl}/api/leaderboards/workspace`)).json()) as {
      privacy: { optedIn: boolean };
      entries: unknown[];
    };
    assert.equal(ws3.privacy.optedIn, false);
    assert.equal(ws3.entries.length, 0);
  });

  it('completes a Shinobi Challenge, integrates Phase 17 XP, and blocks replayed eventId', async () => {
    const res1 = await fetch(`${baseUrl}/api/leaderboards/challenges/ch-daily-knowledge/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: 'evt-unique-001', increment: 1 }),
    });
    assert.equal(res1.status, 200);
    const body1 = (await res1.json()) as {
      participation: { completed: boolean };
      rewardResult: { xpAwarded: number } | null;
    };
    assert.equal(body1.participation.completed, true);
    assert.equal(body1.rewardResult?.xpAwarded, 50);

    // Replay same eventId -> 409 Conflict
    const replay = await fetch(
      `${baseUrl}/api/leaderboards/challenges/ch-daily-knowledge/progress`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: 'evt-unique-001', increment: 1 }),
      }
    );
    assert.equal(replay.status, 409);
  });

  it('supports safe invite-code teams and moderation block/report controls', async () => {
    const createTeamRes = await fetch(`${baseUrl}/api/leaderboards/teams`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Leaf Study Squad' }),
    });
    assert.equal(createTeamRes.status, 201);
    const created = (await createTeamRes.json()) as { team: { id: string; inviteCode: string } };
    assert.ok(created.team.inviteCode);

    const contribRes = await fetch(
      `${baseUrl}/api/leaderboards/teams/${created.team.id}/contribute`,
      { method: 'POST' }
    );
    assert.equal(contribRes.status, 200);

    const reportRes = await fetch(`${baseUrl}/api/leaderboards/moderation/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetAlias: 'TestAlias-0001', reason: 'Spam test' }),
    });
    assert.equal(reportRes.status, 201);

    const blockRes = await fetch(`${baseUrl}/api/leaderboards/moderation/block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetAlias: 'TestAlias-0001' }),
    });
    assert.equal(blockRes.status, 200);
  });
});
