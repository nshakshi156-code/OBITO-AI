export type FirebaseAuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface FirebaseConfigValidationResult {
  valid: boolean;
  missingKeys: string[];
  matchesExpectedProject: boolean;
  expectedProjectId: string;
  actualProjectId: string | null;
}

export interface FirebaseAuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  providerIds: string[];
}

export interface FirebaseAuthSnapshot {
  status: FirebaseAuthStatus;
  user: FirebaseAuthUserSummary | null;
  configured: boolean;
  error: string | null;
}
