import { Router } from 'express';

import {
  getRankWorkspaceHandler,
  postAwardEventHandler,
  postEquipRewardHandler,
  postPurchaseRewardHandler,
} from '../controllers/rankEngineController';

const router = Router();

router.get('/workspace', getRankWorkspaceHandler);
router.post('/award', postAwardEventHandler);
router.post('/shop/purchase', postPurchaseRewardHandler);
router.post('/inventory/equip', postEquipRewardHandler);

export default router;
