import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import { resolveUserId, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { completeDailyMissionTask, getDashboardData } from '../services/dashboardService';

const completeMissionSchema = z.object({
  missionId: z.string().uuid('Valid missionId is required.'),
});

export async function getDashboard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = await resolveUserId(req);
    const data = await getDashboardData(userId);
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function completeMission(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = await resolveUserId(req);
    const parsed = completeMissionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid missionId.' });
      return;
    }

    const result = await completeDailyMissionTask(userId, parsed.data.missionId);
    if (!result) {
      res.status(404).json({ message: 'Mission not found.' });
      return;
    }
    res.json(result);
  } catch (error) {
    next(error);
  }
}
