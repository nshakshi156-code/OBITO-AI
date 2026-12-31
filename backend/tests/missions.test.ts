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

describe('SHINOBI MISSIONS Phase 11 Backend Tests', () => {
  const today = new Date().toISOString().slice(0, 10);
  let missionId = '';

  it('creates a mission, prevents overlapping time slots, and allows non-overlapping rescheduling', async () => {
    const createRes = await fetch(`${baseUrl}/api/missions/missions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Master Quadratic Equations',
        subject: 'Mathematics',
        chapter: 'Quadratic Equations',
        durationMinutes: 45,
        difficulty: 'medium',
        priority: 'high',
        dueDate: today,
        startTime: '16:00',
        xpReward: 75,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { mission: { id: string; endTime: string } };
    missionId = created.mission.id;
    assert.equal(created.mission.endTime, '16:45');

    // Attempt overlapping mission at 16:30 -> must return 409 Conflict
    const overlapRes = await fetch(`${baseUrl}/api/missions/missions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Overlapping Chemistry Task',
        subject: 'Chemistry',
        durationMinutes: 30,
        dueDate: today,
        startTime: '16:30',
      }),
    });
    assert.equal(overlapRes.status, 409);

    // Reschedule to 18:00 -> succeeds
    const reschedRes = await fetch(`${baseUrl}/api/missions/missions/${missionId}/reschedule`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dueDate: today,
        startTime: '18:00',
      }),
    });
    assert.equal(reschedRes.status, 200);
    const resched = (await reschedRes.json()) as { mission: { startTime: string; endTime: string } };
    assert.equal(resched.mission.startTime, '18:00');
    assert.equal(resched.mission.endTime, '18:45');
  });

  it('awards XP once on completion and prevents duplicate XP rewards', async () => {
    const first = await fetch(`${baseUrl}/api/missions/missions/${missionId}/complete`, {
      method: 'POST',
    });
    assert.equal(first.status, 200);
    const firstBody = (await first.json()) as { xpAwardedNow: number; totalXp: number };
    assert.equal(firstBody.xpAwardedNow, 75);
    assert.equal(firstBody.totalXp, 75);

    const second = await fetch(`${baseUrl}/api/missions/missions/${missionId}/complete`, {
      method: 'POST',
    });
    assert.equal(second.status, 200);
    const secondBody = (await second.json()) as { xpAwardedNow: number; totalXp: number };
    assert.equal(secondBody.xpAwardedNow, 0);
    assert.equal(secondBody.totalXp, 75);
  });

  it('records focus sessions, updates break preferences, and runs adaptive replan for missed missions', async () => {
    const pastDate = '2026-01-10';
    const missedCreate = await fetch(`${baseUrl}/api/missions/missions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Revise Chemical Reactions',
        subject: 'Chemistry',
        durationMinutes: 30,
        dueDate: pastDate,
        startTime: '15:00',
      }),
    });
    assert.equal(missedCreate.status, 201);

    const replanRes = await fetch(`${baseUrl}/api/missions/adaptive/replan`, {
      method: 'POST',
    });
    assert.equal(replanRes.status, 200);
    const replanBody = (await replanRes.json()) as { rescheduled: { dueDate: string }[] };
    assert.ok(replanBody.rescheduled.length >= 1);
    assert.ok(replanBody.rescheduled[0].dueDate >= today);

    const focusRes = await fetch(`${baseUrl}/api/missions/focus-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        missionId,
        missionTitle: 'Master Quadratic Equations',
        durationMinutes: 25,
        actualSeconds: 1500,
        completed: true,
      }),
    });
    assert.equal(focusRes.status, 201);

    const prefRes = await fetch(`${baseUrl}/api/missions/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ breakIntervalMinutes: 30, breakDurationMinutes: 5 }),
    });
    assert.equal(prefRes.status, 200);

    const wsRes = await fetch(`${baseUrl}/api/missions/workspace`);
    assert.equal(wsRes.status, 200);
    const ws = (await wsRes.json()) as {
      focusSessions: unknown[];
      preferences: { breakIntervalMinutes: number };
      progressOverview: { totalXp: number; focusSessionsCompleted: number };
    };
    assert.equal(ws.preferences.breakIntervalMinutes, 30);
    assert.equal(ws.progressOverview.totalXp, 75);
    assert.equal(ws.progressOverview.focusSessionsCompleted, 1);
  });

  it('generates a realistic AI study plan via Gemini and persists its missions', async () => {
    const planRes = await fetch(`${baseUrl}/api/missions/plans/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grade: 'Grade 10',
        board: 'CBSE',
        subjects: ['Mathematics', 'Physics'],
        topics: ['Quadratic Equations', 'Light Reflection'],
        goals: 'Master fundamentals and solve 15 practice questions',
        availableDailyMinutes: 90,
        preferredDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      }),
    });
    assert.equal(planRes.status, 201);
    const planBody = (await planRes.json()) as {
      plan: { id: string; aiSummary: string };
      missions: { id: string; title: string }[];
    };
    assert.ok(planBody.plan.id);
    assert.ok(planBody.missions.length > 0);
  });
});
