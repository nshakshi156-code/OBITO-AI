import type { FirebaseConfigValidationResult, FirebaseWebConfig } from './firebaseTypes';

export const EXPECTED_FIREBASE_PROJECT_ID = 'obito-ai---the-shinobi-academy';

export function readFirebaseWebConfig(): FirebaseWebConfig {
  return {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
  };
}

export function validateFirebaseWebConfig(
  config: FirebaseWebConfig = readFirebaseWebConfig()
): FirebaseConfigValidationResult {
  const missingKeys: string[] = [];
  if (!config.apiKey) missingKeys.push('EXPO_PUBLIC_FIREBASE_API_KEY');
  if (!config.authDomain) missingKeys.push('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN');
  if (!config.projectId) missingKeys.push('EXPO_PUBLIC_FIREBASE_PROJECT_ID');
  if (!config.appId) missingKeys.push('EXPO_PUBLIC_FIREBASE_APP_ID');

  return {
    valid: missingKeys.length === 0,
    missingKeys,
    matchesExpectedProject: config.projectId === EXPECTED_FIREBASE_PROJECT_ID,
    expectedProjectId: EXPECTED_FIREBASE_PROJECT_ID,
    actualProjectId: config.projectId || null,
  };
}
