/**
 * Modular, replaceable frontend Firebase service interfaces (Stage 1 Preparation).
 * Allows gradual migration from custom Express/PostgreSQL endpoints to Firebase in Stage 2+.
 */

export interface FirebaseAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface IFirebaseAuthAdapter {
  getCurrentUser(): Promise<FirebaseAuthUser | null>;
  getIdToken(forceRefresh?: boolean): Promise<string | null>;
  signOut(): Promise<void>;
}

export interface IFirebaseFirestoreAdapter {
  getDocument<T>(collectionPath: string, docId: string): Promise<T | null>;
  setDocument<T extends Record<string, unknown>>(
    collectionPath: string,
    docId: string,
    data: T
  ): Promise<void>;
}

export interface IFirebaseStorageAdapter {
  uploadBytes(
    storagePath: string,
    bytes: Uint8Array,
    contentType: string
  ): Promise<{ path: string; downloadUrl: string }>;
  deleteObject(storagePath: string): Promise<void>;
}
