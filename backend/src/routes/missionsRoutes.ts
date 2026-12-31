import { Router } from 'express';

import {
  getWorkspaceHandler,
  postAdaptiveReplan,
  postCompleteMission,
  postCreateMission,
  postGenerateStudyPlan,
  postRecordFocusSession,
  postRescheduleMission,
  putPreferences,
  putUpdateMission,
  removeMission,
} from '../controllers/missionsController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/workspace', getWorkspaceHandler);
router.post('/missions', postCreateMission);
router.put('/missions/:id', putUpdateMission);
router.delete('/missions/:id', removeMission);
router.post('/missions/:id/complete', postCompleteMission);
router.post('/missions/:id/reschedule', postRescheduleMission);
router.post('/plans/generate', aiRateLimiter, postGenerateStudyPlan);
router.post('/adaptive/replan', postAdaptiveReplan);
router.post('/focus-sessions', postRecordFocusSession);
router.put('/preferences', putPreferences);

export default router;
