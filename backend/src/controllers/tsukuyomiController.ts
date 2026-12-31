import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  addQuestionToBank,
  analyzeTestPerformance,
  buildAnalyticsReport,
  createTestSession,
  getTestSession,
  getTsukuyomiWorkspace,
  listQuestionBank,
  saveTestProgress,
  submitTestSession,
} from '../services/tsukuyomiService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const createTestSchema = z.object({
  title: z.string().max(200).optional(),
  category: z.enum([
    'quick_practice',
    'chapter',
    'subject',
    'mock',
    'pyq',
    'daily_challenge',
    'custom',
  ]),
  mode: z.enum(['practice', 'exam', 'revision', 'adaptive']),
  grade: z.string().max(40).optional(),
  board: z.string().max(80).optional(),
  subject: z.string().max(80).optional(),
  chapter: z.string().max(180).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).optional(),
  questionTypes: z
    .array(
      z.enum([
        'mcq',
        'multiple_select',
        'true_false',
        'fill_blank',
        'match',
        'assertion_reason',
        'numerical',
        'passage',
        'image_based',
      ])
    )
    .optional(),
  questionCount: z.number().int().min(1).max(25).optional(),
  timeLimitMinutes: z.number().int().min(3).max(180).optional(),
  includeAiQuestions: z.boolean().optional(),
});

const saveProgressSchema = z.object({
  answers: z.record(z.string(), z.any()).optional(),
  markedForReview: z.array(z.string()).optional(),
  elapsedSeconds: z.number().int().min(0).optional(),
  checkQuestionId: z.string().optional(),
});

const addQuestionSchema = z.object({
  grade: z.string().min(1),
  board: z.string().min(1),
  subject: z.string().min(1),
  chapter: z.string().min(1),
  topic: z.string().min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  questionType: z.enum([
    'mcq',
    'multiple_select',
    'true_false',
    'fill_blank',
    'match',
    'assertion_reason',
    'numerical',
    'passage',
    'image_based',
  ]),
  prompt: z.string().min(5),
  passage: z.string().optional(),
  imageCaption: z.string().optional(),
  options: z.array(z.string()).optional(),
  matchPairs: z.array(z.object({ left: z.string(), right: z.string() })).optional(),
  correctAnswer: z.any(),
  explanation: z.string().min(5),
  source: z.string().min(2),
  isPreviousYear: z.boolean().optional(),
});

export function getWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  res.json(getTsukuyomiWorkspace(resolveOwnerKey(req)));
}

export function getQuestionBankHandler(req: AuthenticatedRequest, res: Response): void {
  const { grade, board, subject, difficulty, questionType, onlyPyq } = req.query;
  const questions = listQuestionBank({
    grade: typeof grade === 'string' ? grade : undefined,
    board: typeof board === 'string' ? board : undefined,
    subject: typeof subject === 'string' ? subject : undefined,
    difficulty: typeof difficulty === 'string' ? difficulty : undefined,
    questionType: typeof questionType === 'string' ? questionType : undefined,
    onlyPyq: onlyPyq === 'true',
  });
  res.json({ questions });
}

export function postAddQuestionHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = addQuestionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid question.' });
    return;
  }
  try {
    const question = addQuestionToBank({
      ...parsed.data,
      correctAnswer: parsed.data.correctAnswer,
    });
    res.status(201).json({ question });
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Invalid question.' });
  }
}

export async function postCreateTestHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createTestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid test configuration.' });
      return;
    }
    const result = await createTestSession(resolveOwnerKey(req), parsed.data);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export function getTestHandler(req: AuthenticatedRequest, res: Response): void {
  const session = getTestSession(resolveOwnerKey(req), String(req.params.id));
  if (!session) {
    res.status(404).json({ message: 'Test session not found.' });
    return;
  }
  const report =
    session.test.status === 'submitted' ? buildAnalyticsReport(session.test) : null;
  res.json({ ...session, report });
}

export function putSaveProgressHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = saveProgressSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid progress payload.' });
    return;
  }
  const result = saveTestProgress(resolveOwnerKey(req), String(req.params.id), parsed.data);
  if (!result) {
    res.status(404).json({ message: 'Test session not found.' });
    return;
  }
  res.json(result);
}

export async function postSubmitTestHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = saveProgressSchema.safeParse(req.body ?? {});
  const result = await submitTestSession(
    resolveOwnerKey(req),
    String(req.params.id),
    parsed.success ? parsed.data : {},
    req.auth?.user.id
  );
  if (!result) {
    res.status(404).json({ message: 'Test session not found.' });
    return;
  }
  res.json(result);
}

export async function postAnalyzeTestHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await analyzeTestPerformance(resolveOwnerKey(req), String(req.params.id));
    if (!result) {
      res.status(404).json({ message: 'Test session not found.' });
      return;
    }
    res.json(result);
  } catch (err) {
    if (err instanceof AiProviderError) {
      res.status(err.status).json({ message: err.message, code: err.code });
      return;
    }
    next(err);
  }
}
