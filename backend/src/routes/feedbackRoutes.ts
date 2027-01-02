import { Router, type Request, type Response } from 'express';

import { listMyFeedback, submitStudentFeedback } from '../services/feedbackImprovementService';

const router = Router();

function getOwnerKey(req: Request): string {
  const authReq = req as Request & { authUser?: { uid?: string } };
  if (authReq.authUser?.uid) return authReq.authUser.uid;
  const header = req.headers['x-shinobi-client'];
  return typeof header === 'string' && header.trim() ? header.trim().slice(0, 128) : 'anonymous-student';
}

router.post('/submit', async (req: Request, res: Response) => {
  try {
    const item = await submitStudentFeedback(getOwnerKey(req), req.body ?? {});
    res.status(201).json({
      feedback: {
        id: item.id,
        category: item.category,
        severity: item.severity,
        status: item.status,
        autonomousTriageNote: item.autonomousTriageNote,
        createdAt: item.createdAt,
      },
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to submit feedback.' });
  }
});

router.get('/mine', async (req: Request, res: Response) => {
  try {
    const items = await listMyFeedback(getOwnerKey(req));
    res.json({
      items: items.map(({ anonReporterHash: _h, ...rest }) => rest),
    });
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Feedback unavailable.' });
  }
});

export default router;
