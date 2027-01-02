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
  acceptFriendRequestHandler,
  blockCommunityOwnerHandler,
  cancelFriendRequestHandler,
  followCommunityHandler,
  getCommunityProfileHandler,
  sendFriendRequestHandler,
  getFriendsHandler,
  getFollowsHandler,
  listFriendRequestsHandler,
  rejectFriendRequestHandler,
  removeFriendHandler,
  reportCommunityAccountHandler,
  searchCommunityProfilesHandler,
  unfollowCommunityHandler,
  updateCommunityProfileHandler,
  getCommunityProfileMeHandler,
  reactToPostHandler,
  reportContentHandler,
  toggleSavePostHandler,
  updatePostHandler,
  updatePrivacyHandler,
  updateGroupHandler,
  deleteGroupHandler,
  leaveGroupHandler,
  inviteGroupHandler,
  getGroupInvitationsHandler,
  respondGroupInvitationHandler,
  approveGroupMemberHandler,
  postGroupDiscussionHandler,
  getGroupDiscussionsHandler,
  addGroupResourceHandler,
  getGroupResourcesHandler,
  postGroupAnnouncementHandler,
  updateGroupGoalHandler,
  groupAiMentorHandler,
  updateCommentHandler,
  deleteCommentHandler,
  reactCommentHandler,
  acceptAnswerHandler,
  votePollHandler,
  answerQuizHandler,
} from '../controllers/akatsukiController';
import { aiRateLimiter } from '../middleware/rateLimiters';
import innovationHubRoutes from './innovationHubRoutes';
import akatsukiSafetyRoutes from './akatsukiSafetyRoutes';

const router = Router();

router.use('/innovation', innovationHubRoutes);
router.use('/safety', akatsukiSafetyRoutes);

router.get('/workspace', getWorkspaceHandler);
router.put('/privacy', updatePrivacyHandler);
router.get('/profiles/me', getCommunityProfileMeHandler);
router.put('/profiles/me', updateCommunityProfileHandler);
router.get('/profiles/search', searchCommunityProfilesHandler);
router.get('/profiles/:username', getCommunityProfileHandler);

router.post('/profiles/:username/friend-request', sendFriendRequestHandler);
router.delete('/profiles/:username/friend-request', cancelFriendRequestHandler);
router.post('/profiles/:username/friend-request/accept', acceptFriendRequestHandler);
router.post('/profiles/:username/friend-request/reject', rejectFriendRequestHandler);
router.get('/friends', getFriendsHandler);
router.get('/friend-requests', listFriendRequestsHandler);
router.delete('/friends/:username', removeFriendHandler);
router.post('/profiles/:username/follow', followCommunityHandler);
router.delete('/profiles/:username/follow', unfollowCommunityHandler);
router.get('/followers', getFollowsHandler);
router.get('/following', getFollowsHandler);
router.post('/profiles/:username/block', blockCommunityOwnerHandler);
router.delete('/profiles/:username/block', blockCommunityOwnerHandler);
router.post('/profiles/:username/report', reportCommunityAccountHandler);

router.post('/posts', createPostHandler);
router.patch('/posts/:id', updatePostHandler);
router.delete('/posts/:id', deletePostHandler);
router.post('/posts/:id/save', toggleSavePostHandler);
router.post('/posts/:id/react', reactToPostHandler);
router.post('/posts/:id/comments', addPostCommentHandler);
router.post('/posts/:id/poll-vote', votePollHandler);
router.post('/posts/:id/quiz-answer', answerQuizHandler);
router.post('/posts/:postId/comments/:id/accept', acceptAnswerHandler);

router.patch('/comments/:id', updateCommentHandler);
router.delete('/comments/:id', deleteCommentHandler);
router.post('/comments/:id/react', reactCommentHandler);

router.post('/projects', createProjectHandler);
router.post('/projects/:id/comments', addProjectCommentHandler);

router.post('/groups', createGroupHandler);
router.post('/groups/:id/join', joinGroupHandler);
router.post('/groups/:id/progress', advanceGroupHandler);
router.patch('/groups/:id', updateGroupHandler);
router.delete('/groups/:id', deleteGroupHandler);
router.post('/groups/:id/leave', leaveGroupHandler);
router.post('/groups/:id/invites', inviteGroupHandler);
router.get('/group-invitations', getGroupInvitationsHandler);
router.post('/group-invitations/:id/respond', respondGroupInvitationHandler);
router.post('/groups/:id/members/approve', approveGroupMemberHandler);
router.post('/groups/:id/discussions', postGroupDiscussionHandler);
router.get('/groups/:id/discussions', getGroupDiscussionsHandler);
router.post('/groups/:id/resources', addGroupResourceHandler);
router.get('/groups/:id/resources', getGroupResourcesHandler);
router.post('/groups/:id/announcements', postGroupAnnouncementHandler);
router.post('/groups/:id/goal-progress', updateGroupGoalHandler);
router.post('/groups/:id/ai-mentor', aiRateLimiter, groupAiMentorHandler);

router.post('/reports', reportContentHandler);
router.post('/reports/:id/moderate', moderateReportHandler);
router.post('/block', blockUserHandler);
router.post('/notifications/:id/read', markNotificationHandler);

router.post('/ai-assistant', aiRateLimiter, aiAssistantHandler);

export default router;
