import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  claimQuestReward,
  completeQuestNode,
  equipGear,
  getQuestWorkspace,
  launchBossChallenge,
  verifyBossChallengeCompletion,
} from '../services/shinobiQuestService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const completeNodeSchema = z.object({
  answer: z.string().optional(),
});

const verifyBossSchema = z.object({
  testId: z.string().min(1),
});

const equipSchema = z.object({
  itemId: z.string().min(1),
});

export function getQuestWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  res.json(getQuestWorkspace(resolveOwnerKey(req)));
}

export async function postCompleteNodeHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = completeNodeSchema.safeParse(req.body ?? {});
  const result = await completeQuestNode(
    resolveOwnerKey(req),
    String(req.params.nodeId),
    parsed.success ? parsed.data.answer : undefined,
    req.auth?.user.id
  );
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}

export async function postLaunchBossHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await launchBossChallenge(resolveOwnerKey(req), String(req.params.nodeId));
    if ('error' in result) {
      res.status(result.status).json({ message: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function postVerifyBossHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = verifyBossSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid testId is required.' });
    return;
  }
  const result = await verifyBossChallengeCompletion(
    resolveOwnerKey(req),
    String(req.params.nodeId),
    parsed.data.testId,
    req.auth?.user.id
  );
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}

export async function postClaimQuestHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const result = await claimQuestReward(
    resolveOwnerKey(req),
    String(req.params.questId),
    req.auth?.user.id
  );
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}

export function postEquipGearHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = equipSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid itemId is required.' });
    return;
  }
  const result = equipGear(resolveOwnerKey(req), parsed.data.itemId);
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}
