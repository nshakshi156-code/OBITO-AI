import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  mapGoogleAuthError,
  readGoogleOAuthConfig,
  resolvePostGoogleProfile,
  signInWithGoogleWeb,
  validateGoogleOAuthConfig,
} from '../../services/firebase/googleAuth';

describe('SHINOBI IDENTITY SYSTEM Phase A4 — Google Sign-In Integration Tests', () => {
  it('validates Google OAuth configuration and preserves package/scheme settings', () => {
    const cfg = readGoogleOAuthConfig();
    assert.equal(cfg.androidPackageName, 'com.obitoai.academy');
    assert.equal(cfg.redirectScheme, 'obitoai');

    const emptyCheck = validateGoogleOAuthConfig({
      webClientId: '',
      androidClientId: '',
      androidPackageName: 'com.obitoai.academy',
      redirectScheme: 'obitoai',
    });
    assert.equal(emptyCheck.webReady, false);
    assert.equal(emptyCheck.androidReady, false);
    assert.ok(emptyCheck.missingKeys.includes('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'));

    const readyCheck = validateGoogleOAuthConfig({
      webClientId: '123.apps.googleusercontent.com',
      androidClientId: '456.apps.googleusercontent.com',
      androidPackageName: 'com.obitoai.academy',
      redirectScheme: 'obitoai',
    });
    assert.equal(readyCheck.webReady, true);
    assert.equal(readyCheck.androidReady, true);
  });

  it('handles cancellation, account linking conflicts, and OAuth domain errors safely', () => {
    const cancel = mapGoogleAuthError({ code: 'auth/popup-closed-by-user' });
    assert.equal(cancel.cancelled, true);
    assert.equal(cancel.needsLinking, false);

    const linking = mapGoogleAuthError({ code: 'auth/account-exists-with-different-credential' });
    assert.equal(linking.cancelled, false);
    assert.equal(linking.needsLinking, true);

    const domainErr = mapGoogleAuthError({ code: 'auth/unauthorized-domain' });
    assert.equal(domainErr.cancelled, false);
    assert.ok(domainErr.message.includes('Firebase Console'));
  });

  it('returns unavailable cleanly when Firebase is unconfigured and routes new profiles to onboarding', async () => {
    const outcome = await signInWithGoogleWeb();
    assert.equal(outcome.status, 'unavailable');

    const profilePlan = await resolvePostGoogleProfile({
      uid: 'google-uid-test-1',
      email: 'naruto@obitoai.academy',
      displayName: 'Naruto Uzumaki',
      photoURL: null,
    });
    assert.equal(profilePlan.isNewProfile, true);
    assert.equal(profilePlan.nextRoute, '/onboarding');
  });
});
