import { Router } from 'express';

import {
  addFeedbackHandler,
  addMilestoneHandler,
  addTaskHandler,
  appreciateProjectHandler,
  askMentorHandler,
  createProjectHandler,
  deleteProjectHandler,
  getAchievementsHandler,
  getOverviewHandler,
  getProjectDetailHandler,
  importFromModuleHandler,
  inviteMemberHandler,
  listChallengesHandler,
  registerUploadHandler,
  reportContentHandler,
  respondInvitationHandler,
  submitToChallengeHandler,
  toggleMilestoneHandler,
  toggleSaveProjectHandler,
  updateProjectHandler,
  updateTaskHandler,
} from '../controllers/innovationHubController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/overview', getOverviewHandler);

router.post('/projects', createProjectHandler);
router.post('/projects/import', importFromModuleHandler);
router.get('/projects/:id', getProjectDetailHandler);
router.patch('/projects/:id', updateProjectHandler);
router.delete('/projects/:id', deleteProjectHandler);
router.post('/projects/:id/appreciate', appreciateProjectHandler);
router.post('/projects/:id/save', toggleSaveProjectHandler);

router.post('/projects/:id/invite', inviteMemberHandler);
router.post('/invitations/:id/respond', respondInvitationHandler);

router.post('/projects/:id/tasks', addTaskHandler);
router.patch('/projects/:id/tasks/:taskId', updateTaskHandler);

router.post('/projects/:id/milestones', addMilestoneHandler);
router.post('/projects/:id/milestones/:milestoneId/toggle', toggleMilestoneHandler);

router.post('/projects/:id/feedback', addFeedbackHandler);
router.post('/projects/:id/uploads', registerUploadHandler);

router.get('/challenges', listChallengesHandler);
router.post('/challenges/:id/submit', submitToChallengeHandler);

router.get('/achievements', getAchievementsHandler);
router.post('/reports', reportContentHandler);
router.post('/ai-mentor', aiRateLimiter, askMentorHandler);

export default router;
