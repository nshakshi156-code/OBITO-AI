import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  createGoal,
  DateRangeOption,
  generateLearningReport,
  getRinneganWorkspace,
  incrementGoalProgress,
  runAiLearningAnalysis,
  updateAnalyticsPrivacy,
} from '../services/rinneganService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const goalSchema = z.object({
  title: z.string().trim().min(2, 'Goal title is required.').max(200),
  subject: z.string().max(80).optional(),
  category: z.string().max(60).optional(),
  targetCount: z.number().int().min(1).max(50).optional(),
});

const privacySchema = z.object({
  analyticsPrivate: z.boolean().optional(),
  aiAnalysisEnabled: z.boolean().optional(),
});

const reportSchema = z.object({
  reportType: z.enum(['daily', 'weekly', 'monthly', 'subject', 'exam_prep', 'achievements']),
  subjectFilter: z.string().max(80).optional(),
});

const aiSchema = z.object({
  question: z.string().max(800).optional(),
});

export function getRinneganWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  const rawRange = req.query.range;
  const range: DateRangeOption =
    rawRange === '7d' || rawRange === '90d' ? rawRange : '30d';
  res.json(getRinneganWorkspace(resolveOwnerKey(req), range));
}

export function postCreateGoalHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid goal.' });
    return;
  }
  const goal = createGoal(resolveOwnerKey(req), parsed.data);
  res.status(201).json({ goal });
}

export function postIncrementGoalHandler(req: AuthenticatedRequest, res: Response): void {
  const goal = incrementGoalProgress(resolveOwnerKey(req), String(req.params.id));
  if (!goal) {
    res.status(404).json({ message: 'Goal not found.' });
    return;
  }
  res.json({ goal });
}

export function putAnalyticsPrivacyHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = privacySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid privacy settings.' });
    return;
  }
  const privacy = updateAnalyticsPrivacy(resolveOwnerKey(req), parsed.data);
  res.json({ privacy });
}

export function postGenerateReportHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = reportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid report type.' });
    return;
  }
  const report = generateLearningReport(
    resolveOwnerKey(req),
    parsed.data.reportType,
    parsed.data.subjectFilter
  );
  res.status(201).json({ report });
}

export async function postAiAnalysisHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = aiSchema.safeParse(req.body ?? {});
    const result = await runAiLearningAnalysis(
      resolveOwnerKey(req),
      parsed.success ? parsed.data.question : undefined
    );
    res.json(result);
  } catch (err) {
    if (err instanceof AiProviderError) {
      res.status(err.status).json({ message: err.message, code: err.code });
      return;
    }
    next(err);
  }
}
