import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';
import { registerFirebaseTokenVerifier } from '../src/services/firebaseAdminService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  registerFirebaseTokenVerifier({
    async verifyIdToken(idToken: string) {
      if (idToken === 'fg7A.firebase.jwt') {
        return {
          uid: 'firebase-uid-fg7-A',
          email: 'fg7.a@obitoai.academy',
          emailVerified: true,
          name: 'Focus Guard A',
        };
      }
      if (idToken === 'fg7B.firebase.jwt') {
        return {
          uid: 'firebase-uid-fg7-B',
          email: 'fg7.b@obitoai.academy',
          emailVerified: true,
          name: 'Focus Guard B',
        };
      }
      throw new Error('Invalid Firebase ID token.');
    },
  });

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
  registerFirebaseTokenVerifier(null);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

describe('SHINOBI FOCUS GUARD Phase 7 — Firebase & Obito AI Integration Tests', () => {
  it('rejects unauthenticated Focus Guard session and break-unlock calls with 401', async () => {
    const getRes = await fetch(`${baseUrl}/api/central/focus-guard/sessions`);
    assert.equal(getRes.status, 401);

    const postRes = await fetch(`${baseUrl}/api/central/focus-guard/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'unauth' }),
    });
    assert.equal(postRes.status, 401);

    const unlockRes = await fetch(`${baseUrl}/api/central/focus-guard/verify-break-unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'unauth' }),
    });
    assert.equal(unlockRes.status, 401);
  });

  it('persists UID-isolated Focus Guard sessions, prevents duplicates, and blocks cross-user access', async () => {
    const payload = {
      id: 'fg_p7_sess_1',
      subjectName: 'Physics',
      chapterTitle: 'Mechanics',
      lessonTitle: 'Momentum',
      studyDurationMinutes: 25,
      plannedBreakMinutes: 5,
      accumulatedSeconds: 1500,
      status: 'completed',
      idempotencyKey: 'idem_fg7_1',
    };

    const saveRes = await fetch(`${baseUrl}/api/central/focus-guard/sessions`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer fg7A.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(saveRes.status, 201);

    // Duplicate sync must be idempotent
    const dupRes = await fetch(`${baseUrl}/api/central/focus-guard/sessions`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer fg7A.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(dupRes.status, 200);
    const dupBody = (await dupRes.json()) as { duplicate: boolean };
    assert.equal(dupBody.duplicate, true);

    // User A sees their session
    const listARes = await fetch(`${baseUrl}/api/central/focus-guard/sessions`, {
      headers: { Authorization: 'Bearer fg7A.firebase.jwt' },
    });
    assert.equal(listARes.status, 200);
    const listABody = (await listARes.json()) as { sessions: Array<{ sessionId: string }> };
    assert.ok(listABody.sessions.some((s) => s.sessionId === 'fg_p7_sess_1'));

    // User B does NOT see User A's session
    const listBRes = await fetch(`${baseUrl}/api/central/focus-guard/sessions`, {
      headers: { Authorization: 'Bearer fg7B.firebase.jwt' },
    });
    assert.equal(listBRes.status, 200);
    const listBBody = (await listBRes.json()) as { sessions: Array<{ sessionId: string }> };
    assert.equal(listBBody.sessions.length, 0);
  });

  it('prevents duplicate break-unlock events via idempotencyKey', async () => {
    const unlockPayload = {
      sessionId: 'fg_p7_sess_1',
      plannedBreakMinutes: 5,
      questionsCount: 10,
      answeredCount: 10,
      earnedPoints: 9,
      maxPoints: 10,
      idempotencyKey: 'unlock_idem_7',
    };

    const first = await fetch(`${baseUrl}/api/central/focus-guard/verify-break-unlock`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer fg7A.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(unlockPayload),
    });
    assert.equal(first.status, 200);
    const firstBody = (await first.json()) as { breakUnlocked: boolean; duplicate: boolean };
    assert.equal(firstBody.breakUnlocked, true);
    assert.equal(firstBody.duplicate, false);

    const second = await fetch(`${baseUrl}/api/central/focus-guard/verify-break-unlock`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer fg7A.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(unlockPayload),
    });
    assert.equal(second.status, 200);
    const secondBody = (await second.json()) as { breakUnlocked: boolean; duplicate: boolean };
    assert.equal(secondBody.breakUnlocked, true);
    assert.equal(secondBody.duplicate, true);
  });
});
