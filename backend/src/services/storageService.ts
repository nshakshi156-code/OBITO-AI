import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type StorageCategory =
  | 'avatar'
  | 'document'
  | 'pdf'
  | 'note_attachment'
  | 'project_screenshot'
  | 'coding_file'
  | 'robotics_asset';

export interface StoredFileRecord {
  id: string;
  ownerKey: string;
  category: StorageCategory;
  originalName: string;
  safeName: string;
  mimeType: string;
  sizeBytes: number;
  isPrivate: boolean;
  createdAt: string;
}

const STORAGE_ROOT = path.resolve(__dirname, '../../storage');

const ALLOWED_MIMES: Record<StorageCategory, string[]> = {
  avatar: ['image/png', 'image/jpeg', 'image/webp'],
  project_screenshot: ['image/png', 'image/jpeg', 'image/webp'],
  note_attachment: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'],
  document: ['application/pdf', 'text/plain', 'text/markdown', 'application/json'],
  pdf: ['application/pdf'],
  coding_file: ['text/plain', 'text/javascript', 'application/json', 'text/x-python', 'text/html', 'text/css'],
  robotics_asset: ['application/json', 'text/plain', 'image/png', 'image/jpeg'],
};

const MAX_SIZE_BYTES: Record<StorageCategory, number> = {
  avatar: 5 * 1024 * 1024,
  project_screenshot: 5 * 1024 * 1024,
  note_attachment: 10 * 1024 * 1024,
  document: 15 * 1024 * 1024,
  pdf: 15 * 1024 * 1024,
  coding_file: 2 * 1024 * 1024,
  robotics_asset: 5 * 1024 * 1024,
};

const fileMetadataStore = new Map<string, StoredFileRecord & { diskPath: string }>();

function sanitizeFilename(raw: string): string {
  const base = path.basename(raw).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 80) || 'file.bin';
}

function sanitizeOwnerSegment(ownerKey: string): string {
  return ownerKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'default';
}

export function storeUploadedFile(
  ownerKey: string,
  input: {
    category: StorageCategory;
    originalName: string;
    mimeType: string;
    buffer: Buffer;
    isPrivate?: boolean;
  }
): StoredFileRecord {
  const allowedMimes = ALLOWED_MIMES[input.category];
  if (!allowedMimes || !allowedMimes.includes(input.mimeType)) {
    throw new Error(`Unsupported file type (${input.mimeType}) for category ${input.category}.`);
  }

  const maxBytes = MAX_SIZE_BYTES[input.category];
  if (input.buffer.length === 0 || input.buffer.length > maxBytes) {
    throw new Error(
      `File size (${input.buffer.length} bytes) exceeds allowed limit (${maxBytes} bytes) for ${input.category}.`
    );
  }

  const id = crypto.randomUUID();
  const safeBase = sanitizeFilename(input.originalName);
  const safeName = `${id}-${safeBase}`;
  const ownerSeg = sanitizeOwnerSegment(ownerKey);
  const targetDir = path.join(STORAGE_ROOT, ownerSeg, input.category);
  fs.mkdirSync(targetDir, { recursive: true });

  const diskPath = path.join(targetDir, safeName);
  const resolvedRoot = path.resolve(STORAGE_ROOT);
  if (!path.resolve(diskPath).startsWith(resolvedRoot)) {
    throw new Error('Invalid storage path.');
  }

  fs.writeFileSync(diskPath, input.buffer);

  const record: StoredFileRecord & { diskPath: string } = {
    id,
    ownerKey,
    category: input.category,
    originalName: safeBase,
    safeName,
    mimeType: input.mimeType,
    sizeBytes: input.buffer.length,
    isPrivate: input.isPrivate !== false,
    createdAt: new Date().toISOString(),
    diskPath,
  };
  fileMetadataStore.set(id, record);

  const { diskPath: _ignored, ...publicRecord } = record;
  return publicRecord;
}

export function listOwnerFiles(ownerKey: string, category?: StorageCategory): StoredFileRecord[] {
  const results: StoredFileRecord[] = [];
  for (const item of fileMetadataStore.values()) {
    if (item.ownerKey !== ownerKey) continue;
    if (category && item.category !== category) continue;
    const { diskPath: _ignored, ...publicRecord } = item;
    results.push(publicRecord);
  }
  return results;
}

export function getAuthorizedFile(ownerKey: string, fileId: string): {
  record: StoredFileRecord;
  buffer: Buffer;
} {
  const item = fileMetadataStore.get(fileId);
  if (!item) {
    throw new Error('File not found.');
  }
  if (item.isPrivate && item.ownerKey !== ownerKey) {
    throw new Error('Forbidden: you do not have access to this private file.');
  }
  if (!fs.existsSync(item.diskPath)) {
    throw new Error('File data missing from storage.');
  }
  const { diskPath: _ignored, ...record } = item;
  return { record, buffer: fs.readFileSync(item.diskPath) };
}

export function deleteAuthorizedFile(ownerKey: string, fileId: string): void {
  const item = fileMetadataStore.get(fileId);
  if (!item) {
    throw new Error('File not found.');
  }
  if (item.ownerKey !== ownerKey) {
    throw new Error('Forbidden: only the owner can delete this file.');
  }
  if (fs.existsSync(item.diskPath)) {
    fs.unlinkSync(item.diskPath);
  }
  fileMetadataStore.delete(fileId);
}
