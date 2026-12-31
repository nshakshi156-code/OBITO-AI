import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';
import { hashPassword, verifyPassword } from '../src/services/authService';

let server: http.Server;
let baseUrl = '';
let dbReady = false;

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

  try {
    await pool.query('SELECT 1 FROM users LIMIT 1');
    dbReady = true;
  } catch {
    dbReady = false;
  }
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

describe('OBITO AI Phase 03 Auth & Security Tests', () => {
  it('hashes passwords with Argon2id and verifies correctly', async () => {
    const hash = await hashPassword('Shinobi#2026');
    assert.ok(hash.startsWith('$argon2id$'), 'Expected Argon2id hash prefix');
    assert.equal(await verifyPassword(hash, 'Shinobi#2026'), true);
    assert.equal(await verifyPassword(hash, 'WrongPassword1!'), false);
  });

  it('returns 200 on health check', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string };
    assert.equal(body.status, 'ok');
  });

  it('rejects unauthorized requests to protected endpoints', async () => {
    const meRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(meRes.status, 401);

    const profileRes = await fetch(`${baseUrl}/api/profile`);
    assert.equal(profileRes.status, 401);

    const onboardingRes = await fetch(`${baseUrl}/api/onboarding`);
    assert.equal(onboardingRes.status, 200);
  });

  it('rejects invalid registration payloads (invalid email, weak password, missing terms)', async () => {
    const badEmail = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Shinobi',
        username: 'test_shinobi',
        email: 'not-an-email',
        password: 'StrongPassword1!',
        termsAccepted: true,
      }),
    });
    assert.equal(badEmail.status, 400);

    const emptyPw = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Shinobi',
        username: 'test_shinobi',
        email: 'test@obitoai.academy',
        password: '',
        termsAccepted: true,
      }),
    });
    assert.equal(emptyPw.status, 400);

    const noTerms = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Shinobi',
        username: 'test_shinobi',
        email: 'test@obitoai.academy',
        password: 'StrongPassword1!',
        termsAccepted: false,
      }),
    });
    assert.equal(noTerms.status, 400);
  });

  it('rejects technically invalid username format on availability check', async () => {
    const res = await fetch(`${baseUrl}/api/auth/check-username?username=${encodeURIComponent('bad/name')}`);
    assert.equal(res.status, 400);
  });

  it('runs full PostgreSQL registration, duplicate rejection, login, profile, and logout flow when DB is configured', async (t) => {
    if (!dbReady) {
      t.skip('PostgreSQL obito_ai database not migrated/configured in backend/.env yet');
      return;
    }

    const suffix = Date.now();
    const email = `shinobi_${suffix}@obitoai.academy`;
    const username = `shinobi_${suffix}`;
    const password = 'Shinobi#2026!';

    // 1. Valid registration
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Obito Test',
        username,
        email,
        password,
        termsAccepted: true,
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = (await regRes.json()) as {
      token: string;
      profile: { shinobiRank: string; xp: number; learningStreak: number };
    };
    assert.ok(regBody.token.length > 20);
    assert.equal(regBody.profile.shinobiRank, 'Academy Student');
    assert.equal(regBody.profile.xp, 0);

    // 2. Duplicate email rejection
    const dupEmailRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Another User',
        username: `other_${suffix}`,
        email,
        password,
        termsAccepted: true,
      }),
    });
    assert.equal(dupEmailRes.status, 409);

    // 3. Duplicate username rejection
    const dupUserRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Another User',
        username,
        email: `other_${suffix}@obitoai.academy`,
        password,
        termsAccepted: true,
      }),
    });
    assert.equal(dupUserRes.status, 409);

    // 4. Incorrect password login
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'WrongPassword1!', rememberMe: true }),
    });
    assert.equal(badLogin.status, 401);

    // 5. Valid login + HttpOnly cookie
    const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, rememberMe: true }),
    });
    assert.equal(goodLogin.status, 200);
    const setCookie = goodLogin.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('HttpOnly'), 'Expected HttpOnly session cookie');
    const loginBody = (await goodLogin.json()) as { token: string };

    // 6. Protected route access
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(meRes.status, 200);

    // 7. Logout invalidates session
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(afterLogoutMe.status, 401);

    // Cleanup test user
    await pool.query('DELETE FROM users WHERE LOWER(email) = LOWER($1)', [email]);
  });
});
