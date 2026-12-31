import { Router } from 'express';

import { completeMission, getDashboard } from '../controllers/dashboardController';
import { optionalAuth } from '../middleware/authMiddleware';

const router = Router();

router.get('/', optionalAuth, getDashboard);
router.post('/missions/complete', optionalAuth, completeMission);

export default router;
