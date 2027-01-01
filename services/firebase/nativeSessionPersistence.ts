import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SESSION_META_KEY = 'obito_ai_persisted_session_v1';
function sessionKey(uid?: string): string {
  return uid ? `${SESSION_META_KEY}_${sanitizeKey(uid)}` : SESSION_META_KEY;
}

export interface PersistedSessionMeta {
  uid: string;
  email: string | null;
  displayName: string | null;
  fullName?: string;
  username?: string | null;
  photoURL?: string | null;
  onboardingCompleted: boolean;
  updatedAt: string;
}

function sanitizeKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

/**
 * Saves encrypted session & onboarding metadata on Android/iOS (expo-secure-store)
 * or localStorage on Web so completed students never re-enter onboarding on restart.
 */
export async function savePersistedSession(meta: PersistedSessionMeta): Promise<void> {
  const serialized = JSON.stringify({
    ...meta,
    updatedAt: new Date().toISOString(),
  });
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(sessionKey(meta.uid), serialized);
        window.localStorage.removeItem(SESSION_META_KEY);
      }
      return;
    }
    await SecureStore.setItemAsync(sessionKey(meta.uid), serialized);
    await SecureStore.deleteItemAsync(SESSION_META_KEY).catch(() => undefined);
  } catch {
    // Non-fatal: storage may be unavailable in restricted sandboxes
  }
}

export async function loadPersistedSession(uid?: string): Promise<PersistedSessionMeta | null> {
  try {
    let raw: string | null = null;
    const key = sessionKey(uid);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        raw = window.localStorage.getItem(key);
        if (!raw && !uid) raw = window.localStorage.getItem(SESSION_META_KEY);
      }
    } else {
      raw = await SecureStore.getItemAsync(key);
      if (!raw && !uid) raw = await SecureStore.getItemAsync(SESSION_META_KEY);
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSessionMeta>;
    if (typeof parsed.uid !== 'string' || !parsed.uid) return null;
    return {
      uid: parsed.uid,
      email: typeof parsed.email === 'string' ? parsed.email : null,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : null,
      fullName: typeof parsed.fullName === 'string' ? parsed.fullName : undefined,
      username: typeof parsed.username === 'string' ? parsed.username : null,
      photoURL: typeof parsed.photoURL === 'string' ? parsed.photoURL : null,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function clearPersistedSession(uid?: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(SESSION_META_KEY);
        if (uid) window.localStorage.removeItem(sessionKey(uid));
      }
      return;
    }
    await SecureStore.deleteItemAsync(sanitizeKey(SESSION_META_KEY));
    if (uid) await SecureStore.deleteItemAsync(sessionKey(uid));
  } catch {
    // Non-fatal
  }
}
