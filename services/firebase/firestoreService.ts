import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import { getFirebaseAuthInstance, getFirebaseFirestoreInstance } from './client';
import type { FirestoreCollectionName } from './firestoreModels';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        clean[key] = stripUndefinedDeep(val);
      }
    }
    return clean as T;
  }
  return value;
}

/**
 * Modular Cloud Firestore data-access service isolated by Firebase UID.
 * Gracefully returns null/empty when Firebase client keys are not yet configured.
 */
export const firestoreService = {
  isReady(): boolean {
    return Boolean(getFirebaseFirestoreInstance());
  },

  async getUserDoc<T>(col: FirestoreCollectionName, docId: string): Promise<T | null> {
    if (col === 'users') {
      const uid = getFirebaseAuthInstance()?.currentUser?.uid;
      if (!uid || uid !== docId) return null;
    }
    const db = getFirebaseFirestoreInstance();
    if (!db) return null;
    const snap = await getDoc(doc(db, col, docId));
    return snap.exists() ? (snap.data() as T) : null;
  },

  async setUserDoc<T extends Record<string, unknown>>(
    col: FirestoreCollectionName,
    docId: string,
    uid: string,
    data: T
  ): Promise<boolean> {
    if (col === 'users' && getFirebaseAuthInstance()?.currentUser?.uid !== uid) {
      return false;
    }
    const db = getFirebaseFirestoreInstance();
    if (!db) return false;
    const sanitized = stripUndefinedDeep({
      ...data,
      uid,
      updatedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, col, docId), sanitized, { merge: true });
    return true;
  },

  async listUserDocs<T>(
    col: FirestoreCollectionName,
    uid: string,
    maxItems = 25
  ): Promise<T[]> {
    const db = getFirebaseFirestoreInstance();
    if (!db) return [];
    const q = query(
      collection(db, col),
      where('uid', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  },

  async deleteUserDoc(col: FirestoreCollectionName, docId: string): Promise<boolean> {
    const db = getFirebaseFirestoreInstance();
    if (!db) return false;
    await deleteDoc(doc(db, col, docId));
    return true;
  },

  subscribeUserDocs<T>(
    col: FirestoreCollectionName,
    uid: string,
    onData: (items: T[]) => void,
    maxItems = 25
  ): Unsubscribe {
    const db = getFirebaseFirestoreInstance();
    if (!db) {
      onData([]);
      return () => undefined;
    }
    const q = query(
      collection(db, col),
      where('uid', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(maxItems)
    );
    return onSnapshot(q, (snap) => {
      onData(snap.docs.map((d) => d.data() as T));
    });
  },
};
