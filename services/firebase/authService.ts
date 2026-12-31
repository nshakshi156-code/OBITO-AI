import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';

import { getFirebaseAuthInstance } from './client';
import type { FirebaseAuthUser } from './interfaces';

export class FirebaseAuthNotConfiguredError extends Error {
  constructor() {
    super(
      'Firebase Authentication is not configured yet. Add EXPO_PUBLIC_FIREBASE_* variables to .env to enable Firebase sign-in.'
    );
    this.name = 'FirebaseAuthNotConfiguredError';
  }
}

function mapFirebaseUser(user: User | null): FirebaseAuthUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
  };
}

function mapFirebaseAuthError(err: unknown): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Invalid email or password. Please check your credentials.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists.');
    case 'auth/weak-password':
      return new Error('Password is too weak. Use at least 6 characters.');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a few minutes and try again.');
    default:
      return err instanceof Error ? err : new Error('Authentication failed.');
  }
}

export const firebaseAuthService = {
  async register(email: string, password: string, displayName: string): Promise<FirebaseAuthUser> {
    const auth = getFirebaseAuthInstance();
    if (!auth) throw new FirebaseAuthNotConfiguredError();
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
      return {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: displayName.trim() || cred.user.displayName,
      };
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  async login(email: string, password: string): Promise<FirebaseAuthUser> {
    const auth = getFirebaseAuthInstance();
    if (!auth) throw new FirebaseAuthNotConfiguredError();
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return mapFirebaseUser(cred.user)!;
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  async logout(): Promise<void> {
    const auth = getFirebaseAuthInstance();
    if (!auth) return;
    await signOut(auth);
  },

  async sendPasswordReset(email: string): Promise<void> {
    const auth = getFirebaseAuthInstance();
    if (!auth) throw new FirebaseAuthNotConfiguredError();
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  async getIdToken(forceRefresh = false): Promise<string | null> {
    const auth = getFirebaseAuthInstance();
    if (!auth?.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken(forceRefresh);
    } catch {
      return null;
    }
  },

  getCurrentUser(): FirebaseAuthUser | null {
    const auth = getFirebaseAuthInstance();
    return mapFirebaseUser(auth?.currentUser ?? null);
  },

  subscribe(callback: (user: FirebaseAuthUser | null) => void): Unsubscribe {
    const auth = getFirebaseAuthInstance();
    if (!auth) {
      callback(null);
      return () => undefined;
    }
    return onAuthStateChanged(auth, (user) => callback(mapFirebaseUser(user)));
  },
};
