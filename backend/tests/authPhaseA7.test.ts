import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app';
import {
  registerFirebaseTokenVerifier,
  validateFirebaseAdminStartup,
} from '../src/services/firebaseAdminService';
import { resetUsernameMemoryStoreForTests } from '../src/services/usernameService';

describe('Phase A7 — Firestore Security & Backend Integration', () => {
  beforeEach(() => {
    resetUsernameMemoryStoreForTests();
    registerFirebaseTokenVerifier({
      async verifyIdToken(token: string) {
        if (token === 'token-user-a') {
          return {
            uid: 'uid_user_a',
            email: 'usera@obitoai.academy',
            emailVerified: true,
            name: 'User A',
          };
        }
        if (token === 'token-user-b') {
          return {
            uid: 'uid_user_b',
            email: 'userb@obitoai.academy',
            emailVerified: true,
            name: 'User B',
          };
        }
        if (token === 'expired-token.hdr.sig') {
          throw new Error('Firebase ID token has expired.');
        }
        throw new Error('Invalid Firebase ID token.');
      },
    });
  });

  afterEach(() => {
    registerFirebaseTokenVerifier(null);
    resetUsernameMemoryStoreForTests();
  });

  it('validates Firebase Admin startup safely without crashing when credentials are missing', () => {
    const report = validateFirebaseAdminStartup();
    assert.equal(typeof report.configured, 'boolean');
    assert.ok(Array.isArray(report.missingKeys));
    assert.ok(Array.isArray(report.warnings));
  });

  it('enforces token verification, 401/403 boundaries, module compatibility, and health endpoint', async () => {
    const app = createApp();
    const server = app.listen(0);
    try {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
      const base = `http://127.0.0.1:${addr.port}/api`;

      // 1. Public health endpoint
      const healthRes = await fetch(`${base}/health`);
      assert.equal(healthRes.status, 200);
      const healthJson = (await healthRes.json()) as { status: string; firebase: { configured: boolean } };
      assert.equal(healthJson.status, 'ok');
      assert.equal(typeof healthJson.firebase.configured, 'boolean');

      // 2. Missing token -> 401 on protected routes
      const missingAuthMe = await fetch(`${base}/auth/me`);
      assert.equal(missingAuthMe.status, 401);
      const missingProfile = await fetch(`${base}/profile`);
      assert.equal(missingProfile.status, 401);
      const missingUsernameClaim = await fetch(`${base}/auth/username/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'hacker_01' }),
      });
      assert.equal(missingUsernameClaim.status, 401);

      // 3. Invalid & expired tokens -> 401 on protected and optionalAuth module routes
      const invalidProfile = await fetch(`${base}/profile`, {
        headers: { Authorization: 'Bearer invalid.jwt.token' },
      });
      assert.equal(invalidProfile.status, 401);

      const expiredProfile = await fetch(`${base}/profile`, {
        headers: { Authorization: 'Bearer expired-token.hdr.sig' },
      });
      assert.equal(expiredProfile.status, 401);

      const expiredModule = await fetch(`${base}/dashboard`, {
        headers: { Authorization: 'Bearer expired-token.hdr.sig' },
      });
      assert.equal(expiredModule.status, 401);

      // 4. Valid Firebase token -> 200 on own profile & /api/auth/me
      const validMe = await fetch(`${base}/auth/me`, {
        headers: { Authorization: 'Bearer token-user-a' },
      });
      assert.equal(validMe.status, 200);

      const ownProfile = await fetch(`${base}/profile/uid_user_a`, {
        headers: { Authorization: 'Bearer token-user-a' },
      });
      assert.equal(ownProfile.status, 200);

      // 5. User A accessing User B's profile -> 403 Forbidden
      const crossUserProfile = await fetch(`${base}/profile/uid_user_b`, {
        headers: { Authorization: 'Bearer token-user-a' },
      });
      assert.equal(crossUserProfile.status, 403);
      const crossJson = (await crossUserProfile.json()) as { code?: string };
      assert.equal(crossJson.code, 'FORBIDDEN_CROSS_USER_ACCESS');

      // 6. Unauthorized username overwrite -> 409 when User B tries to claim User A's username
      const claimA = await fetch(`${base}/auth/username/claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-user-a',
        },
        body: JSON.stringify({ username: 'obito_phase7_a' }),
      });
      assert.equal(claimA.status, 200);

      const claimBConflict = await fetch(`${base}/auth/username/claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-user-b',
        },
        body: JSON.stringify({ username: 'obito_phase7_a' }),
      });
      assert.equal(claimBConflict.status, 409);

      // 7. Existing module compatibility (guest mode without token still works on optionalAuth routes)
      const guestDashboard = await fetch(`${base}/dashboard`);
      assert.equal(guestDashboard.status, 200);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
