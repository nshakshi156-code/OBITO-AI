import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import type { FirebaseApp } from 'firebase/app';

import { getFirebaseApp } from './firebaseApp';
import type { FirebaseAuthUserSummary } from './firebaseTypes';
import { validateUsernameFormat } from './identityContracts';

let cachedAuth: Auth | null = null;
let persistenceConfigured = false;
const verificationRequests = new Map<string, { sentAt: number; pending: boolean; result: Promise<string> }>();

export const VERIFICATION_RESEND_COOLDOWN_MS = 60_000;

function mapFirebaseUser(user: User | null): FirebaseAuthUserSummary | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified,
    providerIds: user.providerData.map((p) => p.providerId),
  };
}

export function validateEmailFormat(raw: string): { valid: boolean; normalized: string; reason?: string } {
  const normalized = raw.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { valid: false, normalized, reason: 'Please enter a valid email address.' };
  }
  return { valid: true, normalized };
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      reason: 'Password must include at least one letter and one number.',
    };
  }
  return { valid: true };
}

export function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'The email address format is invalid.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection.';
    default:
      return err instanceof Error ? err.message : 'Authentication request failed.';
  }
}

export function canResendVerification(nowMs: number = Date.now()): {
  allowed: boolean;
  waitSeconds: number;
} {
  const uid = cachedAuth?.currentUser?.uid;
  const lastVerificationSentAtMs = uid ? verificationRequests.get(uid)?.sentAt ?? 0 : 0;
  const elapsed = nowMs - lastVerificationSentAtMs;
  if (lastVerificationSentAtMs > 0 && elapsed < VERIFICATION_RESEND_COOLDOWN_MS) {
    return {
      allowed: false,
      waitSeconds: Math.ceil((VERIFICATION_RESEND_COOLDOWN_MS - elapsed) / 1000),
    };
  }
  return { allowed: true, waitSeconds: 0 };
}

/**
 * Initializes Firebase Auth singleton once and configures platform-appropriate persistence.
 */
export function initializeFirebaseAuth(): Auth | null {
  if (cachedAuth) return cachedAuth;
  const app = getFirebaseApp();
  if (!app) return null;

  try {
    const isNative =
      typeof navigator !== 'undefined' &&
      (navigator as Navigator & { product?: string }).product === 'ReactNative';
    if (isNative) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const reactNativeAuth = require('firebase/auth') as typeof import('firebase/auth') & {
        initializeAuth: (app: FirebaseApp, deps: { persistence: never }) => Auth;
        getReactNativePersistence: (storage: unknown) => never;
      };
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      cachedAuth = reactNativeAuth.initializeAuth(app, {
        persistence: reactNativeAuth.getReactNativePersistence(AsyncStorage),
      });
    } else {
      const auth = getAuth(app);
      if (!persistenceConfigured) {
        persistenceConfigured = true;
        void setPersistence(auth, browserLocalPersistence).catch(() => {
          // Safe no-op if browser storage is restricted
        });
      }
      cachedAuth = auth;
    }
  } catch {
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

export function observeAuthState(
  callback: (user: FirebaseAuthUserSummary | null, error?: Error) => void
): Unsubscribe {
  const auth = initializeFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(
    auth,
    (user) => callback(mapFirebaseUser(user)),
    (err) => callback(null, err)
  );
}

export function getCurrentFirebaseUser(): FirebaseAuthUserSummary | null {
  const auth = initializeFirebaseAuth();
  return mapFirebaseUser(auth?.currentUser ?? null);
}

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const auth = initializeFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

let signupDraft: { uid: string; fullName: string; username: string } | undefined;

export function clearSignupDraft(uid: string) {
  if (signupDraft?.uid === uid) signupDraft = undefined;
}

export function getSignupDraft(uid?: string) {
  return uid && signupDraft?.uid === uid ? signupDraft : undefined;
}

export async function registerWithEmail(params: {
  fullName: string;
  displayName?: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}): Promise<FirebaseAuthUserSummary> {
  if (params.fullName.trim().length < 2 || params.fullName.trim().length > 120) {
    throw new Error('Full name must be 2–120 characters.');
  }
  if ((params.displayName?.trim().length ?? 0) > 80) {
    throw new Error('Display name must be 80 characters or fewer.');
  }
  const usernameCheck = validateUsernameFormat(params.username);
  if (!usernameCheck.valid) {
    throw new Error(usernameCheck.reason || 'Invalid username.');
  }
  const emailCheck = validateEmailFormat(params.email);
  if (!emailCheck.valid) {
    throw new Error(emailCheck.reason || 'Invalid email.');
  }
  const passCheck = validatePasswordStrength(params.password);
  if (!passCheck.valid) {
    throw new Error(passCheck.reason || 'Weak password.');
  }
  if (params.password !== params.confirmPassword) {
    throw new Error('Passwords do not match.');
  }
  if (!params.acceptedTerms) {
    throw new Error('Please acknowledge the Terms and Privacy Policy.');
  }

  const auth = initializeFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Authentication is not configured in .env yet.');
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, emailCheck.normalized, params.password);
    // The authenticated onboarding endpoint owns profile writes and username claims.
    signupDraft = { uid: cred.user.uid, fullName: params.fullName.trim(), username: usernameCheck.normalized };
    void ensureVerificationEmail(cred.user.uid).catch(() => undefined);
    const { savePersistedSession } = await import('./nativeSessionPersistence');
    await savePersistedSession({
      ...signupDraft, email: cred.user.email, displayName: params.displayName?.trim() || null,
      onboardingCompleted: false, updatedAt: new Date().toISOString(),
    });
    // A failed optional display name update must not turn a created login into a signup error.
    await updateProfile(cred.user, {
      displayName: params.displayName?.trim() || params.fullName.trim().slice(0, 80),
    }).catch(() => undefined);
    return mapFirebaseUser(cred.user)!;
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function loginWithEmail(email: string, password: string): Promise<FirebaseAuthUserSummary> {
  const emailCheck = validateEmailFormat(email);
  if (!emailCheck.valid) {
    throw new Error(emailCheck.reason || 'Invalid email.');
  }
  if (!password) {
    throw new Error('Password is required.');
  }

  const auth = initializeFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Authentication is not configured in .env yet.');
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, emailCheck.normalized, password);
    return mapFirebaseUser(cred.user)!;
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function sendResetEmail(email: string): Promise<void> {
  const emailCheck = validateEmailFormat(email);
  if (!emailCheck.valid) {
    throw new Error(emailCheck.reason || 'Invalid email.');
  }
  const auth = initializeFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Authentication is not configured in .env yet.');
  }
  try {
    await sendPasswordResetEmail(auth, emailCheck.normalized);
  } catch (err) {
    const code = (err as { code?: string } | null)?.code ?? '';
    // Avoid revealing whether an arbitrary email address has an account
    if (code === 'auth/user-not-found') {
      return;
    }
    throw new Error(mapFirebaseAuthError(err));
  }
}

// Share the signup result with the screen, including any failure. Only an
// explicit retry should repeat a failed request during the same session.
export async function ensureVerificationEmail(uid: string, retry = false): Promise<string> {
  const user = initializeFirebaseAuth()?.currentUser;
  if (!user || user.uid !== uid || !user.email) throw new Error('Sign in again to verify your email.');
  if (user.emailVerified) return 'Already verified. Refresh your status to continue.';
  const previous = verificationRequests.get(uid);
  if (previous && (previous.pending || !retry)) return previous.result;
  const cooldown = canResendVerification();
  if (!cooldown.allowed) throw new Error(`Please wait ${cooldown.waitSeconds}s before resending.`);
  const request = { sentAt: 0, pending: true, result: Promise.resolve('') };
  request.result = sendEmailVerification(user).then(() => {
    request.sentAt = Date.now();
    return 'Firebase accepted the request. Check Inbox and Spam for the verification link.';
  }).catch((err: unknown) => {
    throw new Error(mapFirebaseAuthError(err));
  }).finally(() => { request.pending = false; });
  verificationRequests.set(uid, request);
  return request.result;
}

export async function resendVerificationEmail(): Promise<void> {
  const uid = initializeFirebaseAuth()?.currentUser?.uid;
  if (!uid) throw new Error('Sign in first to send a verification email.');
  await ensureVerificationEmail(uid, true);
}

export async function signOutFirebase(): Promise<void> {
  const auth = initializeFirebaseAuth();
  if (!auth) return;
  const uid = auth.currentUser?.uid;
  await signOut(auth);
  signupDraft = undefined;
  if (uid) verificationRequests.delete(uid);
}

export async function refreshFirebaseAuthState(): Promise<FirebaseAuthUserSummary | null> {
  const auth = initializeFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) return null;
  try {
    await user.reload();
    if (user.emailVerified) await user.getIdToken(true);
    return mapFirebaseUser(auth.currentUser);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}
