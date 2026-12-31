import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { type Auth, getAuth } from 'firebase/auth';
import { type Firestore, getFirestore, initializeFirestore } from 'firebase/firestore';
import { type FirebaseStorage, getStorage } from 'firebase/storage';

import { firebaseWebConfig, isFirebaseClientConfigured, type FirebaseWebConfig } from './config';

export interface FirebaseClientStatus {
  configured: boolean;
  initialized: boolean;
  projectId: string | null;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;

/**
 * Lazily initializes the Firebase App & Auth SDK when EXPO_PUBLIC_FIREBASE_* is configured.
 * Never throws when unconfigured so guest/offline flows continue seamlessly.
 */
export function getFirebaseAppInstance(
  config: FirebaseWebConfig = firebaseWebConfig
): FirebaseApp | null {
  if (!isFirebaseClientConfigured()) {
    return null;
  }
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(config);
  return cachedApp;
}

export function getFirebaseAuthInstance(): Auth | null {
  if (cachedAuth) return cachedAuth;
  const app = getFirebaseAppInstance();
  if (!app) return null;
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function getFirebaseFirestoreInstance(): Firestore | null {
  if (cachedDb) return cachedDb;
  const app = getFirebaseAppInstance();
  if (!app) return null;
  try {
    cachedDb = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    cachedDb = getFirestore(app);
  }
  return cachedDb;
}

export function getFirebaseStorageInstance(): FirebaseStorage | null {
  if (cachedStorage) return cachedStorage;
  const app = getFirebaseAppInstance();
  if (!app) return null;
  cachedStorage = getStorage(app);
  return cachedStorage;
}

export function getFirebaseClientStatus(): FirebaseClientStatus {
  const configured = isFirebaseClientConfigured();
  return {
    configured,
    initialized: Boolean(cachedApp),
    projectId: firebaseWebConfig.projectId || null,
  };
}
