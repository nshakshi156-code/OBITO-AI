import { Router, type Request, type Response } from 'express';

import {
  addFlashcard,
  addMistakeEntry,
  buildRevisionTimetable,
  createExamPlan,
  getRevisionProfile,
  recordMockExamAttempt,
  reviewFlashcard,
  updateChapterStatus,
  validateAndRegisterPracticeQuestions,
} from '../services/smartRevisionService';

const router = Router();

function getOwnerKey(req: Request): string {
  const authReq = req as Request & { authUser?: { uid?: string } };
  if (authReq.authUser?.uid) return authReq.authUser.uid;
  const header = req.headers['x-shinobi-client'];
  return typeof header === 'string' && header.trim() ? header.trim().slice(0, 128) : 'anonymous-student';
}

router.get('/timetable', async (req: Request, res: Response) => {
  try {
    res.json(await buildRevisionTimetable(getOwnerKey(req)));
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Timetable unavailable.' });
  }
});

router.get('/profile', async (req: Request, res: Response) => {
  try {
    res.json({ profile: await getRevisionProfile(getOwnerKey(req)) });
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Revision profile unavailable.' });
  }
});

router.post('/exams', async (req: Request, res: Response) => {
  try {
    res.status(201).json(await createExamPlan(getOwnerKey(req), req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create exam plan.' });
  }
});

router.patch('/exams/:planId/chapters/:chapterId', async (req: Request, res: Response) => {
  try {
    res.json(await updateChapterStatus(getOwnerKey(req), String(req.params.planId), String(req.params.chapterId), req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update chapter.' });
  }
});

router.post('/flashcards', async (req: Request, res: Response) => {
  try {
    res.status(201).json(await addFlashcard(getOwnerKey(req), req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add flashcard.' });
  }
});

router.post('/flashcards/:id/review', async (req: Request, res: Response) => {
  try {
    res.json(await reviewFlashcard(getOwnerKey(req), String(req.params.id), Number(req.body?.quality ?? 3)));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to review flashcard.' });
  }
});

router.post('/mistakes', async (req: Request, res: Response) => {
  try {
    res.status(201).json(await addMistakeEntry(getOwnerKey(req), req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save mistake.' });
  }
});

router.post('/practice/validate', async (req: Request, res: Response) => {
  try {
    const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];
    res.json(await validateAndRegisterPracticeQuestions(getOwnerKey(req), questions));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Question validation failed.' });
  }
});

router.post('/mock-attempt', async (req: Request, res: Response) => {
  try {
    res.status(201).json(await recordMockExamAttempt(getOwnerKey(req), req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save mock attempt.' });
  }
});

export default router;
