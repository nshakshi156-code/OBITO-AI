import {
  GoogleAuthProvider,
  linkWithCredential,
  signInWithCredential,
  signInWithPopup,
  type OAuthCredential,
} from 'firebase/auth';

import { initializeFirebaseAuth, mapFirebaseAuthError } from './firebaseAuth';
import type { FirebaseAuthUserSummary } from './firebaseTypes';
import { firestoreService } from './firestoreService';

export interface GoogleOAuthConfig {
  webClientId: string;
  androidClientId: string;
  androidPackageName: string;
  redirectScheme: string;
}

export interface GoogleSignInOutcome {
  status: 'signed_in' | 'cancelled' | 'needs_linking' | 'unavailable';
  user?: FirebaseAuthUserSummary;
  isNewProfile?: boolean;
  nextRoute?: '/welcome' | '/dashboard' | '/onboarding';
  message?: string;
  pendingEmail?: string;
}

export function readGoogleOAuthConfig(): GoogleOAuthConfig {
  return {
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '',
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '',
    androidPackageName: 'com.obitoai.academy',
    redirectScheme: 'obitoai',
  };
}

export function validateGoogleOAuthConfig(
  config: GoogleOAuthConfig = readGoogleOAuthConfig()
): { webReady: boolean; androidReady: boolean; missingKeys: string[] } {
  const missingKeys: string[] = [];
  if (!config.webClientId) missingKeys.push('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
  if (!config.androidClientId) missingKeys.push('EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID');
  return {
    webReady: Boolean(config.webClientId),
    androidReady: Boolean(config.androidClientId && config.webClientId),
    missingKeys,
  };
}

export function mapGoogleAuthError(err: unknown): {
  cancelled: boolean;
  needsLinking: boolean;
  message: string;
} {
  const code = (err as { code?: string } | null)?.code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      cancelled: true,
      needsLinking: false,
      message: 'Google Sign-in was cancelled.',
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      cancelled: false,
      needsLinking: true,
      message:
        'An account already exists with this email. Sign in with your email and password first to link Google safely.',
    };
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/unauthorized-domain') {
    return {
      cancelled: false,
      needsLinking: false,
      message:
        'Google Sign-in is not yet enabled or authorized for this domain in Firebase Console.',
    };
  }
  return {
    cancelled: false,
    needsLinking: false,
    message: mapFirebaseAuthError(err),
  };
}

/**
 * Checks whether a student profile exists in Firestore.
 * Never automatically uses Google's displayName as a globally unique username.
 */
export async function resolvePostGoogleProfile(params: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): Promise<{ isNewProfile: boolean; nextRoute: '/welcome' | '/onboarding' }> {
  if (!firestoreService.isReady()) {
    return { isNewProfile: true, nextRoute: '/onboarding' };
  }
  const existing = await firestoreService.getUserDoc('users', params.uid);
  if (existing) {
    const completed = (existing as { onboardingCompleted?: boolean }).onboardingCompleted === true;
    return {
      isNewProfile: false,
      nextRoute: completed ? '/welcome' : '/onboarding',
    };
  }

  const now = new Date().toISOString();
  await firestoreService.setUserDoc('users', params.uid, params.uid, {
    uid: params.uid,
    email: params.email,
    fullName: params.displayName || 'Shinobi Student',
    photoURL: params.photoURL || null,
    onboardingCompleted: false,
    profileCreatedAt: now,
    profileUpdatedAt: now,
  });

  return { isNewProfile: true, nextRoute: '/onboarding' };
}

export async function signInWithGoogleWeb(): Promise<GoogleSignInOutcome> {
  const auth = initializeFirebaseAuth();
  if (!auth) {
    return {
      status: 'unavailable',
      message: 'Firebase Authentication is not configured in .env yet.',
    };
  }

  const isWeb = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (!isWeb) {
    const oauthCheck = validateGoogleOAuthConfig();
    return {
      status: 'unavailable',
      message: oauthCheck.androidReady
        ? 'Use native Google Sign-In in your Expo Development Build to obtain a Google ID token.'
        : 'Android Google Sign-In requires an Expo Development Build and EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID / ANDROID_CLIENT_ID in .env.',
    };
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);

    const profileRes = await resolvePostGoogleProfile({
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: cred.user.displayName,
      photoURL: cred.user.photoURL,
    });

    return {
      status: 'signed_in',
      user: {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName,
        emailVerified: cred.user.emailVerified,
        providerIds: cred.user.providerData.map((p) => p.providerId),
      },
      isNewProfile: profileRes.isNewProfile,
      nextRoute: profileRes.nextRoute,
    };
  } catch (err) {
    const mapped = mapGoogleAuthError(err);
    if (mapped.cancelled) {
      return { status: 'cancelled', message: mapped.message };
    }
    if (mapped.needsLinking) {
      return { status: 'needs_linking', message: mapped.message };
    }
    throw new Error(mapped.message);
  }
}

export async function signInWithGoogleIdToken(idToken: string): Promise<GoogleSignInOutcome> {
  const auth = initializeFirebaseAuth();
  if (!auth) {
    return { status: 'unavailable', message: 'Firebase Authentication is not configured.' };
  }
  const credential: OAuthCredential = GoogleAuthProvider.credential(idToken);
  const cred = await signInWithCredential(auth, credential);
  const profileRes = await resolvePostGoogleProfile({
    uid: cred.user.uid,
    email: cred.user.email,
    displayName: cred.user.displayName,
    photoURL: cred.user.photoURL,
  });
  return {
    status: 'signed_in',
    user: {
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: cred.user.displayName,
      emailVerified: cred.user.emailVerified,
      providerIds: cred.user.providerData.map((p) => p.providerId),
    },
    isNewProfile: profileRes.isNewProfile,
    nextRoute: profileRes.nextRoute,
  };
}

/**
 * Links a Google credential to the currently authenticated & verified user account.
 */
export async function linkGoogleToCurrentAccount(idToken: string): Promise<void> {
  const auth = initializeFirebaseAuth();
  if (!auth?.currentUser) {
    throw new Error('Sign in with your existing account before linking Google.');
  }
  const credential = GoogleAuthProvider.credential(idToken);
  await linkWithCredential(auth.currentUser, credential);
}
