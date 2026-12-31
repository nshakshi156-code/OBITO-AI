import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  applyAdaptiveReplan,
  completeMission,
  createMission,
  deleteMission,
  generateAiStudyPlan,
  getMissionsWorkspace,
  MissionOverlapError,
  recordFocusSession,
  rescheduleMission,
  updateMission,
  updatePreferences,
} from '../services/missionsService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const createMissionSchema = z.object({
  planId: z.string().nullable().optional(),
  title: z.string().trim().min(1, 'Mission title is required.').max(200),
  subject: z.string().max(80).optional(),
  chapter: z.string().max(160).optional(),
  topic: z.string().max(160).optional(),
  description: z.string().max(1000).optional(),
  durationMinutes: z.number().int().min(10).max(240).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.').optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM time format.').optional(),
  xpReward: z.number().int().min(10).max(500).optional(),
  sourceModule: z.string().max(60).optional(),
});

const updateMissionSchema = createMissionSchema.partial().extend({
  status: z.enum(['pending', 'in_progress', 'completed']).optional(),
});

const rescheduleSchema = z.object({
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM time format.'),
});

const studyPlanSchema = z.object({
  grade: z.string().trim().min(1).max(40),
  board: z.string().trim().min(1).max(80),
  subjects: z.array(z.string().trim().min(1)).min(1, 'Select at least one subject.'),
  topics: z.array(z.string().trim().min(1)).min(1, 'Enter at least one topic.'),
  goals: z.string().trim().min(1, 'Learning goal is required.').max(500),
  availableDailyMinutes: z.number().int().min(30).max(300),
  preferredDays: z.array(z.string()).default(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']),
  examDates: z.string().max(240).optional(),
  revisionNeeds: z.string().max(400).optional(),
});

const focusSessionSchema = z.object({
  missionId: z.string().nullable().optional(),
  missionTitle: z.string().trim().min(1).max(200),
  durationMinutes: z.number().int().min(1).max(240),
  actualSeconds: z.number().int().min(0).max(86400),
  completed: z.boolean(),
});

const preferencesSchema = z.object({
  breakIntervalMinutes: z.number().int().min(10).max(90).optional(),
  breakDurationMinutes: z.number().int().min(3).max(30).optional(),
  dailyLimitMinutes: z.number().int().min(30).max(480).optional(),
});

export function getWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  const workspace = getMissionsWorkspace(resolveOwnerKey(req));
  res.json(workspace);
}

export function postCreateMission(req: AuthenticatedRequest, res: Response): void {
  const parsed = createMissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid mission data.' });
    return;
  }
  try {
    const mission = createMission(resolveOwnerKey(req), parsed.data);
    res.status(201).json({ mission });
  } catch (err) {
    if (err instanceof MissionOverlapError) {
      res.status(err.status).json({ message: err.message });
      return;
    }
    throw err;
  }
}

export function putUpdateMission(req: AuthenticatedRequest, res: Response): void {
  const parsed = updateMissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid mission update.' });
    return;
  }
  try {
    const mission = updateMission(resolveOwnerKey(req), String(req.params.id), parsed.data);
    if (!mission) {
      res.status(404).json({ message: 'Mission not found.' });
      return;
    }
    res.json({ mission });
  } catch (err) {
    if (err instanceof MissionOverlapError) {
      res.status(err.status).json({ message: err.message });
      return;
    }
    throw err;
  }
}

export function removeMission(req: AuthenticatedRequest, res: Response): void {
  const ok = deleteMission(resolveOwnerKey(req), String(req.params.id));
  if (!ok) {
    res.status(404).json({ message: 'Mission not found.' });
    return;
  }
  res.json({ message: 'Mission deleted.' });
}

export async function postCompleteMission(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const result = await completeMission(
    resolveOwnerKey(req),
    String(req.params.id),
    req.auth?.user.id
  );
  if (!result) {
    res.status(404).json({ message: 'Mission not found.' });
    return;
  }
  res.json(result);
}

export function postRescheduleMission(req: AuthenticatedRequest, res: Response): void {
  const parsed = rescheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid reschedule request.' });
    return;
  }
  try {
    const mission = rescheduleMission(
      resolveOwnerKey(req),
      String(req.params.id),
      parsed.data.dueDate,
      parsed.data.startTime
    );
    if (!mission) {
      res.status(404).json({ message: 'Mission not found.' });
      return;
    }
    res.json({ mission });
  } catch (err) {
    if (err instanceof MissionOverlapError) {
      res.status(err.status).json({ message: err.message });
      return;
    }
    throw err;
  }
}

export async function postGenerateStudyPlan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = studyPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid study plan request.' });
      return;
    }
    const result = await generateAiStudyPlan(resolveOwnerKey(req), parsed.data);
    res.status(201).json(result);
  } catch (err) {
    if (err instanceof AiProviderError) {
      res.status(err.status).json({ message: err.message, code: err.code });
      return;
    }
    next(err);
  }
}

export function postAdaptiveReplan(req: AuthenticatedRequest, res: Response): void {
  const result = applyAdaptiveReplan(resolveOwnerKey(req));
  res.json(result);
}

export function postRecordFocusSession(req: AuthenticatedRequest, res: Response): void {
  const parsed = focusSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid focus session.' });
    return;
  }
  const session = recordFocusSession(resolveOwnerKey(req), parsed.data);
  res.status(201).json({ session });
}

export function putPreferences(req: AuthenticatedRequest, res: Response): void {
  const parsed = preferencesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid preferences.' });
    return;
  }
  const preferences = updatePreferences(resolveOwnerKey(req), parsed.data);
  res.json({ preferences });
}
