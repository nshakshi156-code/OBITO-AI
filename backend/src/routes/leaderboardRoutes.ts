import { Router } from 'express';

import {
  getLeaderboardWorkspaceHandler,
  postBlockAliasHandler,
  postChallengeProgressHandler,
  postContributeTeamHandler,
  postCreateTeamHandler,
  postJoinTeamHandler,
  postLeaveCompetitionHandler,
  postReportHandler,
  putPrivacyHandler,
} from '../controllers/leaderboardController';

const router = Router();

router.get('/workspace', getLeaderboardWorkspaceHandler);
router.put('/privacy', putPrivacyHandler);
router.post('/leave', postLeaveCompetitionHandler);
router.post('/moderation/block', postBlockAliasHandler);
router.post('/moderation/report', postReportHandler);
router.post('/challenges/:id/progress', postChallengeProgressHandler);
router.post('/teams', postCreateTeamHandler);
router.post('/teams/join', postJoinTeamHandler);
router.post('/teams/:id/contribute', postContributeTeamHandler);

export default router;
