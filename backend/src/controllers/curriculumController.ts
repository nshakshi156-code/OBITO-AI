import type { NextFunction, Response } from 'express';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  getBoardsList,
  getCurriculumChapters,
  getCurriculumSubjects,
  getCurriculumTopicById,
  getGradesSummary,
  toggleTopicCompletion,
} from '../services/curriculumService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  if (req.auth?.user?.id) return req.auth.user.id;
  const clientKey = req.headers['x-shinobi-client'];
  if (typeof clientKey === 'string' && clientKey.trim().length > 0) {
    return clientKey.trim().slice(0, 100);
  }
  return 'default';
}

export async function listGrades(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ownerKey = resolveOwnerKey(req);
    const grades = await getGradesSummary(ownerKey);
    res.json({ grades, boards: getBoardsList() });
  } catch (error) {
    next(error);
  }
}

export function listSubjects(req: AuthenticatedRequest, res: Response): void {
  const grade = String(req.query.grade || 'Grade 10');
  const board = String(req.query.board || 'CBSE');
  const ownerKey = resolveOwnerKey(req);
  const subjects = getCurriculumSubjects(grade, board, ownerKey);
  res.json({ grade, board, subjects });
}

export function listChapters(req: AuthenticatedRequest, res: Response): void {
  const grade = String(req.query.grade || 'Grade 10');
  const board = String(req.query.board || 'CBSE');
  const subject = String(req.query.subject || 'Mathematics');
  const ownerKey = resolveOwnerKey(req);
  res.json(getCurriculumChapters(grade, board, subject, ownerKey));
}

export function getTopic(req: AuthenticatedRequest, res: Response): void {
  const ownerKey = resolveOwnerKey(req);
  const topic = getCurriculumTopicById(String(req.params.id), ownerKey);
  if (!topic) {
    res.status(404).json({ message: 'Curriculum topic not found.' });
    return;
  }
  res.json({ topic });
}

export async function postToggleTopicComplete(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ownerKey = resolveOwnerKey(req);
    const result = await toggleTopicCompletion(ownerKey, String(req.params.id));
    if (!result) {
      res.status(404).json({ message: 'Curriculum topic not found.' });
      return;
    }
    res.json(result);
  } catch (error) {
    next(error);
  }
}
