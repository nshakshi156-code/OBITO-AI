import { Router, type Request, type Response } from 'express';

import {
  buildDailyPlan,
  getAdaptiveProfile,
  getWeeklySummary,
  recordPracticeAttempt,
  recordSkillAssessment,
  TOPIC_PREREQUISITES,
  updateLearningGoals,
} from '../services/adaptiveLearningService';

const router = Router();

function getOwnerKey(req: Request): string {
  const authReq = req as Request & { authUser?: { uid?: string } };
  if (authReq.authUser?.uid) return authReq.authUser.uid;
  const header = req.headers['x-shinobi-client'];
  return typeof header === 'string' && header.trim() ? header.trim().slice(0, 128) : 'anonymous-student';
}

router.get('/profile', async (req: Request, res: Response) => {
  try {
    const profile = await getAdaptiveProfile(getOwnerKey(req));
    res.json({ profile, topicCatalog: TOPIC_PREREQUISITES });
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Adaptive profile unavailable.' });
  }
});

router.post('/assessment', async (req: Request, res: Response) => {
  try {
    const results = Array.isArray(req.body?.results) ? req.body.results : [];
    res.status(201).json(await recordSkillAssessment(getOwnerKey(req), results));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Assessment failed.' });
  }
});

router.post('/practice-attempt', async (req: Request, res: Response) => {
  try {
    res.json(await recordPracticeAttempt(getOwnerKey(req), req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Practice update failed.' });
  }
});

router.put('/preferences', async (req: Request, res: Response) => {
  try {
    res.json(await updateLearningGoals(getOwnerKey(req), req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Goals update failed.' });
  }
});

router.get('/daily-plan', async (req: Request, res: Response) => {
  try {
    const profile = await getAdaptiveProfile(getOwnerKey(req));
    res.json(buildDailyPlan(profile));
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Daily plan unavailable.' });
  }
});

router.get('/weekly-summary', async (req: Request, res: Response) => {
  try {
    res.json(await getWeeklySummary(getOwnerKey(req)));
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Weekly summary unavailable.' });
  }
});

export default router;
