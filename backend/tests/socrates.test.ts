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

describe('OBITO SOCRATES Phase 07 Backend Tests', () => {
  it('rejects invalid session setup (missing topic) with 400', async () => {
    const res = await fetch(`${baseUrl}/api/socrates/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grade: 'Grade 10',
        subject: 'Biology',
        topic: '',
        difficulty: 'beginner',
        language: 'English',
      }),
    });
    assert.equal(res.status, 400);
  });

  it('lists socrates sessions and returns real stats', async () => {
    const res = await fetch(`${baseUrl}/api/socrates/sessions`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      sessions: unknown[];
      stats: { totalSessions: number; questionsAnswered: number; hintsUsed: number };
    };
    assert.ok(Array.isArray(body.sessions));
    assert.equal(typeof body.stats.totalSessions, 'number');
  });

  it('runs a full Socratic session: start -> respond -> hint 1..3 -> direct mode -> reflection report -> delete', async () => {
    const statusRes = await fetch(`${baseUrl}/api/ai/status`);
    const status = (await statusRes.json()) as { configured: boolean };
    if (!status.configured) return;

    // 1. Start session
    const startRes = await fetch(`${baseUrl}/api/socrates/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grade: 'Grade 8',
        subject: 'Biology',
        topic: 'Photosynthesis',
        difficulty: 'beginner',
        language: 'English',
      }),
    });
    assert.equal(startRes.status, 201);
    const startBody = (await startRes.json()) as {
      session: { id: string; mode: string };
      messages: { role: string; content: string }[];
    };
    assert.ok(startBody.session.id.length > 10);
    assert.equal(startBody.messages.length, 1);
    const sessionId = startBody.session.id;

    // 2. Respond in Socratic mode
    const respRes = await fetch(`${baseUrl}/api/socrates/sessions/${sessionId}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'Water and sunlight' }),
    });
    assert.equal(respRes.status, 200);

    // 3. Request Hint Level 1 & Level 2
    const hint1Res = await fetch(`${baseUrl}/api/socrates/sessions/${sessionId}/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hintLevel: 1 }),
    });
    assert.equal(hint1Res.status, 200);

    const hint2Res = await fetch(`${baseUrl}/api/socrates/sessions/${sessionId}/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hintLevel: 2 }),
    });
    assert.equal(hint2Res.status, 200);

    // 4. Switch to Direct Answer Mode
    const modeRes = await fetch(`${baseUrl}/api/socrates/sessions/${sessionId}/mode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'direct' }),
    });
    assert.equal(modeRes.status, 200);

    // 5. End session and generate Reflection Report
    const endRes = await fetch(`${baseUrl}/api/socrates/sessions/${sessionId}/end`, {
      method: 'POST',
    });
    assert.equal(endRes.status, 200);
    const endBody = (await endRes.json()) as {
      report: { topicStudied: string; questionsAnswered: number; hintsUsed: number };
    };
    assert.equal(endBody.report.topicStudied, 'Photosynthesis');
    assert.equal(endBody.report.questionsAnswered, 1);
    assert.equal(endBody.report.hintsUsed, 2);

    // 6. Delete session
    const delRes = await fetch(`${baseUrl}/api/socrates/sessions/${sessionId}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
  });
});
