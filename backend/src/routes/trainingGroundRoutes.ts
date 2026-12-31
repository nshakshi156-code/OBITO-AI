import { Router } from 'express';

import {
  getLabsWorkspaceHandler,
  postAiLabAssistant,
  postChemistryBalance,
  postCircuitSolve,
  postCodeRun,
  postDuplicateProject,
  postPhysicsRun,
  postRoboticsSimulate,
  postSaveProject,
  removeProject,
} from '../controllers/trainingGroundController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/workspace', getLabsWorkspaceHandler);
router.post('/physics/run', postPhysicsRun);
router.post('/chemistry/balance', postChemistryBalance);
router.post('/electronics/solve', postCircuitSolve);
router.post('/robotics/simulate', postRoboticsSimulate);
router.post('/coding/run', postCodeRun);
router.post('/projects', postSaveProject);
router.post('/projects/:id/duplicate', postDuplicateProject);
router.delete('/projects/:id', removeProject);
router.post('/ai-assistant', aiRateLimiter, postAiLabAssistant);

export default router;
