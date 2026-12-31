import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getApps } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';

import { env } from '../config/env';
import {
  deleteOwnedFirestoreDoc,
  upsertOwnedFirestoreDoc,
} from './firestoreRepository';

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

export interface FirebaseStoredFile {
  id: string;
  uid: string;
  folder: FirebaseStorageFolder;
  moduleKey: string;
  storagePath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
  duplicate?: boolean;
}

export interface IFirebaseStorageAdapter {
  isLive(): boolean;
  putObject(storagePath: string, buffer: Buffer, mimeType: string): Promise<void>;
  getObject(storagePath: string): Promise<Buffer | null>;
  deleteObject(storagePath: string): Promise<void>;
}

const ALLOWED_MIMES: Record<FirebaseStorageFolder, string[]> = {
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

const LOCAL_FALLBACK_ROOT = path.resolve(__dirname, '../../storage/firebase-mirror');
const metadataIndex = new Map<string, FirebaseStoredFile>();

function createFallbackAdapter(): IFirebaseStorageAdapter {
  return {
    isLive: () => false,
    async putObject(storagePath, buffer) {
      const fullPath = path.resolve(LOCAL_FALLBACK_ROOT, storagePath);
      if (!fullPath.startsWith(LOCAL_FALLBACK_ROOT)) {
        throw new Error('Invalid storage path.');
      }
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, buffer);
    },
    async getObject(storagePath) {
      const fullPath = path.resolve(LOCAL_FALLBACK_ROOT, storagePath);
      if (!fullPath.startsWith(LOCAL_FALLBACK_ROOT) || !fs.existsSync(fullPath)) {
        return null;
      }
      return fs.readFileSync(fullPath);
    },
    async deleteObject(storagePath) {
      const fullPath = path.resolve(LOCAL_FALLBACK_ROOT, storagePath);
      if (fullPath.startsWith(LOCAL_FALLBACK_ROOT) && fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    },
  };
}

function getLiveStorageAdapter(): IFirebaseStorageAdapter {
  if (!getApps().length || !env.firebase.storageBucket) {
    return createFallbackAdapter();
  }
  try {
    const bucket = getStorage().bucket(env.firebase.storageBucket);
    return {
      isLive: () => true,
      async putObject(storagePath, buffer, mimeType) {
        await bucket.file(storagePath).save(buffer, {
          contentType: mimeType,
          resumable: false,
        });
      },
      async getObject(storagePath) {
        const file = bucket.file(storagePath);
        const [exists] = await file.exists();
        if (!exists) return null;
        const [buf] = await file.download();
        return buf;
      },
      async deleteObject(storagePath) {
        const file = bucket.file(storagePath);
        const [exists] = await file.exists();
        if (exists) await file.delete();
      },
    };
  } catch {
    return createFallbackAdapter();
  }
}

let customAdapter: IFirebaseStorageAdapter | null = null;

export function setFirebaseStorageAdapter(adapter: IFirebaseStorageAdapter | null): void {
  customAdapter = adapter;
}

function activeAdapter(): IFirebaseStorageAdapter {
  return customAdapter ?? getLiveStorageAdapter();
}

export function getFirebaseStorageStatus() {
  const adapter = activeAdapter();
  return {
    liveStorageConnected: adapter.isLive(),
    bucket: env.firebase.storageBucket || null,
    folders: [...FIREBASE_STORAGE_FOLDERS],
  };
}

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'file.bin';
}

export async function uploadFirebaseUserFile(
  uid: string,
  input: {
    folder: FirebaseStorageFolder;
    moduleKey?: string;
    originalName: string;
    mimeType: string;
    buffer: Buffer;
  }
): Promise<FirebaseStoredFile> {
  const allowed = ALLOWED_MIMES[input.folder];
  if (!allowed || !allowed.includes(input.mimeType)) {
    throw new Error(`Unsupported file type (${input.mimeType}) for folder ${input.folder}.`);
  }
  const maxBytes = MAX_SIZE_BYTES[input.folder];
  if (input.buffer.length === 0 || input.buffer.length > maxBytes) {
    throw new Error(
      `File size (${input.buffer.length} bytes) exceeds allowed limit (${maxBytes} bytes) for ${input.folder}.`
    );
  }

  const sha256 = crypto.createHash('sha256').update(input.buffer).digest('hex');

  // Prevent duplicate uploads for the same user & folder
  for (const existing of metadataIndex.values()) {
    if (existing.uid === uid && existing.folder === input.folder && existing.sha256 === sha256) {
      return { ...existing, duplicate: true };
    }
  }

  const id = crypto.randomUUID();
  const safeName = sanitizeSegment(input.originalName);
  const safeUid = sanitizeSegment(uid);
  const storagePath = `${input.folder}/${safeUid}/${id}-${safeName}`;

  await activeAdapter().putObject(storagePath, input.buffer, input.mimeType);

  const record: FirebaseStoredFile = {
    id,
    uid,
    folder: input.folder,
    moduleKey: input.moduleKey || 'general',
    storagePath,
    originalName: safeName,
    mimeType: input.mimeType,
    sizeBytes: input.buffer.length,
    sha256,
    createdAt: new Date().toISOString(),
  };

  metadataIndex.set(id, record);

  // Sync metadata (never binary data) to Firestore savedProjects collection
  await upsertOwnedFirestoreDoc('savedProjects', `file_${id}`, uid, {
    type: 'storage_file',
    fileId: record.id,
    folder: record.folder,
    moduleKey: record.moduleKey,
    storagePath: record.storagePath,
    originalName: record.originalName,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    sha256: record.sha256,
  });

  return record;
}

export function listFirebaseUserFiles(
  uid: string,
  folder?: FirebaseStorageFolder
): FirebaseStoredFile[] {
  const results: FirebaseStoredFile[] = [];
  for (const item of metadataIndex.values()) {
    if (item.uid !== uid) continue;
    if (folder && item.folder !== folder) continue;
    results.push(item);
  }
  return results;
}

export async function downloadFirebaseUserFile(
  uid: string,
  fileId: string
): Promise<{ record: FirebaseStoredFile; buffer: Buffer }> {
  const record = metadataIndex.get(fileId);
  if (!record) {
    throw new Error('File not found.');
  }
  if (record.uid !== uid) {
    throw new Error('Forbidden: you do not have access to this file.');
  }
  const buffer = await activeAdapter().getObject(record.storagePath);
  if (!buffer) {
    throw new Error('File missing from storage.');
  }
  return { record, buffer };
}

export async function deleteFirebaseUserFile(uid: string, fileId: string): Promise<boolean> {
  const record = metadataIndex.get(fileId);
  if (!record) {
    throw new Error('File not found.');
  }
  if (record.uid !== uid) {
    throw new Error('Forbidden: only the owner can delete this file.');
  }
  await activeAdapter().deleteObject(record.storagePath);
  metadataIndex.delete(fileId);
  await deleteOwnedFirestoreDoc('savedProjects', `file_${fileId}`, uid);
  return true;
}
