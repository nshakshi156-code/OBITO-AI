import type { Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  awardProgressionEvent,
  equipRewardCosmetic,
  getRankWorkspace,
  purchaseShopReward,
} from '../services/rankEngineService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const awardSchema = z.object({
  idempotencyKey: z.string().min(3).max(180),
  sourceModule: z.enum([
    'curriculum',
    'sharingan-ai',
    'obito-socrates',
    'kamui-library',
    'scrolls',
    'shinobi-missions',
    'tsukuyomi',
    'hokage-exam',
    'training-ground',
    'shinobi-quest',
    'shinobi-arcade',
  ]),
  activityType: z.string().min(1).max(80),
  xpAmount: z.number().int().min(1).max(300),
  coinsAmount: z.number().int().min(0).max(200).optional(),
  description: z.string().min(1).max(300),
  accuracyPercent: z.number().min(0).max(100).optional(),
});

const rewardActionSchema = z.object({
  rewardId: z.string().min(1),
});

export function getRankWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  res.json(getRankWorkspace(resolveOwnerKey(req)));
}

export async function postAwardEventHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = awardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid XP event.' });
    return;
  }
  const result = await awardProgressionEvent(resolveOwnerKey(req), {
    ...parsed.data,
    authUserId: req.auth?.user.id,
  });
  res.json(result);
}

export function postPurchaseRewardHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = rewardActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid rewardId is required.' });
    return;
  }
  const result = purchaseShopReward(resolveOwnerKey(req), parsed.data.rewardId);
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}

export function postEquipRewardHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = rewardActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid rewardId is required.' });
    return;
  }
  const result = equipRewardCosmetic(resolveOwnerKey(req), parsed.data.rewardId);
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}
