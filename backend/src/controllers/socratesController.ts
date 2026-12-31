import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  deleteSocratesSession,
  endSocratesSession,
  getSessionAndMessages,
  getSocratesStats,
  listSocratesSessions,
  requestSocratesHint,
  respondInSocratesSession,
  startSocratesSession,
  toggleSocratesMode,
} from '../services/socratesService';

const startSchema = z.object({
  grade: z.string().trim().min(1, 'Grade is required.').max(60),
  subject: z.string().trim().min(1, 'Subject is required.').max(80),
  topic: z.string().trim().min(2, 'Topic is required.').max(200),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  language: z.string().trim().min(1).max(40).default('English'),
  objective: z.string().trim().max(300).optional(),
});

const respondSchema = z.object({
  answer: z.string().trim().min(1, 'Please enter your response.').max(3000),
  language: z.string().trim().max(40).optional(),
});

const hintSchema = z.object({
  hintLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

const modeSchema = z.object({
  mode: z.enum(['socratic', 'direct']),
});

function resolveOwnerKey(req: AuthenticatedRequest): { ownerKey: string; userId?: string } {
  if (req.auth?.user?.id) {
    return { ownerKey: req.auth.user.id, userId: req.auth.user.id };
  }
  const clientKey = req.headers['x-shinobi-client'];
  if (typeof clientKey === 'string' && clientKey.trim().length > 0) {
    return { ownerKey: clientKey.trim().slice(0, 100) };
  }
  return { ownerKey: 'default' };
}

export async function getSessions(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { ownerKey } = resolveOwnerKey(req);
    const [sessions, stats] = await Promise.all([
      listSocratesSessions(ownerKey),
      getSocratesStats(ownerKey),
    ]);
    res.json({ sessions, stats });
  } catch (error) {
    next(error);
  }
}

export async function getSessionDetail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { ownerKey } = resolveOwnerKey(req);
    const detail = await getSessionAndMessages(String(req.params.id), ownerKey);
    if (!detail) {
      res.status(404).json({ message: 'Session not found.' });
      return;
    }
    res.json(detail);
  } catch (error) {
    next(error);
  }
}

export async function postStartSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = startSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid session setup.' });
      return;
    }
    const { ownerKey, userId } = resolveOwnerKey(req);
    const result = await startSocratesSession({
      ownerKey,
      userId,
      ...parsed.data,
    });
    res.status(201).json(result);
  } catch (error) {
    if (error instanceof AiProviderError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}

export async function postRespond(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = respondSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid response.' });
      return;
    }
    const { ownerKey } = resolveOwnerKey(req);
    const result = await respondInSocratesSession({
      sessionId: String(req.params.id),
      ownerKey,
      answer: parsed.data.answer,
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

export async function postHint(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = hintSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'hintLevel must be 1, 2, or 3.' });
      return;
    }
    const { ownerKey } = resolveOwnerKey(req);
    const result = await requestSocratesHint({
      sessionId: String(req.params.id),
      ownerKey,
      hintLevel: parsed.data.hintLevel,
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

export async function postMode(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = modeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'mode must be socratic or direct.' });
      return;
    }
    const { ownerKey } = resolveOwnerKey(req);
    const result = await toggleSocratesMode({
      sessionId: String(req.params.id),
      ownerKey,
      mode: parsed.data.mode,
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

export async function postEndSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { ownerKey } = resolveOwnerKey(req);
    const result = await endSocratesSession({
      sessionId: String(req.params.id),
      ownerKey,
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

export async function removeSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { ownerKey } = resolveOwnerKey(req);
    await deleteSocratesSession(String(req.params.id), ownerKey);
    res.json({ message: 'Session deleted.' });
  } catch (error) {
    next(error);
  }
}
