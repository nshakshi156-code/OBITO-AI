import { Router } from 'express';

import {
  getSessionDetail,
  getSessions,
  postEndSession,
  postHint,
  postMode,
  postRespond,
  postStartSession,
  removeSession,
} from '../controllers/socratesController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/sessions', getSessions);
router.get('/sessions/:id', getSessionDetail);
router.post('/sessions/start', aiRateLimiter, postStartSession);
router.post('/sessions/:id/respond', aiRateLimiter, postRespond);
router.post('/sessions/:id/hint', aiRateLimiter, postHint);
router.post('/sessions/:id/mode', aiRateLimiter, postMode);
router.post('/sessions/:id/end', aiRateLimiter, postEndSession);
router.delete('/sessions/:id', removeSession);

export default router;
