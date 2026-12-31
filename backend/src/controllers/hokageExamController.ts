import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  askAiExamCoach,
  generatePreparationRoadmap,
  getHokageWorkspace,
  launchExamMockTest,
  setCustomExamDate,
  toggleSyllabusTopic,
  toggleTargetExam,
} from '../services/hokageExamService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const toggleExamSchema = z.object({ examId: z.string().min(1) });
const examDateSchema = z.object({
  examId: z.string().min(1),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
});
const topicSchema = z.object({ topicId: z.string().min(1) });
const roadmapSchema = z.object({
  examId: z.string().min(1),
  grade: z.string().min(1).max(40),
  availableHoursPerWeek: z.number().int().min(1).max(70),
  targetDate: z.string().max(20).optional(),
});
const mockLaunchSchema = z.object({
  examId: z.string().min(1),
  testType: z.enum(['subject', 'chapter', 'full_mock', 'pyq']),
  subject: z.string().optional(),
  chapter: z.string().optional(),
});
const coachSchema = z.object({
  examId: z.string().min(1),
  coachMode: z.enum([
    'concepts',
    'mistakes',
    'weak_chapters',
    'revision_schedule',
    'progress_report',
  ]),
  customQuestion: z.string().max(1000).optional(),
});

export function getHokageWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  res.json(getHokageWorkspace(resolveOwnerKey(req)));
}

export function postToggleTargetExam(req: AuthenticatedRequest, res: Response): void {
  const parsed = toggleExamSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid examId is required.' });
    return;
  }
  const targetExamIds = toggleTargetExam(resolveOwnerKey(req), parsed.data.examId);
  if (!targetExamIds) {
    res.status(404).json({ message: 'Examination not found.' });
    return;
  }
  res.json({ targetExamIds });
}

export function putCustomExamDate(req: AuthenticatedRequest, res: Response): void {
  const parsed = examDateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid date.' });
    return;
  }
  const customExamDates = setCustomExamDate(
    resolveOwnerKey(req),
    parsed.data.examId,
    parsed.data.examDate
  );
  if (!customExamDates) {
    res.status(404).json({ message: 'Examination not found.' });
    return;
  }
  res.json({ customExamDates });
}

export function postToggleSyllabusTopic(req: AuthenticatedRequest, res: Response): void {
  const parsed = topicSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid topicId is required.' });
    return;
  }
  const completedSyllabusTopics = toggleSyllabusTopic(resolveOwnerKey(req), parsed.data.topicId);
  res.json({ completedSyllabusTopics });
}

export async function postGenerateRoadmap(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = roadmapSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid roadmap input.' });
      return;
    }
    const roadmap = await generatePreparationRoadmap(resolveOwnerKey(req), parsed.data);
    res.status(201).json({ roadmap });
  } catch (err) {
    if (err instanceof AiProviderError) {
      res.status(err.status).json({ message: err.message, code: err.code });
      return;
    }
    next(err);
  }
}

export async function postLaunchMockTest(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = mockLaunchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid mock test request.' });
      return;
    }
    const session = await launchExamMockTest(resolveOwnerKey(req), parsed.data);
    if (!session) {
      res.status(404).json({ message: 'Examination not found.' });
      return;
    }
    res.status(201).json(session);
  } catch (err) {
    next(err);
  }
}

export async function postAskAiCoach(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = coachSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid AI coach request.' });
      return;
    }
    const result = await askAiExamCoach(resolveOwnerKey(req), parsed.data);
    res.json(result);
  } catch (err) {
    if (err instanceof AiProviderError) {
      res.status(err.status).json({ message: err.message, code: err.code });
      return;
    }
    next(err);
  }
}
