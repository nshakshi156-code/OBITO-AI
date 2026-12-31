import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  deleteFirebaseUserFile,
  downloadFirebaseUserFile,
  FIREBASE_STORAGE_FOLDERS,
  type FirebaseStorageFolder,
  getFirebaseStorageStatus,
  listFirebaseUserFiles,
  uploadFirebaseUserFile,
} from '../services/firebaseStorageService';
import {
  deleteAuthorizedFile,
  getAuthorizedFile,
  listOwnerFiles,
  type StorageCategory,
  storeUploadedFile,
} from '../services/storageService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return (
    req.auth?.user.id ??
    (typeof req.headers['x-shinobi-client'] === 'string' && req.headers['x-shinobi-client'].trim()
      ? req.headers['x-shinobi-client'].trim()
      : 'default')
  );
}

const uploadSchema = z.object({
  category: z.enum([
    'avatar',
    'document',
    'pdf',
    'note_attachment',
    'project_screenshot',
    'coding_file',
    'robotics_asset',
  ]),
  originalName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  contentBase64: z.string().min(1),
  isPrivate: z.boolean().optional(),
});

export function listFilesHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const category =
      typeof req.query.category === 'string' ? (req.query.category as StorageCategory) : undefined;
    res.json({ files: listOwnerFiles(resolveOwnerKey(req), category) });
  } catch (err) {
    next(err);
  }
}

export function uploadFileHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = uploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid upload payload.' });
      return;
    }

    const buffer = Buffer.from(parsed.data.contentBase64, 'base64');
    const file = storeUploadedFile(resolveOwnerKey(req), {
      category: parsed.data.category,
      originalName: parsed.data.originalName,
      mimeType: parsed.data.mimeType,
      buffer,
      isPrivate: parsed.data.isPrivate,
    });
    res.status(201).json({ file });
  } catch (err) {
    if (err instanceof Error) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function downloadFileHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { record, buffer } = getAuthorizedFile(resolveOwnerKey(req), String(req.params.id));
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${record.safeName}"`);
    res.send(buffer);
  } catch (err) {
    if (err instanceof Error) {
      const status = err.message.startsWith('Forbidden') ? 403 : 404;
      res.status(status).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function deleteFileHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    deleteAuthorizedFile(resolveOwnerKey(req), String(req.params.id));
    res.json({ deleted: true });
  } catch (err) {
    if (err instanceof Error) {
      const status = err.message.startsWith('Forbidden') ? 403 : 404;
      res.status(status).json({ message: err.message });
      return;
    }
    next(err);
  }
}

const firebaseUploadSchema = z.object({
  folder: z.enum(FIREBASE_STORAGE_FOLDERS),
  moduleKey: z.string().trim().min(1).max(60).optional(),
  originalName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  contentBase64: z.string().min(1),
});

export function firebaseStorageStatusHandler(_req: AuthenticatedRequest, res: Response) {
  res.json(getFirebaseStorageStatus());
}

export async function firebaseUploadHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth?.user.id) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsed = firebaseUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid Firebase upload payload.' });
      return;
    }
    const buffer = Buffer.from(parsed.data.contentBase64, 'base64');
    const file = await uploadFirebaseUserFile(req.auth.user.id, {
      folder: parsed.data.folder,
      moduleKey: parsed.data.moduleKey,
      originalName: parsed.data.originalName,
      mimeType: parsed.data.mimeType,
      buffer,
    });
    res.status(file.duplicate ? 200 : 201).json({ file });
  } catch (err) {
    if (err instanceof Error) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function firebaseListFilesHandler(req: AuthenticatedRequest, res: Response) {
  if (!req.auth?.user.id) {
    res.status(401).json({ message: 'Authentication required.' });
    return;
  }
  const rawFolder = typeof req.query.folder === 'string' ? req.query.folder : undefined;
  const folder =
    rawFolder && (FIREBASE_STORAGE_FOLDERS as readonly string[]).includes(rawFolder)
      ? (rawFolder as FirebaseStorageFolder)
      : undefined;
  res.json({ files: listFirebaseUserFiles(req.auth.user.id, folder) });
}

export async function firebaseDownloadFileHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth?.user.id) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const { record, buffer } = await downloadFirebaseUserFile(req.auth.user.id, String(req.params.id));
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${record.originalName}"`);
    res.send(buffer);
  } catch (err) {
    if (err instanceof Error) {
      const status = err.message.startsWith('Forbidden') ? 403 : 404;
      res.status(status).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function firebaseDeleteFileHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth?.user.id) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    await deleteFirebaseUserFile(req.auth.user.id, String(req.params.id));
    res.json({ deleted: true });
  } catch (err) {
    if (err instanceof Error) {
      const status = err.message.startsWith('Forbidden') ? 403 : 404;
      res.status(status).json({ message: err.message });
      return;
    }
    next(err);
  }
}
