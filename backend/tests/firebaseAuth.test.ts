import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';
import { registerFirebaseTokenVerifier } from '../src/services/firebaseAdminService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  // Register deterministic verifier for automated testing without live Firebase credentials
  registerFirebaseTokenVerifier({
    async verifyIdToken(idToken: string) {
      if (idToken === 'valid.firebase.jwt') {
        return {
          uid: 'firebase-uid-shinobi-001',
          email: 'itachi.study@obitoai.academy',
          emailVerified: true,
          name: 'Itachi Study',
        };
      }
      if (idToken === 'expired.firebase.jwt') {
        throw new Error('Firebase ID token has expired.');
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

describe('FIREBASE STAGE 2 AUTHENTICATION Tests', () => {
  it('verifies valid Firebase ID tokens on protected endpoints and preserves stable user ID without duplicates', async () => {
    const res1 = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer valid.firebase.jwt' },
    });
    assert.equal(res1.status, 200);
    const body1 = (await res1.json()) as {
      user: { id: string; email: string; fullName: string };
      profile: { shinobiRank: string };
    };
    assert.equal(body1.user.email, 'itachi.study@obitoai.academy');
    assert.equal(body1.user.fullName, 'Itachi Study');
    assert.ok(body1.user.id.length > 10);

    // Second request with same Firebase UID must return exact same user.id
    const res2 = await fetch(`${baseUrl}/api/profile`, {
      headers: { Authorization: 'Bearer valid.firebase.jwt' },
    });
    assert.equal(res2.status, 200);
    const body2 = (await res2.json()) as { user: { id: string } };
    assert.equal(body2.user.id, body1.user.id);
  });

  it('rejects expired or invalid Firebase ID tokens with 401 on protected endpoints', async () => {
    const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer expired.firebase.jwt' },
    });
    assert.equal(expiredRes.status, 401);

    const invalidRes = await fetch(`${baseUrl}/api/profile`, {
      headers: { Authorization: 'Bearer forged.token.value' },
    });
    assert.equal(invalidRes.status, 401);
  });
});
