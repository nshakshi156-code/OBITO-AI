import { Router } from 'express';

import {
  getHokageWorkspaceHandler,
  postAskAiCoach,
  postGenerateRoadmap,
  postLaunchMockTest,
  postToggleSyllabusTopic,
  postToggleTargetExam,
  putCustomExamDate,
} from '../controllers/hokageExamController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/workspace', getHokageWorkspaceHandler);
router.post('/target-exams/toggle', postToggleTargetExam);
router.put('/target-exams/date', putCustomExamDate);
router.post('/syllabus/toggle', postToggleSyllabusTopic);
router.post('/roadmaps/generate', aiRateLimiter, postGenerateRoadmap);
router.post('/mock-tests/launch', postLaunchMockTest);
router.post('/coach', aiRateLimiter, postAskAiCoach);

export default router;
