import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  createNote,
  deleteMindMap,
  deleteNote,
  generateFlashcards,
  generateSummary,
  getWorkspace,
  saveMindMap,
  updateFlashcardStatus,
  updateNote,
} from '../services/scrollsService';

const noteSchema = z.object({
  title: z.string().trim().min(1, 'Note title is required.').max(200),
  content: z.string().max(40000).default(''),
  grade: z.string().max(40).optional(),
  board: z.string().max(80).optional(),
  subject: z.string().max(80).optional(),
  chapter: z.string().max(160).optional(),
  attachments: z.array(z.object({ name: z.string(), type: z.string() })).optional(),
  isFavourite: z.boolean().optional(),
  isBookmarked: z.boolean().optional(),
});

const summarySchema = z.object({
  summaryType: z.enum([
    'short',
    'detailed',
    'chapter',
    'exam',
    'important_points',
    'definitions',
    'formula_sheet',
    'revision_notes',
  ]),
  language: z.string().default('English'),
  curriculumId: z.string().optional(),
  noteId: z.string().optional(),
  documentText: z.string().optional(),
  documentName: z.string().optional(),
});

const flashcardGenSchema = z.object({
  language: z.string().default('English'),
  curriculumId: z.string().optional(),
  noteId: z.string().optional(),
  documentText: z.string().optional(),
  documentName: z.string().optional(),
});

const mindMapSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, 'Mind map title is required.').max(200),
  centralTopic: z.string().trim().min(1, 'Central topic is required.').max(200),
  nodes: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      parentId: z.string().nullable(),
      x: z.number(),
      y: z.number(),
      collapsed: z.boolean().optional(),
    })
  ),
  grade: z.string().optional(),
  subject: z.string().optional(),
  chapter: z.string().optional(),
});

function resolveOwnerKey(req: AuthenticatedRequest): string {
  if (req.auth?.user?.id) return req.auth.user.id;
  const clientKey = req.headers['x-shinobi-client'];
  if (typeof clientKey === 'string' && clientKey.trim().length > 0) {
    return clientKey.trim().slice(0, 100);
  }
  return 'default';
}

export function getScrollsWorkspace(req: AuthenticatedRequest, res: Response): void {
  const ownerKey = resolveOwnerKey(req);
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  res.json(getWorkspace(ownerKey, q));
}

export function postCreateNote(req: AuthenticatedRequest, res: Response): void {
  const parsed = noteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid note payload.' });
    return;
  }
  const note = createNote(resolveOwnerKey(req), parsed.data);
  res.status(201).json({ note });
}

export function putUpdateNote(req: AuthenticatedRequest, res: Response): void {
  const note = updateNote(resolveOwnerKey(req), String(req.params.id), req.body);
  if (!note) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }
  res.json({ note });
}

export function removeNote(req: AuthenticatedRequest, res: Response): void {
  const deleted = deleteNote(resolveOwnerKey(req), String(req.params.id));
  if (!deleted) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }
  res.json({ message: 'Note deleted.' });
}

export async function postGenerateSummary(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = summarySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid summary request.' });
      return;
    }
    const summary = await generateSummary(resolveOwnerKey(req), parsed.data);
    res.status(201).json({ summary });
  } catch (error) {
    if (error instanceof AiProviderError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}

export async function postGenerateFlashcards(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = flashcardGenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid flashcard request.' });
      return;
    }
    const flashcards = await generateFlashcards(resolveOwnerKey(req), parsed.data);
    res.status(201).json({ flashcards });
  } catch (error) {
    if (error instanceof AiProviderError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}

export function postFlashcardStatus(req: AuthenticatedRequest, res: Response): void {
  const status = req.body?.status;
  if (status !== 'unseen' && status !== 'understood' && status !== 'needs_revision') {
    res.status(400).json({ message: 'Invalid flashcard status.' });
    return;
  }
  const card = updateFlashcardStatus(resolveOwnerKey(req), String(req.params.id), status);
  if (!card) {
    res.status(404).json({ message: 'Flashcard not found.' });
    return;
  }
  res.json({ card });
}

export function postSaveMindMap(req: AuthenticatedRequest, res: Response): void {
  const parsed = mindMapSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid mind map.' });
    return;
  }
  const mindmap = saveMindMap(resolveOwnerKey(req), parsed.data);
  res.status(201).json({ mindmap });
}

export function removeMindMap(req: AuthenticatedRequest, res: Response): void {
  const deleted = deleteMindMap(resolveOwnerKey(req), String(req.params.id));
  if (!deleted) {
    res.status(404).json({ message: 'Mind map not found.' });
    return;
  }
  res.json({ message: 'Mind map deleted.' });
}
