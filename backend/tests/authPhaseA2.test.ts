import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getFirebaseApp } from '../../services/firebase/firebaseApp';
import {
  getCurrentFirebaseUser,
  getFirebaseIdToken,
  observeAuthState,
  refreshFirebaseAuthState,
  signOutFirebase,
} from '../../services/firebase/firebaseAuth';
import {
  EXPECTED_FIREBASE_PROJECT_ID,
  validateFirebaseWebConfig,
} from '../../services/firebase/firebaseConfig';
import {
  normalizeUsername,
  validateUsernameFormat,
} from '../../services/firebase/identityContracts';

describe('SHINOBI IDENTITY SYSTEM Phase A2 — Firebase Auth Connection Tests', () => {
  it('validates Firebase web configuration and detects missing keys / project ID mismatch', () => {
    const emptyValidation = validateFirebaseWebConfig({
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
    });
    assert.equal(emptyValidation.valid, false);
    assert.equal(emptyValidation.expectedProjectId, EXPECTED_FIREBASE_PROJECT_ID);
    assert.ok(emptyValidation.missingKeys.includes('EXPO_PUBLIC_FIREBASE_API_KEY'));

    const validShape = validateFirebaseWebConfig({
      apiKey: 'AIzaTestKey',
      authDomain: 'obito-ai---the-shinobi-academy.firebaseapp.com',
      projectId: EXPECTED_FIREBASE_PROJECT_ID,
      storageBucket: 'obito-ai---the-shinobi-academy.appspot.com',
      messagingSenderId: '123456',
      appId: '1:123456:web:abcdef',
    });
    assert.equal(validShape.valid, true);
    assert.equal(validShape.matchesExpectedProject, true);
  });

  it('returns null safely from getFirebaseApp when configuration is invalid', () => {
    const app = getFirebaseApp({
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
    });
    assert.equal(app, null);
  });

  it('normalizes and validates student usernames and blocks reserved handles', () => {
    assert.equal(normalizeUsername('  Obito_Uchiha '), 'obito_uchiha');
    assert.equal(validateUsernameFormat('admin').valid, false);
    assert.equal(validateUsernameFormat('itachi.study99').valid, true);
    assert.equal(validateUsernameFormat('itachi_study99').valid, true);
  });

  it('handles unconfigured auth observer, current user, token, refresh, and logout safely', async () => {
    let observedUser: unknown = 'unset';
    const unsub = observeAuthState((u) => {
      observedUser = u;
    });
    assert.equal(observedUser, null);
    unsub();

    assert.equal(getCurrentFirebaseUser(), null);
    assert.equal(await getFirebaseIdToken(), null);
    assert.equal(await refreshFirebaseAuthState(), null);
    await signOutFirebase();
  });
});
