import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { registerFirebaseTokenVerifier } from '../src/services/firebaseAdminService';
import { resetStudentProfileMemoryStoreForTests } from '../src/services/studentProfileService';
import { resetUsernameMemoryStoreForTests } from '../src/services/usernameService';

const MODULE_GET_ENDPOINTS = [
  '/api/dashboard',
  '/api/curriculum/grades',
  '/api/ai/status',
  '/api/socrates/sessions',
  '/api/library/resources',
  '/api/scrolls/workspace',
  '/api/missions/workspace',
  '/api/tsukuyomi/workspace',
  '/api/hokage/workspace',
  '/api/labs/workspace',
  '/api/quest/workspace',
  '/api/arcade/workspace',
  '/api/ranks/workspace',
  '/api/leaderboards/workspace',
  '/api/rinnegan/workspace',
  '/api/akatsuki/workspace',
  '/api/central/domain/summary',
  '/api/central/focus-guard/sessions',
];

describe('Phase A8 — Final Auth & 18-Module Security Audit', () => {
  beforeEach(() => {
    resetUsernameMemoryStoreForTests();
    resetStudentProfileMemoryStoreForTests();
    registerFirebaseTokenVerifier({
      async verifyIdToken(token: string) {
        if (token === 'a8-valid-token') {
          return {
            uid: 'a8_uid_1',
            email: 'a8student@obitoai.academy',
            emailVerified: true,
            name: 'A8 Shinobi',
          };
        }
        throw new Error('Token expired or invalid');
      },
    });
  });

  afterEach(() => {
    registerFirebaseTokenVerifier(null);
    resetUsernameMemoryStoreForTests();
    resetStudentProfileMemoryStoreForTests();
  });

  it('rejects expired/invalid tokens with 401 and accepts valid Firebase tokens across module endpoints', async () => {
    const app = createApp();
    const server = app.listen(0);
    try {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
      const base = `http://127.0.0.1:${addr.port}`;

      for (const endpoint of MODULE_GET_ENDPOINTS) {
        const badRes = await fetch(`${base}${endpoint}`, {
          headers: { Authorization: 'Bearer expired.jwt.token' },
        });
        assert.equal(badRes.status, 401, `Expected 401 for expired token on ${endpoint}`);

        const goodRes = await fetch(`${base}${endpoint}`, {
          headers: { Authorization: 'Bearer a8-valid-token' },
        });
        assert.equal(goodRes.status, 200, `Expected 200 for valid token on ${endpoint}`);
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
