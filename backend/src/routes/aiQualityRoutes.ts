import { Router, type Request, type Response } from 'express';

import {
  assessAnswerQuality,
  buildGroundedPrompt,
  detectDuplicateQuestion,
  EDUCATIONAL_EVAL_DATASET,
  submitQualityReport,
  validateQuizQuestion,
  validateScienceFormula,
  verifyMathCalculation,
} from '../services/aiQualityEngine';

const router = Router();

function getOwnerKey(req: Request): string {
  const authReq = req as Request & { authUser?: { uid?: string } };
  if (authReq.authUser?.uid) return authReq.authUser.uid;
  const header = req.headers['x-shinobi-client'];
  return typeof header === 'string' && header.trim() ? header.trim().slice(0, 128) : 'anonymous-student';
}

router.post('/validate-math', (req: Request, res: Response) => {
  try {
    const result = verifyMathCalculation(
      String(req.body?.expression ?? ''),
      Number(req.body?.claimedAnswer),
      typeof req.body?.tolerance === 'number' ? req.body.tolerance : undefined
    );
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid math validation input.' });
  }
});

router.post('/validate-science', (req: Request, res: Response) => {
  try {
    const result = validateScienceFormula(
      String(req.body?.formulaId ?? ''),
      req.body?.values ?? {},
      Number(req.body?.claimedResult),
      typeof req.body?.claimedUnit === 'string' ? req.body.claimedUnit : undefined
    );
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid science validation input.' });
  }
});

router.post('/validate-quiz', (req: Request, res: Response) => {
  res.json(validateQuizQuestion(req.body ?? {}));
});

router.post('/check-duplicate', (req: Request, res: Response) => {
  const question = String(req.body?.question ?? '').trim();
  if (!question) {
    res.status(400).json({ error: 'Question is required.' });
    return;
  }
  res.json(detectDuplicateQuestion(getOwnerKey(req), question));
});

router.post('/ground-prompt', (req: Request, res: Response) => {
  const question = String(req.body?.question ?? '').trim();
  if (!question) {
    res.status(400).json({ error: 'Question is required.' });
    return;
  }
  res.json({ groundedPrompt: buildGroundedPrompt({ ...req.body, question }) });
});

router.post('/assess', (req: Request, res: Response) => {
  res.json(assessAnswerQuality(req.body ?? {}));
});

router.post('/report', async (req: Request, res: Response) => {
  try {
    const report = await submitQualityReport(getOwnerKey(req), req.body ?? {});
    res.status(201).json({ reportId: report.id, status: report.status });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to submit quality report.' });
  }
});

router.get('/dataset-summary', (_req: Request, res: Response) => {
  const byDomain: Record<string, number> = {};
  for (const item of EDUCATIONAL_EVAL_DATASET) {
    byDomain[item.domain] = (byDomain[item.domain] ?? 0) + 1;
  }
  res.json({ total: EDUCATIONAL_EVAL_DATASET.length, byDomain });
});

export default router;
