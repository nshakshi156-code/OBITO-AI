import type { Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getArcadeWorkspace, submitArcadeRun } from '../services/shinobiArcadeService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const submitRunSchema = z.object({
  gameId: z.string().min(1),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  level: z.number().int().min(1).max(10),
  score: z.number().int().min(0),
  maxScore: z.number().int().min(1),
  durationSeconds: z.number().int().min(0).max(3600),
  isDailyChallenge: z.boolean().optional(),
});

export function getArcadeWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  res.json(getArcadeWorkspace(resolveOwnerKey(req)));
}

export async function postSubmitArcadeRunHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = submitRunSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid game score submission.' });
    return;
  }
  const result = await submitArcadeRun(
    resolveOwnerKey(req),
    parsed.data,
    req.auth?.user.id
  );
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.status(201).json(result);
}
