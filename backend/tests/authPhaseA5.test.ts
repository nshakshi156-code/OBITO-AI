import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import express from 'express';
import cookieParser from 'cookie-parser';

import authRoutes from '../src/routes/authRoutes';
import {
  checkUsernameAvailability,
  claimOrChangeUsername,
  normalizeUsername,
  resetUsernameMemoryStoreForTests,
  UsernameServiceError,
  validateUsername,
} from '../src/services/usernameService';

describe('Phase A5 — Globally Unique Username System', () => {
  beforeEach(() => {
    resetUsernameMemoryStoreForTests();
  });

  afterEach(() => {
    resetUsernameMemoryStoreForTests();
  });

  it('normalizes whitespace/case and supports Unicode and common symbols', () => {
    assert.equal(normalizeUsername('  Kakashi_01  '), 'kakashi_01');
    assert.equal(validateUsername('').valid, false);
    assert.equal(validateUsername('a'.repeat(65)).valid, false);
    assert.equal(validateUsername('shinobi.01').valid, true);
    assert.equal(validateUsername('shinobi-01').valid, true);
    assert.equal(validateUsername('shinobi 01').valid, true);
    assert.equal(validateUsername('忍者.学園').valid, true);
    assert.equal(validateUsername('bad/name').valid, false);

    const ok = validateUsername('  Shinobi_07 ');
    assert.equal(ok.valid, true);
    assert.equal(ok.normalized, 'shinobi_07');
    assert.equal(ok.trimmed, 'Shinobi_07');
  });

  it('rejects reserved usernames regardless of case', () => {
    for (const reserved of ['admin', 'SUPPORT', 'System', 'Obito', 'hokage']) {
      const check = validateUsername(reserved);
      assert.equal(check.valid, false, `Expected ${reserved} to be rejected`);
    }
  });

  it('prevents duplicate claims across case variations and hides uid/email in availability checks', async () => {
    const first = await claimOrChangeUsername({ uid: 'uid_alpha', rawUsername: 'Itachi_01' });
    assert.equal(first.normalizedUsername, 'itachi_01');
    assert.equal(first.changed, true);

    const avail = (await checkUsernameAvailability('ITACHI_01')) as unknown as Record<string, unknown>;
    assert.equal(avail.valid, true);
    assert.equal(avail.available, false);
    assert.equal(avail.normalizedUsername, 'itachi_01');
    assert.equal('uid' in avail, false);
    assert.equal('email' in avail, false);

    await assert.rejects(
      () => claimOrChangeUsername({ uid: 'uid_beta', rawUsername: 'itachi_01' }),
      (err: unknown) => err instanceof UsernameServiceError && err.status === 409 && err.code === 'USERNAME_TAKEN'
    );
  });

  it('handles concurrent claims atomically so only one user wins', async () => {
    const results = await Promise.allSettled([
      claimOrChangeUsername({ uid: 'uid_one', rawUsername: 'Minato_Flash' }),
      claimOrChangeUsername({ uid: 'uid_two', rawUsername: 'minato_flash' }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    const err = (rejected[0] as PromiseRejectedResult).reason;
    assert.ok(err instanceof UsernameServiceError);
    assert.equal(err.status, 409);
  });

  it('allows immediate renames, prevents rename conflicts, and releases old mappings', async () => {
    const t0 = new Date('2026-01-01T00:00:00.000Z');
    await claimOrChangeUsername({ uid: 'uid_one', rawUsername: 'naruto_01', now: t0 });
    await claimOrChangeUsername({ uid: 'uid_two', rawUsername: 'sasuke_02', now: t0 });

    const tTooSoon = new Date('2026-01-05T00:00:00.000Z');
    const immediateRename = await claimOrChangeUsername({
      uid: 'uid_one',
      rawUsername: 'naruto_sage',
      now: tTooSoon,
    });
    assert.equal(immediateRename.changed, true);

    // The newly released name can be claimed by another UID.
    await claimOrChangeUsername({ uid: 'uid_three', rawUsername: 'naruto_01', now: tTooSoon });

    // Rename conflict remains protected.
    const tAfterCooldown = new Date('2026-01-20T00:00:00.000Z');
    await assert.rejects(
      () => claimOrChangeUsername({ uid: 'uid_one', rawUsername: 'sasuke_02', now: tAfterCooldown }),
      (err: unknown) => err instanceof UsernameServiceError && err.status === 409 && err.code === 'USERNAME_TAKEN'
    );
    const stillTakenByOne = await checkUsernameAvailability('naruto_01');
    assert.equal(stillTakenByOne.available, false);

    // A later valid rename succeeds and releases the immediately previous mapping.
    const renamed = await claimOrChangeUsername({
      uid: 'uid_one',
      rawUsername: 'kurama_03',
      now: tAfterCooldown,
    });
    assert.equal(renamed.normalizedUsername, 'kurama_03');
    assert.equal(renamed.changed, true);

    const oldAvail = await checkUsernameAvailability('naruto_sage');
    assert.equal(oldAvail.available, true);
  });

  it('rejects unauthorized HTTP claim requests with 401 and rate-limits excessive availability checks', async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/auth', authRoutes);

    const server = app.listen(0);
    try {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
      const base = `http://127.0.0.1:${addr.port}/api/auth`;

      const unauthRes = await fetch(`${base}/username/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'valid_user' }),
      });
      assert.equal(unauthRes.status, 401);

      // Verify rate limiter triggers 429 after max (30) availability checks
      let hit429 = false;
      for (let i = 0; i < 35; i += 1) {
        const res = await fetch(`${base}/check-username?username=test_user_${i}`);
        if (res.status === 429) {
          hit429 = true;
          break;
        }
      }
      assert.equal(hit429, true);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
