import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  addAnnotation,
  addBookmark,
  askLibraryAssistant,
  deleteAnnotation,
  deleteBookmark,
  getLibraryResourceById,
  getMyLibrary,
  searchLibraryResources,
  setDownloadedStatus,
  toggleSaveResource,
  updateReadingProgress,
} from '../services/libraryService';

const progressSchema = z.object({
  pageNumber: z.number().int().min(1),
});

const bookmarkSchema = z.object({
  pageNumber: z.number().int().min(1),
  label: z.string().trim().max(160).optional(),
});

const annotationSchema = z.object({
  pageNumber: z.number().int().min(1),
  highlightText: z.string().trim().max(1000).optional().default(''),
  noteText: z.string().trim().min(1, 'Note cannot be empty.').max(2000),
});

const libraryAiSchema = z.object({
  action: z.enum([
    'summarize',
    'explain_paragraph',
    'questions',
    'revision_notes',
    'concepts',
    'formulas',
    'flashcards',
    'custom',
  ]),
  pageNumber: z.number().int().min(1).optional(),
  customPrompt: z.string().trim().max(1000).optional(),
  language: z.string().trim().min(1).max(40).default('English'),
});

function resolveOwnerKey(req: AuthenticatedRequest): string {
  if (req.auth?.user?.id) {
    return req.auth.user.id;
  }
  const clientKey = req.headers['x-shinobi-client'];
  if (typeof clientKey === 'string' && clientKey.trim().length > 0) {
    return clientKey.trim().slice(0, 100);
  }
  return 'default';
}

export async function listResources(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await searchLibraryResources({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      grade: typeof req.query.grade === 'string' ? req.query.grade : undefined,
      board: typeof req.query.board === 'string' ? req.query.board : undefined,
      subject: typeof req.query.subject === 'string' ? req.query.subject : undefined,
      resourceType: typeof req.query.resourceType === 'string' ? req.query.resourceType : undefined,
      language: typeof req.query.language === 'string' ? req.query.language : undefined,
      availability:
        req.query.availability === 'downloadable' || req.query.availability === 'online'
          ? req.query.availability
          : 'all',
      sort:
        req.query.sort === 'alphabetical' || req.query.sort === 'popular'
          ? req.query.sort
          : 'recent',
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getResource(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const resource = await getLibraryResourceById(String(req.params.id));
    if (!resource) {
      res.status(404).json({ message: 'Library resource not found.' });
      return;
    }
    res.json({ resource });
  } catch (error) {
    next(error);
  }
}

export async function getUserLibrary(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ownerKey = resolveOwnerKey(req);
    const library = await getMyLibrary(ownerKey);
    res.json(library);
  } catch (error) {
    next(error);
  }
}

export async function postToggleSave(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ownerKey = resolveOwnerKey(req);
    const state = await toggleSaveResource(ownerKey, String(req.params.id));
    if (!state) {
      res.status(404).json({ message: 'Resource not found.' });
      return;
    }
    res.json({ state });
  } catch (error) {
    next(error);
  }
}

export async function postProgress(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Valid pageNumber is required.' });
      return;
    }
    const ownerKey = resolveOwnerKey(req);
    const state = await updateReadingProgress(
      ownerKey,
      String(req.params.id),
      parsed.data.pageNumber
    );
    if (!state) {
      res.status(404).json({ message: 'Resource not found.' });
      return;
    }
    res.json({ state });
  } catch (error) {
    next(error);
  }
}

export async function postDownload(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ownerKey = resolveOwnerKey(req);
    const downloaded = req.body?.downloaded !== false;
    const result = await setDownloadedStatus(ownerKey, String(req.params.id), downloaded);
    if (!result.allowed) {
      res.status(403).json({
        message: 'Download is not permitted for this resource due to publisher/copyright licensing.',
      });
      return;
    }
    res.json({ state: result.state });
  } catch (error) {
    next(error);
  }
}

export async function postBookmark(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = bookmarkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid pageNumber is required.' });
    return;
  }
  const ownerKey = resolveOwnerKey(req);
  const bookmark = addBookmark(
    ownerKey,
    String(req.params.id),
    parsed.data.pageNumber,
    parsed.data.label || ''
  );
  res.status(201).json({ bookmark });
}

export async function removeBookmark(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const ownerKey = resolveOwnerKey(req);
  deleteBookmark(ownerKey, String(req.params.bookmarkId));
  res.json({ message: 'Bookmark removed.' });
}

export async function postAnnotation(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = annotationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid note.' });
    return;
  }
  const ownerKey = resolveOwnerKey(req);
  const annotation = addAnnotation(
    ownerKey,
    String(req.params.id),
    parsed.data.pageNumber,
    parsed.data.highlightText,
    parsed.data.noteText
  );
  res.status(201).json({ annotation });
}

export async function removeAnnotation(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const ownerKey = resolveOwnerKey(req);
  deleteAnnotation(ownerKey, String(req.params.annotationId));
  res.json({ message: 'Annotation removed.' });
}

export async function postLibraryAi(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = libraryAiSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid AI request.' });
      return;
    }

    const result = await askLibraryAssistant({
      resourceId: String(req.params.id),
      action: parsed.data.action,
      pageNumber: parsed.data.pageNumber,
      customPrompt: parsed.data.customPrompt,
      language: parsed.data.language,
    });
    res.json(result);
  } catch (error) {
    if (error instanceof AiProviderError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}
