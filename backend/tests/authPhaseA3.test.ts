import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canResendVerification,
  loginWithEmail,
  mapFirebaseAuthError,
  registerWithEmail,
  sendResetEmail,
  validateEmailFormat,
  validatePasswordStrength,
} from '../../services/firebase/firebaseAuth';

describe('SHINOBI IDENTITY SYSTEM Phase A3 — Email Registration, Login & Reset Tests', () => {
  it('validates email format and password strength', () => {
    assert.equal(validateEmailFormat('  Test-User@Example.Invalid ').normalized, 'test-user@example.invalid');
    assert.equal(validateEmailFormat('bad-email').valid, false);

    assert.equal(validatePasswordStrength('short').valid, false);
    assert.equal(validatePasswordStrength('onlyletters').valid, false);
    assert.equal(validatePasswordStrength('Shinobi123').valid, true);
  });

  it('maps Firebase auth error codes safely without leaking raw internals', () => {
    assert.ok(mapFirebaseAuthError({ code: 'auth/email-already-in-use' }).includes('already exists'));
    assert.ok(mapFirebaseAuthError({ code: 'auth/wrong-password' }).includes('Invalid email or password'));
    assert.ok(mapFirebaseAuthError({ code: 'auth/network-request-failed' }).includes('Network error'));
  });

  it('rejects mismatched passwords, missing terms, and unconfigured Firebase safely', async () => {
    await assert.rejects(
      () =>
        registerWithEmail({
          fullName: 'Obito',
          username: 'obito99',
          email: 'obito@obitoai.academy',
          password: 'Password1',
          confirmPassword: 'Password2',
          acceptedTerms: true,
        }),
      /do not match/
    );

    await assert.rejects(
      () =>
        registerWithEmail({
          fullName: 'Obito',
          username: 'obito99',
          email: 'obito@obitoai.academy',
          password: 'Password1',
          confirmPassword: 'Password1',
          acceptedTerms: false,
        }),
      /Terms and Privacy/
    );

    await assert.rejects(
      () => loginWithEmail('obito@obitoai.academy', 'Password1'),
      /not configured/
    );

    await assert.rejects(
      () => sendResetEmail('obito@obitoai.academy'),
      /not configured/
    );

    assert.equal(canResendVerification().allowed, true);
  });
});
