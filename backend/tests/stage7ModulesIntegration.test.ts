import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';
import { registerFirebaseTokenVerifier } from '../src/services/firebaseAdminService';
import { OBITO_16_MODULES } from '../src/services/moduleFirebaseBridge';

let server: http.Server;
let baseUrl = '';

before(async () => {
  registerFirebaseTokenVerifier({
    async verifyIdToken(idToken: string) {
      if (idToken === 'stage7A.firebase.jwt') {
        return {
          uid: 'firebase-uid-stage7-A',
          email: 'stage7.a@obitoai.academy',
          emailVerified: true,
          name: 'Stage7 User A',
        };
      }
      if (idToken === 'stage7B.firebase.jwt') {
        return {
          uid: 'firebase-uid-stage7-B',
          email: 'stage7.b@obitoai.academy',
          emailVerified: true,
          name: 'Stage7 User B',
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

const CLIENT_WRITABLE_MODULES = [
  'dashboard',
  'curriculum',
  'sharingan-ai',
  'obito-socrates',
  'kamui-library',
  'scrolls',
  'shinobi-missions',
  'training-ground',
  'shinobi-quest',
  'rinnegan',
  'akatsuki',
] as const;

const SERVER_AUTHORITATIVE_MODULES = [
  'tsukuyomi',
  'hokage-exam',
  'shinobi-arcade',
  'rank-system',
  'leaderboards',
] as const;

describe('FIREBASE STAGE 7 — ALL 16 MODULES INTEGRATION Tests', () => {
  it('audits all 16 modules via /api/central/modules/audit', async () => {
    const res = await fetch(`${baseUrl}/api/central/modules/audit`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      modules: Array<{ key: string; firebaseConnected: boolean }>;
    };
    assert.equal(body.modules.length, 16);
    for (const key of OBITO_16_MODULES) {
      const found = body.modules.find((m) => m.key === key);
      assert.ok(found, `Missing module ${key} in audit`);
      assert.equal(found.firebaseConnected, true);
    }
  });

  it('rejects unauthenticated access across all 16 modules with 401', async () => {
    for (const key of OBITO_16_MODULES) {
      const res = await fetch(`${baseUrl}/api/central/modules/${key}/state`);
      assert.equal(res.status, 401, `Expected 401 for unauthenticated ${key}`);
    }
  });

  it('persists and isolates user-owned Firestore state for all 11 client-writable modules', async () => {
    for (const key of CLIENT_WRITABLE_MODULES) {
      const putRes = await fetch(`${baseUrl}/api/central/modules/${key}/state`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer stage7A.firebase.jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ lastVisited: '2026-12-29', progressTag: `ok-${key}` }),
      });
      assert.equal(putRes.status, 200, `Failed PUT for ${key}`);

      const getARes = await fetch(`${baseUrl}/api/central/modules/${key}/state`, {
        headers: { Authorization: 'Bearer stage7A.firebase.jwt' },
      });
      assert.equal(getARes.status, 200, `Failed GET for ${key}`);
      const bodyA = (await getARes.json()) as { state: { progressTag?: string } | null };
      assert.equal(bodyA.state?.progressTag, `ok-${key}`);

      // User B must not see User A's state
      const getBRes = await fetch(`${baseUrl}/api/central/modules/${key}/state`, {
        headers: { Authorization: 'Bearer stage7B.firebase.jwt' },
      });
      assert.equal(getBRes.status, 200);
      const bodyB = (await getBRes.json()) as { state: { progressTag?: string } | null };
      assert.equal(bodyB.state, null);
    }
  });

  it('blocks direct tampering (403) and enforces validated server-side scoring + idempotency for all 5 server-authoritative modules', async () => {
    for (const key of SERVER_AUTHORITATIVE_MODULES) {
      // Direct client state overwrite must be blocked with 403
      const tamperRes = await fetch(`${baseUrl}/api/central/modules/${key}/state`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer stage7A.firebase.jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ totalXp: 999999, shinobiRank: 'Hokage' }),
      });
      assert.equal(tamperRes.status, 403, `Expected 403 tamper protection for ${key}`);

      // Invalid score bounds rejected with 400
      const invalidScoreRes = await fetch(`${baseUrl}/api/central/modules/${key}/record-score`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer stage7A.firebase.jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ activityId: `act-${key}`, score: 150, maxScore: 100 }),
      });
      assert.equal(invalidScoreRes.status, 400);

      // Valid score recorded server-side
      const validScoreRes = await fetch(`${baseUrl}/api/central/modules/${key}/record-score`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer stage7A.firebase.jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          activityId: `act-${key}`,
          score: 80,
          maxScore: 100,
          idempotencyKey: `idem-${key}-1`,
        }),
      });
      assert.equal(validScoreRes.status, 201, `Expected 201 record-score for ${key}`);
      const scoreBody = (await validScoreRes.json()) as {
        duplicate: boolean;
        earnedXp: number;
        accuracy: number;
      };
      assert.equal(scoreBody.duplicate, false);
      assert.equal(scoreBody.earnedXp, 80);
      assert.equal(scoreBody.accuracy, 80);

      // Duplicate submission prevented
      const dupRes = await fetch(`${baseUrl}/api/central/modules/${key}/record-score`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer stage7A.firebase.jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          activityId: `act-${key}`,
          score: 80,
          maxScore: 100,
          idempotencyKey: `idem-${key}-1`,
        }),
      });
      assert.equal(dupRes.status, 200);
      const dupBody = (await dupRes.json()) as { duplicate: boolean; earnedXp: number };
      assert.equal(dupBody.duplicate, true);
      assert.equal(dupBody.earnedXp, 0);

      // State endpoint still accessible
      const stateRes = await fetch(`${baseUrl}/api/central/modules/${key}/state`, {
        headers: { Authorization: 'Bearer stage7A.firebase.jwt' },
      });
      assert.equal(stateRes.status, 200);
    }
  });
});
