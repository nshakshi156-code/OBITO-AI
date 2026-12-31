import { Router } from 'express';

import {
  addPostCommentHandler,
  addProjectCommentHandler,
  advanceGroupHandler,
  aiAssistantHandler,
  blockUserHandler,
  createGroupHandler,
  createPostHandler,
  createProjectHandler,
  deletePostHandler,
  getWorkspaceHandler,
  joinGroupHandler,
  markNotificationHandler,
  moderateReportHandler,
  reactToPostHandler,
  reportContentHandler,
  toggleSavePostHandler,
  updatePostHandler,
  updatePrivacyHandler,
} from '../controllers/akatsukiController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/workspace', getWorkspaceHandler);
router.put('/privacy', updatePrivacyHandler);

router.post('/posts', createPostHandler);
router.patch('/posts/:id', updatePostHandler);
router.delete('/posts/:id', deletePostHandler);
router.post('/posts/:id/save', toggleSavePostHandler);
router.post('/posts/:id/react', reactToPostHandler);
router.post('/posts/:id/comments', addPostCommentHandler);

router.post('/projects', createProjectHandler);
router.post('/projects/:id/comments', addProjectCommentHandler);

router.post('/groups', createGroupHandler);
router.post('/groups/:id/join', joinGroupHandler);
router.post('/groups/:id/progress', advanceGroupHandler);

router.post('/reports', reportContentHandler);
router.post('/reports/:id/moderate', moderateReportHandler);
router.post('/block', blockUserHandler);
router.post('/notifications/:id/read', markNotificationHandler);

router.post('/ai-assistant', aiRateLimiter, aiAssistantHandler);

export default router;
