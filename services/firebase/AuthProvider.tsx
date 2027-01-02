import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import {
  getFirebaseIdToken,
  observeAuthState,
  refreshFirebaseAuthState,
  signOutFirebase,
} from './firebaseAuth';
import { validateFirebaseWebConfig } from './firebaseConfig';
import type { FirebaseAuthSnapshot } from './firebaseTypes';
import { clearPersistedSession } from './nativeSessionPersistence';
import { useAppStore } from '@/stores/useAppStore';

interface FirebaseAuthContextValue extends FirebaseAuthSnapshot {
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue>({
  status: 'loading',
  user: null,
  configured: false,
  error: null,
  getIdToken: async () => null,
  refresh: async () => {},
  signOut: async () => {},
});

export function FirebaseAuthProvider({ children }: { children: React.ReactNode }) {
  const validation = validateFirebaseWebConfig();
  const [snapshot, setSnapshot] = useState<FirebaseAuthSnapshot>({
    status: validation.valid ? 'loading' : 'unauthenticated',
    user: null,
    configured: validation.valid,
    error: null,
  });

  useEffect(() => {
    if (!validation.valid) {
      setSnapshot({
        status: 'unauthenticated',
        user: null,
        configured: false,
        error: null,
      });
      return;
    }

    let activeUid: string | undefined;
    const unsubscribe = observeAuthState((user, err) => {
      if (activeUid && (err || user?.uid !== activeUid)) {
        useAppStore.getState().clearProtectedSessionState();
        useAppStore.setState({ hasEnteredAcademy: false });
      }
      activeUid = err ? undefined : user?.uid;
      if (err) {
        setSnapshot({
          status: 'error',
          user: null,
          configured: true,
          error: err.message,
        });
        return;
      }
      setSnapshot({
        status: user ? 'authenticated' : 'unauthenticated',
        user,
        configured: true,
        error: null,
      });
    });

    return () => unsubscribe();
  }, [validation.valid]);

  const refresh = useCallback(async () => {
    try {
      const user = await refreshFirebaseAuthState();
      setSnapshot((prev) => ({
        ...prev,
        status: user ? 'authenticated' : 'unauthenticated',
        user,
        error: null,
      }));
    } catch (err) {
      setSnapshot((prev) => ({
        ...prev,
        status: 'error',
        error: err instanceof Error ? err.message : 'Failed to refresh authentication state.',
      }));
    }
  }, []);

  const signOut = useCallback(async () => {
    const uid = snapshot.user?.uid;
    await signOutFirebase();
    await clearPersistedSession(uid);
    useAppStore.getState().clearProtectedSessionState();
    useAppStore.setState({ hasEnteredAcademy: false });
    setSnapshot((prev) => ({
      ...prev,
      status: 'unauthenticated',
      user: null,
      error: null,
    }));
  }, [snapshot.user?.uid]);

  return (
    <FirebaseAuthContext.Provider
      value={{
        ...snapshot,
        getIdToken: getFirebaseIdToken,
        refresh,
        signOut,
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth(): FirebaseAuthContextValue {
  return useContext(FirebaseAuthContext);
}
