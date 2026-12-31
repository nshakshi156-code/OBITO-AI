import { Router } from 'express';

import {
  getRinneganWorkspaceHandler,
  postAiAnalysisHandler,
  postCreateGoalHandler,
  postGenerateReportHandler,
  postIncrementGoalHandler,
  putAnalyticsPrivacyHandler,
} from '../controllers/rinneganController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/workspace', getRinneganWorkspaceHandler);
router.post('/goals', postCreateGoalHandler);
router.post('/goals/:id/progress', postIncrementGoalHandler);
router.put('/privacy', putAnalyticsPrivacyHandler);
router.post('/reports/generate', postGenerateReportHandler);
router.post('/ai-analyst', aiRateLimiter, postAiAnalysisHandler);

export default router;
