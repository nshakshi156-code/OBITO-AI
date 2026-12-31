import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { getFirebaseAdminStatus } from './firebaseAdminService';

export const FIRESTORE_COLLECTIONS = [
  'users',
  'userProfiles',
  'learningProgress',
  'subjects',
  'chapters',
  'missions',
  'examResults',
  'achievements',
  'userRanks',
  'savedProjects',
  'notifications',
  'communityPosts',
  'userSettings',
] as const;

export type FirestoreCollectionName = (typeof FIRESTORE_COLLECTIONS)[number];

export interface FirestoreDocument {
  id: string;
  uid: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface IFirestoreBackendAdapter {
  isLive(): boolean;
  getDoc(collection: FirestoreCollectionName, docId: string): Promise<FirestoreDocument | null>;
  setDoc(collection: FirestoreCollectionName, docId: string, doc: FirestoreDocument): Promise<void>;
  listDocsByUid(
    collection: FirestoreCollectionName,
    uid: string,
    limitCount: number,
    offset: number
  ): Promise<FirestoreDocument[]>;
  deleteDoc(collection: FirestoreCollectionName, docId: string): Promise<void>;
}

const memoryFirestore = new Map<string, Map<string, FirestoreDocument>>();

function getMemoryCol(col: string): Map<string, FirestoreDocument> {
  let map = memoryFirestore.get(col);
  if (!map) {
    map = new Map();
    memoryFirestore.set(col, map);
  }
  return map;
}

const fallbackAdapter: IFirestoreBackendAdapter = {
  isLive: () => false,
  async getDoc(col, docId) {
    return getMemoryCol(col).get(docId) ?? null;
  },
  async setDoc(col, docId, data) {
    getMemoryCol(col).set(docId, data);
  },
  async listDocsByUid(col, uid, limitCount, offset) {
    const all = Array.from(getMemoryCol(col).values())
      .filter((d) => d.uid === uid)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return all.slice(offset, offset + limitCount);
  },
  async deleteDoc(col, docId) {
    getMemoryCol(col).delete(docId);
  },
};

function getLiveFirestoreAdapter(): IFirestoreBackendAdapter {
  const status = getFirebaseAdminStatus();
  if (!status.configured || !getApps().length) {
    return fallbackAdapter;
  }

  const db = getFirestore();
  return {
    isLive: () => true,
    async getDoc(col, docId) {
      const snap = await db.collection(col).doc(docId).get();
      return snap.exists ? (snap.data() as FirestoreDocument) : null;
    },
    async setDoc(col, docId, data) {
      await db.collection(col).doc(docId).set(data, { merge: true });
    },
    async listDocsByUid(col, uid, limitCount, offset) {
      const snap = await db
        .collection(col)
        .where('uid', '==', uid)
        .orderBy('updatedAt', 'desc')
        .offset(offset)
        .limit(limitCount)
        .get();
      return snap.docs.map((d) => d.data() as FirestoreDocument);
    },
    async deleteDoc(col, docId) {
      await db.collection(col).doc(docId).delete();
    },
  };
}

let customAdapter: IFirestoreBackendAdapter | null = null;

export function setFirestoreBackendAdapter(adapter: IFirestoreBackendAdapter | null): void {
  customAdapter = adapter;
}

function activeAdapter(): IFirestoreBackendAdapter {
  return customAdapter ?? getLiveFirestoreAdapter();
}

export function getFirestoreBackendStatus() {
  const adapter = activeAdapter();
  return {
    liveFirestoreConnected: adapter.isLive(),
    collectionsCount: FIRESTORE_COLLECTIONS.length,
    collections: [...FIRESTORE_COLLECTIONS],
  };
}

export async function upsertOwnedFirestoreDoc(
  col: FirestoreCollectionName,
  docId: string,
  uid: string,
  payload: Record<string, unknown>
): Promise<FirestoreDocument> {
  const adapter = activeAdapter();
  const existing = await adapter.getDoc(col, docId);
  if (existing && existing.uid !== uid) {
    throw new Error('Forbidden: you do not own this Firestore document.');
  }

  const doc: FirestoreDocument = {
    ...payload,
    id: docId,
    uid,
    updatedAt: new Date().toISOString(),
  };
  await adapter.setDoc(col, docId, doc);
  return doc;
}

export async function getOwnedFirestoreDoc(
  col: FirestoreCollectionName,
  docId: string,
  uid: string
): Promise<FirestoreDocument | null> {
  const adapter = activeAdapter();
  const existing = await adapter.getDoc(col, docId);
  if (!existing) return null;
  if (existing.uid !== uid && col !== 'communityPosts' && col !== 'subjects' && col !== 'chapters') {
    throw new Error('Forbidden: you do not have access to this private document.');
  }
  return existing;
}

export async function listOwnedFirestoreDocs(
  col: FirestoreCollectionName,
  uid: string,
  limitCount = 20,
  offset = 0
): Promise<FirestoreDocument[]> {
  return activeAdapter().listDocsByUid(
    col,
    uid,
    Math.max(1, Math.min(50, limitCount)),
    Math.max(0, offset)
  );
}

export async function deleteOwnedFirestoreDoc(
  col: FirestoreCollectionName,
  docId: string,
  uid: string
): Promise<boolean> {
  const adapter = activeAdapter();
  const existing = await adapter.getDoc(col, docId);
  if (!existing) return false;
  if (existing.uid !== uid) {
    throw new Error('Forbidden: only the owner can delete this document.');
  }
  await adapter.deleteDoc(col, docId);
  return true;
}
