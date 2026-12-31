import { Router } from 'express';

import {
  getQuestionBankHandler,
  getTestHandler,
  getWorkspaceHandler,
  postAddQuestionHandler,
  postAnalyzeTestHandler,
  postCreateTestHandler,
  postSubmitTestHandler,
  putSaveProgressHandler,
} from '../controllers/tsukuyomiController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/workspace', getWorkspaceHandler);
router.get('/questions', getQuestionBankHandler);
router.post('/questions', postAddQuestionHandler);
router.post('/tests', postCreateTestHandler);
router.get('/tests/:id', getTestHandler);
router.put('/tests/:id/progress', putSaveProgressHandler);
router.post('/tests/:id/submit', postSubmitTestHandler);
router.post('/tests/:id/analyze', aiRateLimiter, postAnalyzeTestHandler);

export default router;
