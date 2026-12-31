import { Router } from 'express';

import {
  completeOnboardingProfile,
  getProfile,
  patchProfile,
} from '../controllers/profileController';
import { requireAuth, requireOwnership } from '../middleware/authMiddleware';

const router = Router();

router.get('/', requireAuth, getProfile);
router.get('/:uid', requireAuth, requireOwnership('uid'), getProfile);
router.patch('/', requireAuth, patchProfile);
router.post('/onboarding', requireAuth, completeOnboardingProfile);

export default router;
