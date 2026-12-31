import { Router } from 'express';

import {
  getQuestWorkspaceHandler,
  postClaimQuestHandler,
  postCompleteNodeHandler,
  postEquipGearHandler,
  postLaunchBossHandler,
  postVerifyBossHandler,
} from '../controllers/shinobiQuestController';

const router = Router();

router.get('/workspace', getQuestWorkspaceHandler);
router.post('/nodes/:nodeId/complete', postCompleteNodeHandler);
router.post('/nodes/:nodeId/boss/launch', postLaunchBossHandler);
router.post('/nodes/:nodeId/boss/verify', postVerifyBossHandler);
router.post('/quests/:questId/claim', postClaimQuestHandler);
router.post('/gear/equip', postEquipGearHandler);

export default router;
