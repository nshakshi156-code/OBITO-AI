import {
  deleteObject,
  getDownloadURL,
  getMetadata,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';

import { getFirebaseAuthInstance, getFirebaseStorageInstance } from './client';
import { firestoreService } from './firestoreService';

export const FIREBASE_STORAGE_FOLDERS = [
  'profile-images',
  'learning-materials',
  'subject-resources',
  'project-files',
  'community-media',
  'achievement-media',
  'temporary-uploads',
] as const;

export type FirebaseStorageFolder = (typeof FIREBASE_STORAGE_FOLDERS)[number];

export const MODULE_STORAGE_FOLDERS = {
  dashboard: 'profile-images',
  curriculum: 'subject-resources',
  'kamui-library': 'learning-materials',
  scrolls: 'learning-materials',
  'training-ground': 'project-files',
  'shinobi-quest': 'learning-materials',
  akatsuki: 'community-media',
  'rank-system': 'achievement-media',
} as const satisfies Record<string, FirebaseStorageFolder>;

const ALLOWED_MIME_TYPES: Record<FirebaseStorageFolder, string[]> = {
  'profile-images': ['image/png', 'image/jpeg', 'image/webp'],
  'learning-materials': [
    'application/pdf',
    'text/plain',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/webp',
  ],
  'subject-resources': [
    'application/pdf',
    'text/plain',
    'text/markdown',
    'application/json',
    'image/png',
    'image/jpeg',
  ],
  'project-files': [
    'text/plain',
    'text/javascript',
    'application/json',
    'text/x-python',
    'text/html',
    'text/css',
    'image/png',
    'image/jpeg',
  ],
  'community-media': ['image/png', 'image/jpeg', 'image/webp'],
  'achievement-media': ['image/png', 'image/jpeg', 'image/webp'],
  'temporary-uploads': [
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/json',
  ],
};

const MAX_SIZE_BYTES: Record<FirebaseStorageFolder, number> = {
  'profile-images': 5 * 1024 * 1024,
  'learning-materials': 15 * 1024 * 1024,
  'subject-resources': 15 * 1024 * 1024,
  'project-files': 15 * 1024 * 1024,
  'community-media': 5 * 1024 * 1024,
  'achievement-media': 5 * 1024 * 1024,
  'temporary-uploads': 15 * 1024 * 1024,
};

export interface StorageFileMetadataRecord {
  id: string;
  uid: string;
  folder: FirebaseStorageFolder;
  moduleKey: keyof typeof MODULE_STORAGE_FOLDERS | 'general';
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  downloadUrl: string | null;
  createdAt: string;
}

export interface UploadProgressInfo {
  percent: number;
  bytesTransferred: number;
  totalBytes: number;
}

export interface UploadHandle {
  cancel: () => boolean;
  promise: Promise<StorageFileMetadataRecord>;
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  return cleaned || 'file.bin';
}

export function validateStorageUpload(
  folder: FirebaseStorageFolder,
  mimeType: string,
  sizeBytes: number
): { valid: boolean; error?: string } {
  const allowed = ALLOWED_MIME_TYPES[folder];
  if (!allowed || !allowed.includes(mimeType)) {
    return {
      valid: false,
      error: `Unsupported file type (${mimeType}) for folder ${folder}.`,
    };
  }
  const maxBytes = MAX_SIZE_BYTES[folder];
  if (sizeBytes <= 0 || sizeBytes > maxBytes) {
    return {
      valid: false,
      error: `File size (${sizeBytes} bytes) exceeds limit (${maxBytes} bytes) for ${folder}.`,
    };
  }
  return { valid: true };
}

export const firebaseStorageService = {
  isReady(): boolean {
    return Boolean(getFirebaseStorageInstance());
  },

  buildUserStoragePath(uid: string, folder: FirebaseStorageFolder, fileName: string): string {
    const safeName = `${Date.now()}-${sanitizeFileName(fileName)}`;
    return `${folder}/${uid}/${safeName}`;
  },

  startUpload(params: {
    folder: FirebaseStorageFolder;
    moduleKey?: keyof typeof MODULE_STORAGE_FOLDERS | 'general';
    fileName: string;
    mimeType: string;
    data: Blob | Uint8Array | ArrayBuffer;
    sizeBytes: number;
    onProgress?: (progress: UploadProgressInfo) => void;
  }): UploadHandle {
    const storage = getFirebaseStorageInstance();
    const auth = getFirebaseAuthInstance();
    const uid = auth?.currentUser?.uid;

    if (!storage || !uid) {
      return {
        cancel: () => false,
        promise: Promise.reject(
          new Error('Firebase Storage is not initialized or user is not signed in.')
        ),
      };
    }

    const validation = validateStorageUpload(params.folder, params.mimeType, params.sizeBytes);
    if (!validation.valid) {
      return {
        cancel: () => false,
        promise: Promise.reject(new Error(validation.error || 'Invalid upload.')),
      };
    }

    const storagePath = this.buildUserStoragePath(uid, params.folder, params.fileName);
    const storageRef = ref(storage, storagePath);
    const task: UploadTask = uploadBytesResumable(storageRef, params.data, {
      contentType: params.mimeType,
      customMetadata: {
        uid,
        folder: params.folder,
        moduleKey: params.moduleKey || 'general',
      },
    });

    const promise = new Promise<StorageFileMetadataRecord>((resolve, reject) => {
      task.on(
        'state_changed',
        (snapshot) => {
          const total = snapshot.totalBytes || params.sizeBytes || 1;
          const percent = Math.round((snapshot.bytesTransferred / total) * 100);
          params.onProgress?.({
            percent,
            bytesTransferred: snapshot.bytesTransferred,
            totalBytes: total,
          });
        },
        (err) => {
          reject(err);
        },
        async () => {
          try {
            const downloadUrl = await getDownloadURL(task.snapshot.ref);
            const id = storagePath.replace(/[^a-zA-Z0-9_-]/g, '_');
            const record: StorageFileMetadataRecord = {
              id,
              uid,
              folder: params.folder,
              moduleKey: params.moduleKey || 'general',
              storagePath,
              fileName: sanitizeFileName(params.fileName),
              mimeType: params.mimeType,
              sizeBytes: params.sizeBytes,
              downloadUrl,
              createdAt: new Date().toISOString(),
            };

            if (firestoreService.isReady()) {
              await firestoreService.setUserDoc('savedProjects', id, uid, {
                type: 'storage_file',
                ...record,
              });
            }

            resolve(record);
          } catch (err) {
            reject(err);
          }
        }
      );
    });

    return {
      cancel: () => task.cancel(),
      promise,
    };
  },

  async getDownloadUrlSafe(storagePath: string): Promise<string | null> {
    const storage = getFirebaseStorageInstance();
    if (!storage) return null;
    try {
      const storageRef = ref(storage, storagePath);
      await getMetadata(storageRef);
      return await getDownloadURL(storageRef);
    } catch {
      return null;
    }
  },

  async deleteFileSafe(storagePath: string, firestoreDocId?: string): Promise<boolean> {
    const storage = getFirebaseStorageInstance();
    if (!storage) return false;
    try {
      await deleteObject(ref(storage, storagePath));
      if (firestoreDocId && firestoreService.isReady()) {
        await firestoreService.deleteUserDoc('savedProjects', firestoreDocId);
      }
      return true;
    } catch {
      return false;
    }
  },
};
