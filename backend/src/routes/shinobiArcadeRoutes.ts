import { Router } from 'express';

import {
  getArcadeWorkspaceHandler,
  postSubmitArcadeRunHandler,
} from '../controllers/shinobiArcadeController';

const router = Router();

router.get('/workspace', getArcadeWorkspaceHandler);
router.post('/runs', postSubmitArcadeRunHandler);

export default router;
