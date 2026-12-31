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
      if (idToken === 'p6.firebase.jwt') {
        return {
          uid: 'firebase-uid-focus-p6',
          email: 'focus.p6@obitoai.academy',
          emailVerified: true,
          name: 'Focus P6',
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

describe('SHINOBI FOCUS GUARD Phase 6 — Strict Focus Mode Backend Break-Unlock Tests', () => {
  it('blocks break unlock (403) when fewer than 10 questions are answered', async () => {
    const res = await fetch(`${baseUrl}/api/central/focus-guard/verify-break-unlock`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer p6.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId: 'sess_p6_incomplete',
        plannedBreakMinutes: 10,
        questionsCount: 10,
        answeredCount: 6,
        earnedPoints: 6,
        maxPoints: 10,
      }),
    });
    assert.equal(res.status, 403);
    const body = (await res.json()) as { breakUnlocked: boolean };
    assert.equal(body.breakUnlocked, false);
  });

  it('blocks break unlock (403) when accuracy is below 60%', async () => {
    const res = await fetch(`${baseUrl}/api/central/focus-guard/verify-break-unlock`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer p6.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId: 'sess_p6_low_score',
        plannedBreakMinutes: 10,
        questionsCount: 10,
        answeredCount: 10,
        earnedPoints: 4,
        maxPoints: 10,
      }),
    });
    assert.equal(res.status, 403);
    const body = (await res.json()) as { breakUnlocked: boolean };
    assert.equal(body.breakUnlocked, false);
  });

  it('verifies and unlocks only the planned break when all 10 answers are evaluated (>= 60%)', async () => {
    const res = await fetch(`${baseUrl}/api/central/focus-guard/verify-break-unlock`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer p6.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId: 'sess_p6_pass',
        plannedBreakMinutes: 15,
        questionsCount: 10,
        answeredCount: 10,
        earnedPoints: 8,
        maxPoints: 10,
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      breakUnlocked: boolean;
      unlockedBreakMinutes: number;
      unlockToken: string;
    };
    assert.equal(body.breakUnlocked, true);
    assert.equal(body.unlockedBreakMinutes, 15);
    assert.ok(body.unlockToken.length === 32);
  });

  it('supports configured accessibility accommodation without misconduct penalty', async () => {
    const res = await fetch(`${baseUrl}/api/central/focus-guard/verify-break-unlock`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer p6.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId: 'sess_p6_acc',
        plannedBreakMinutes: 5,
        questionsCount: 10,
        answeredCount: 7,
        earnedPoints: 5,
        maxPoints: 10,
        accessibilityAccommodationUsed: true,
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { breakUnlocked: boolean; unlockedBreakMinutes: number };
    assert.equal(body.breakUnlocked, true);
    assert.equal(body.unlockedBreakMinutes, 5);
  });
});
