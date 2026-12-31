import { Router } from 'express';

import { getOnboarding, saveOnboarding } from '../controllers/onboardingController';
import { optionalAuth } from '../middleware/authMiddleware';

const router = Router();

router.get('/', optionalAuth, getOnboarding);
router.put('/', optionalAuth, saveOnboarding);

export default router;
