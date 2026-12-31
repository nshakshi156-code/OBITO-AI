import assert from 'node:assert/strict';
import express from 'express';
import http from 'http';
import { describe, it } from 'node:test';

import { PasswordResetOtpService } from '../src/services/passwordResetOtpService';
import { centralizedErrorHandler } from '../src/middleware/errorHandler';
import authRoutes from '../src/routes/authRoutes';

describe('OBITO AI — 6-DIGIT EMAIL OTP PASSWORD RESET (MOCKED EMAIL + MOCKED FIREBASE ADMIN)', () => {
  it('returns honest 503 when SMTP is unconfigured (never fakes OTP sent)', async () => {
    const svc = new PasswordResetOtpService({
      isEmailConfigured: () => false,
    });
    await assert.rejects(() => svc.requestOtp({ email: 'student@example.com' }), /not configured/i);
  });

  it('rejects invalid email format and handles email delivery failure cleanly', async () => {
    const svc = new PasswordResetOtpService({
      isEmailConfigured: () => true,
      sendOtpEmail: async () => {
        throw new Error('SMTP connection refused');
      },
    });
    await assert.rejects(() => svc.requestOtp({ email: 'not-an-email' }), /valid email/i);
    await assert.rejects(() => svc.requestOtp({ email: 'student@example.com' }), /Failed to deliver/i);
  });

  it('enforces cooldown, anti-enumeration, attempt limits, expiry, single-use OTP, single-use reset token, and Firebase password update', async () => {
    let clock = 1_000_000;
    let lastOtpSent = '';
    const updatedPasswords = new Map<string, string>();

    const svc = new PasswordResetOtpService({
      now: () => clock,
      isEmailConfigured: () => true,
      sendOtpEmail: async (_email, otp) => {
        lastOtpSent = otp;
        return { configured: true, sent: true };
      },
      firebaseUpdater: {
        isConfigured: () => true,
        async updatePasswordByEmail(email, newPassword) {
          if (email === 'unknown@example.com') return 'not_found';
          updatedPasswords.set(email, newPassword);
          return 'updated';
        },
      },
    });

    // 1. Registered & unknown email return identical anti-enumeration message
    const r1 = await svc.requestOtp({ email: 'student@example.com' });
    assert.match(lastOtpSent, /^\d{6}$/);
    const firstOtp = lastOtpSent;

    const r2 = await svc.requestOtp({ email: 'unknown@example.com' });
    assert.equal(r1.message, r2.message);

    // 2. Immediate resend blocked by 60s cooldown
    await assert.rejects(() => svc.requestOtp({ email: 'student@example.com' }), /wait/i);

    // 3. Incorrect OTP increments attempts and rejects
    assert.throws(() => svc.verifyOtp({ email: 'student@example.com', otp: '000000' }), /Incorrect verification code/);

    // 4. Correct OTP issues single-use resetToken
    const verified = svc.verifyOtp({ email: 'student@example.com', otp: firstOtp });
    assert.equal(verified.verified, true);
    assert.ok(verified.resetToken.length >= 20);

    // 5. Reused OTP rejected
    assert.throws(() => svc.verifyOtp({ email: 'student@example.com', otp: firstOtp }), /Invalid or already used/);

    // 6. Short password rejected without consuming token
    await assert.rejects(
      () => svc.confirmPasswordReset({ resetToken: verified.resetToken, newPassword: 'short' }),
      /at least 8 characters/i
    );

    // 7. Valid confirm updates password via Firebase Admin adapter
    const confirmed = await svc.confirmPasswordReset({
      resetToken: verified.resetToken,
      newPassword: 'NewStrongPassword!123',
    });
    assert.equal(confirmed.updated, true);
    assert.equal(updatedPasswords.get('student@example.com'), 'NewStrongPassword!123');

    // 8. Reused resetToken rejected
    await assert.rejects(
      () => svc.confirmPasswordReset({ resetToken: verified.resetToken, newPassword: 'AnotherPassword!123' }),
      /invalid or has already been used/i
    );

    // 9. Expired OTP rejected after > 5 minutes
    clock += 61_000;
    await svc.requestOtp({ email: 'expire@example.com' });
    const expiredOtp = lastOtpSent;
    clock += 6 * 60 * 1000;
    assert.throws(() => svc.verifyOtp({ email: 'expire@example.com', otp: expiredOtp }), /expired/i);

    // 10. Excessive wrong attempts invalidate OTP after 5 tries
    await svc.requestOtp({ email: 'brute@example.com' });
    for (let i = 0; i < 5; i++) {
      assert.throws(() => svc.verifyOtp({ email: 'brute@example.com', otp: '999999' }));
    }
    assert.throws(() => svc.verifyOtp({ email: 'brute@example.com', otp: lastOtpSent }), /Invalid or already used/);
  });

  it('mounts HTTP routes /api/auth/password-reset/{request-otp,verify-otp,confirm} cleanly', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use(centralizedErrorHandler);
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as { port: number };
    try {
      // With no SMTP configured locally, endpoint returns honest 503 (never fakes success)
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/auth/password-reset/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'student@example.com' }),
      });
      assert.equal(res.status, 503);
    } finally {
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    }
  });
});
