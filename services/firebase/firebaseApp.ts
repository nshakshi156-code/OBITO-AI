import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';

import { readFirebaseWebConfig, validateFirebaseWebConfig } from './firebaseConfig';
import type { FirebaseWebConfig } from './firebaseTypes';

let cachedFirebaseApp: FirebaseApp | null = null;

/**
 * Initializes the Firebase App singleton once when configuration is valid.
 * Returns null when unconfigured so guest/offline flows never crash.
 */
export function getFirebaseApp(config: FirebaseWebConfig = readFirebaseWebConfig()): FirebaseApp | null {
  const validation = validateFirebaseWebConfig(config);
  if (!validation.valid) {
    return null;
  }
  if (cachedFirebaseApp) {
    return cachedFirebaseApp;
  }
  cachedFirebaseApp = getApps().length > 0 ? getApp() : initializeApp(config);
  return cachedFirebaseApp;
}
