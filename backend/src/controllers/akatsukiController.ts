import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  acceptFriendRequest,
  acceptCommentAnswer,
  addComment,
  advanceGroupMission,
  blockUserAlias,
  createPost,
  createProject,
  createStudyGroup,
  deletePost,
  getAkatsukiWorkspace,
  joinStudyGroup,
  markNotificationRead,
  moderateReport,
  cancelFriendRequest,
  blockCommunityOwner,
  followStudent,
  getCommunityProfile,
  getOrCreateCommunityProfile,
  listCommunityFriends,
  listCommunityFollows,
  listCommunityFriendRequests,
  rejectFriendRequest,
  removeCommunityFriend,
  reportCommunityAccount,
  resolveCommunityUsername,
  searchCommunityProfiles,
  sendFriendRequest,
  unfollowStudent,
  updateCommunityProfile,
  reactToPost,
  reactToComment,
  updateComment,
  deleteComment,
  voteCommunityPoll,
  answerCommunityQuiz,
  updateStudyGroup,
  deleteStudyGroup,
  leaveStudyGroup,
  inviteStudyGroupMember,
  respondStudyGroupInvitation,
  listStudyGroupInvitations,
  approveStudyGroupMember,
  postGroupDiscussion,
  listGroupDiscussions,
  addGroupResource,
  listGroupResources,
  postGroupAnnouncement,
  updateGroupProgress,
  runGroupAiMentor,
  reportContent,
  runCommunityAiAssistant,
  toggleSavePost,
  updateCommunityPrivacy,
  updatePost,
} from '../services/akatsukiService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? (typeof req.headers['x-shinobi-client'] === 'string' && req.headers['x-shinobi-client'].trim()
    ? req.headers['x-shinobi-client'].trim()
    : 'default');
}

const privacySchema = z.object({
  optedIn: z.boolean().optional(),
  notificationPrefs: z
    .object({
      responses: z.boolean().optional(),
      projectFeedback: z.boolean().optional(),
      groupUpdates: z.boolean().optional(),
      moderationDecisions: z.boolean().optional(),
      announcements: z.boolean().optional(),
    })
    .optional(),
});

const createPostSchema = z.object({
  roomId: z.string().min(1),
  postType: z.enum(['explanation', 'notes', 'tip', 'question', 'diagram', 'code', 'robotics', 'science', 'equation', 'project_demo', 'quiz', 'poll']),
  title: z.string().trim().min(3).max(200),
  content: z.string().trim().min(5).max(5000),
  codeSnippet: z.string().max(4000).optional(),
  imageUrl: z.string().max(500000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).optional(),
  poll: z.object({ question: z.string().trim().min(3).max(200), options: z.array(z.string().trim().min(1).max(80)).min(2).max(6) }).optional(),
  quiz: z.object({ question: z.string().trim().min(3).max(200), options: z.array(z.string().trim().min(1).max(80)).min(2).max(6), correctIndex: z.number().int().min(0).max(5) }).optional(),
});

const updatePostSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  content: z.string().trim().min(5).max(5000).optional(),
  codeSnippet: z.string().max(4000).optional(),
  imageUrl: z.string().max(500000).optional(),
  poll: z.object({ question: z.string().trim().min(3).max(200), options: z.array(z.string().trim().min(1).max(80)).min(2).max(6) }).optional(),
  quiz: z.object({ question: z.string().trim().min(3).max(200), options: z.array(z.string().trim().min(1).max(80)).min(2).max(6), correctIndex: z.number().int().min(0).max(5) }).optional(),
});

const commentSchema = z.object({
  content: z.string().trim().min(2).max(1500),
  parentId: z.string().min(1).optional(),
});

const projectSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(4000),
  category: z.enum(['coding', 'robotics', 'virtual_lab', 'science_model', 'research', 'creative']),
  technologies: z.array(z.string().trim().min(1).max(40)).optional(),
  learningObjectives: z.string().max(1000).optional(),
  progressPercent: z.number().int().min(0).max(100).optional(),
  screenshotUrl: z.string().max(500000).optional(),
});

const groupSchema = z.object({
  name: z.string().trim().min(3).max(160),
  roomId: z.string().min(1),
  missionTitle: z.string().trim().min(3).max(200),
  description: z.string().trim().max(1000).optional(),
  subject: z.string().trim().min(1).max(80).optional(),
  category: z.enum(['study', 'exam_prep', 'coding', 'robotics', 'innovation', 'project']).optional(),
  visibility: z.enum(['public', 'invitation']).optional(),
  requiresApproval: z.boolean().optional(),
  rules: z.array(z.string().trim().min(1).max(300)).max(12).optional(),
  sharedResources: z.array(z.string().trim().min(1).max(120)).optional(),
  targetCount: z.number().int().min(1).max(20).optional(),
  goal: z.string().trim().max(200).optional(),
  goalTarget: z.number().int().min(1).max(100).optional(),
  schedule: z.string().trim().max(200).optional(),
});

const reportSchema = z.object({
  targetType: z.enum(['post', 'comment', 'project']),
  targetId: z.string().min(1),
  reason: z.string().trim().min(4).max(500),
});

const blockSchema = z.object({
  alias: z.string().trim().min(2).max(60),
  block: z.boolean().default(true),
});

const moderateSchema = z.object({
  decision: z.enum(['approved', 'removed', 'dismissed']),
  note: z.string().max(300).optional(),
});

const aiSchema = z.object({
  mode: z.enum(['explain', 'summarize', 'code_help', 'review_accuracy']).default('explain'),
  prompt: z.string().trim().min(3).max(4000),
});

export async function getWorkspaceHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const roomId = typeof req.query.roomId === 'string' ? req.query.roomId : undefined;
    const query = typeof req.query.query === 'string' ? req.query.query : undefined;
    const postType = typeof req.query.postType === 'string' ? req.query.postType : undefined;
    const sort = req.query.sort === 'popular' ? 'popular' : 'latest';
    const categoryValues = ['for_you', 'following', 'trending', 'latest', 'unanswered', 'my_subjects', 'saved'] as const;
    const category = typeof req.query.category === 'string' && categoryValues.includes(req.query.category as typeof categoryValues[number])
      ? req.query.category as typeof categoryValues[number] : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
    res.json(await getAkatsukiWorkspace(resolveOwnerKey(req), { roomId, query, postType, sort, category, limit, cursor }));
  } catch (err) {
    next(err);
  }
}

export async function updatePrivacyHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = privacySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid privacy payload.' });
      return;
    }
    res.json({ profile: await updateCommunityPrivacy(resolveOwnerKey(req), parsed.data) });
  } catch (err) {
    next(err);
  }
}

export async function createPostHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid post payload.' });
      return;
    }
    const post = await createPost(resolveOwnerKey(req), parsed.data);
    res.status(201).json({ post });
  } catch (err) {
    if (err instanceof Error && (err.message.includes('safety') || err.message.includes('Privacy') || err.message.includes('Rate limit') || err.message.includes('HTTPS'))) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function updatePostHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = updatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid update payload.' });
      return;
    }
    const post = await updatePost(resolveOwnerKey(req), String(req.params.id), parsed.data);
    res.json({ post });
  } catch (err) {
    if (err instanceof Error) {
      const status = err.message.includes('author') ? 403 : err.message.includes('not found') ? 404 : 400;
      res.status(status).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function deletePostHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await deletePost(resolveOwnerKey(req), String(req.params.id));
    res.json({ deleted: true });
  } catch (err) {
    if (err instanceof Error) {
      const status = err.message.includes('author') ? 403 : err.message.includes('not found') ? 404 : 400;
      res.status(status).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function toggleSavePostHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json(await toggleSavePost(resolveOwnerKey(req), String(req.params.id)));
  } catch (err) {
    if (err instanceof Error && err.message.includes('not found')) {
      res.status(404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function reactToPostHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const type = req.body?.reactionType === 'insightful'
      ? 'insightful'
      : req.body?.reactionType === 'appreciation' ? 'appreciation' : 'helpful';
    const post = await reactToPost(resolveOwnerKey(req), String(req.params.id), type);
    res.json({ post });
  } catch (err) {
    if (err instanceof Error && err.message.includes('not found')) {
      res.status(404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function addPostCommentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = commentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid comment.' });
      return;
    }
    const comment = await addComment(resolveOwnerKey(req), 'post', String(req.params.id), parsed.data.content, parsed.data.parentId);
    res.status(201).json({ comment });
  } catch (err) {
    if (err instanceof Error) {
      res.status(err.message.includes('not found') ? 404 : 400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function createProjectHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid project payload.' });
      return;
    }
    const project = await createProject(resolveOwnerKey(req), parsed.data);
    res.status(201).json({ project });
  } catch (err) {
    if (err instanceof Error) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function addProjectCommentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = commentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid feedback.' });
      return;
    }
    const comment = await addComment(resolveOwnerKey(req), 'project', String(req.params.id), parsed.data.content);
    res.status(201).json({ comment });
  } catch (err) {
    if (err instanceof Error) {
      res.status(err.message.includes('not found') ? 404 : 400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function createGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = groupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid group payload.' });
      return;
    }
    res.status(201).json({ group: await createStudyGroup(resolveOwnerKey(req), parsed.data) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function joinGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ group: await joinStudyGroup(resolveOwnerKey(req), String(req.params.id)) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function advanceGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ group: await advanceGroupMission(resolveOwnerKey(req), String(req.params.id)) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(err.message.includes('Join') ? 403 : 404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function reportContentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid report.' });
      return;
    }
    res.status(201).json({ report: await reportContent(resolveOwnerKey(req), parsed.data) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function blockUserHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = blockSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid block request.' });
      return;
    }
    res.json({ profile: await blockUserAlias(resolveOwnerKey(req), parsed.data.alias, parsed.data.block) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function moderateReportHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = moderateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid moderation decision.' });
      return;
    }
    const report = await moderateReport(
      resolveOwnerKey(req),
      String(req.params.id),
      parsed.data.decision,
      parsed.data.note
    );
    res.json({ report });
  } catch (err) {
    if (err instanceof Error) {
      res.status(404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function markNotificationHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await markNotificationRead(resolveOwnerKey(req), String(req.params.id));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

const communityProfileSchema = z.object({
  username: z.string().trim().min(3).max(24).optional(),
  pseudonymousAlias: z.string().trim().min(3).max(40).optional(),
  avatarUrl: z.string().max(500000).optional(),
  bio: z.string().trim().max(500).optional(),
  learningInterests: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  achievements: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  badges: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  visibility: z.enum(['public', 'friends', 'private']).optional(),
});

async function resolveCommunityTarget(username: string): Promise<string | null> {
  const profile = await resolveCommunityUsername(username);
  return profile?.ownerKey ?? null;
}

export async function getCommunityProfileMeHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ profile: await getOrCreateCommunityProfile(resolveOwnerKey(req)) });
  } catch (err) { next(err); }
}

export async function updateCommunityProfileHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = communityProfileSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid profile.' });
    res.json({ profile: await updateCommunityProfile(resolveOwnerKey(req), parsed.data) });
  } catch (err) { next(err); }
}

export async function searchCommunityProfilesHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    res.json({ profiles: await searchCommunityProfiles(resolveOwnerKey(req), query) });
  } catch (err) { next(err); }
}

export async function getCommunityProfileHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    const profile = await getCommunityProfile(resolveOwnerKey(req), targetKey);
    if (!profile) return res.status(403).json({ message: 'This profile is private or blocked.' });
    res.json({ profile });
  } catch (err) { next(err); }
}

export async function sendFriendRequestHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    res.status(201).json({ request: await sendFriendRequest(resolveOwnerKey(req), targetKey) });
  } catch (err) { next(err); }
}

export async function cancelFriendRequestHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    await cancelFriendRequest(resolveOwnerKey(req), targetKey);
    res.json({ cancelled: true });
  } catch (err) { next(err); }
}

export async function acceptFriendRequestHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    await acceptFriendRequest(resolveOwnerKey(req), targetKey);
    res.json({ accepted: true });
  } catch (err) { next(err); }
}

export async function rejectFriendRequestHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    await rejectFriendRequest(resolveOwnerKey(req), targetKey);
    res.json({ rejected: true });
  } catch (err) { next(err); }
}

export async function listFriendRequestsHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json(await listCommunityFriendRequests(resolveOwnerKey(req)));
  } catch (err) { next(err); }
}

export async function getFriendsHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ friends: await listCommunityFriends(resolveOwnerKey(req)) });
  } catch (err) { next(err); }
}

export async function removeFriendHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    await removeCommunityFriend(resolveOwnerKey(req), targetKey);
    res.json({ removed: true });
  } catch (err) { next(err); }
}

export async function followCommunityHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    res.status(201).json({ follow: await followStudent(resolveOwnerKey(req), targetKey) });
  } catch (err) { next(err); }
}

export async function unfollowCommunityHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    await unfollowStudent(resolveOwnerKey(req), targetKey);
    res.json({ unfollowed: true });
  } catch (err) { next(err); }
}

export async function getFollowsHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const kind = req.path === '/following' ? 'following' : 'followers';
    res.json({ profiles: await listCommunityFollows(resolveOwnerKey(req), kind) });
  } catch (err) { next(err); }
}

export async function blockCommunityOwnerHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    const block = req.method === 'POST';
    res.json({ profile: await blockCommunityOwner(resolveOwnerKey(req), targetKey, block) });
  } catch (err) { next(err); }
}

export async function reportCommunityAccountHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetKey = await resolveCommunityTarget(String(req.params.username));
    if (!targetKey) return res.status(404).json({ message: 'Student profile not found.' });
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
    res.status(201).json({ report: await reportCommunityAccount(resolveOwnerKey(req), targetKey, reason) });
  } catch (err) { next(err); }
}

export async function updateCommentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = commentSchema.pick({ content: true }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid comment.' });
    res.json({ comment: await updateComment(resolveOwnerKey(req), String(req.params.id), parsed.data.content) });
  } catch (err) {
    if (err instanceof Error) return res.status(err.message.includes('author') ? 403 : err.message.includes('not found') ? 404 : 400).json({ message: err.message });
    next(err);
  }
}

export async function deleteCommentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await deleteComment(resolveOwnerKey(req), String(req.params.id));
    res.json({ deleted: true });
  } catch (err) {
    if (err instanceof Error) return res.status(err.message.includes('author') ? 403 : err.message.includes('not found') ? 404 : 400).json({ message: err.message });
    next(err);
  }
}

export async function reactCommentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ comment: await reactToComment(resolveOwnerKey(req), String(req.params.id)) });
  } catch (err) { next(err); }
}

export async function acceptAnswerHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ comment: await acceptCommentAnswer(resolveOwnerKey(req), String(req.params.postId), String(req.params.id)) });
  } catch (err) {
    if (err instanceof Error) return res.status(err.message.includes('author') ? 403 : err.message.includes('not found') ? 404 : 400).json({ message: err.message });
    next(err);
  }
}

export async function votePollHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const optionIndex = typeof req.body?.optionIndex === 'number' ? req.body.optionIndex : -1;
    res.json({ post: await voteCommunityPoll(resolveOwnerKey(req), String(req.params.id), optionIndex) });
  } catch (err) {
    if (err instanceof Error) return res.status(err.message.includes('not found') ? 404 : 400).json({ message: err.message });
    next(err);
  }
}

export async function answerQuizHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const optionIndex = typeof req.body?.optionIndex === 'number' ? req.body.optionIndex : -1;
    res.json(await answerCommunityQuiz(resolveOwnerKey(req), String(req.params.id), optionIndex));
  } catch (err) {
    if (err instanceof Error) return res.status(err.message.includes('not found') ? 404 : 400).json({ message: err.message });
    next(err);
  }
}

export async function updateGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = groupSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid group update.' });
    res.json({ group: await updateStudyGroup(resolveOwnerKey(req), String(req.params.id), parsed.data) });
  } catch (err) {
    if (err instanceof Error) return res.status(err.message.includes('administrator') ? 403 : err.message.includes('not found') ? 404 : 400).json({ message: err.message });
    next(err);
  }
}

export async function deleteGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await deleteStudyGroup(resolveOwnerKey(req), String(req.params.id));
    res.json({ deleted: true });
  } catch (err) {
    if (err instanceof Error) return res.status(err.message.includes('owner') ? 403 : err.message.includes('not found') ? 404 : 400).json({ message: err.message });
    next(err);
  }
}

export async function leaveGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await leaveStudyGroup(resolveOwnerKey(req), String(req.params.id));
    res.json({ left: true });
  } catch (err) {
    if (err instanceof Error) return res.status(err.message.includes('owner') ? 403 : 400).json({ message: err.message });
    next(err);
  }
}

export async function inviteGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const target = await resolveCommunityUsername(username);
    if (!target) return res.status(404).json({ message: 'Student profile not found.' });
    res.status(201).json({ invitation: await inviteStudyGroupMember(resolveOwnerKey(req), String(req.params.id), target.ownerKey) });
  } catch (err) { next(err); }
}

export async function getGroupInvitationsHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ invitations: await listStudyGroupInvitations(resolveOwnerKey(req)) });
  } catch (err) { next(err); }
}

export async function respondGroupInvitationHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await respondStudyGroupInvitation(resolveOwnerKey(req), String(req.params.id), req.body?.accept === true);
    res.json({ responded: true });
  } catch (err) { next(err); }
}

export async function approveGroupMemberHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await approveStudyGroupMember(resolveOwnerKey(req), String(req.params.id), String(req.body?.memberKey ?? ''), req.body?.approve !== false);
    res.json({ updated: true });
  } catch (err) { next(err); }
}

export async function postGroupDiscussionHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    if (content.trim().length < 2) return res.status(400).json({ message: 'Invalid discussion content.' });
    res.status(201).json({ discussion: await postGroupDiscussion(resolveOwnerKey(req), String(req.params.id), content) });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Join')) return res.status(403).json({ message: err.message });
    next(err);
  }
}

export async function getGroupDiscussionsHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ discussions: await listGroupDiscussions(resolveOwnerKey(req), String(req.params.id)) });
  } catch (err) { next(err); }
}

export async function addGroupResourceHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = z.object({
      title: z.string().trim().min(2).max(160),
      content: z.string().trim().min(2).max(8000),
      kind: z.enum(['note', 'assignment', 'whiteboard', 'poll']),
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid resource payload.' });
    res.status(201).json({ resource: await addGroupResource(resolveOwnerKey(req), String(req.params.id), parsed.data) });
  } catch (err) { next(err); }
}

export async function getGroupResourcesHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ resources: await listGroupResources(resolveOwnerKey(req), String(req.params.id)) });
  } catch (err) { next(err); }
}

export async function postGroupAnnouncementHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message : '';
    if (message.trim().length < 2) return res.status(400).json({ message: 'Invalid announcement.' });
    res.status(201).json({ group: await postGroupAnnouncement(resolveOwnerKey(req), String(req.params.id), message) });
  } catch (err) { next(err); }
}

export async function updateGroupGoalHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const increment = typeof req.body?.increment === 'number' ? req.body.increment : 1;
    res.json({ group: await updateGroupProgress(resolveOwnerKey(req), String(req.params.id), increment) });
  } catch (err) { next(err); }
}

export async function groupAiMentorHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = z.object({
      mode: z.enum(['explain', 'quiz', 'summarize', 'doubts', 'activities', 'schedule', 'languages', 'socratic']),
      prompt: z.string().trim().min(3).max(4000),
      language: z.string().trim().max(40).optional(),
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid AI mentor prompt.' });
    res.json(await runGroupAiMentor(resolveOwnerKey(req), String(req.params.id), parsed.data));
  } catch (err) {
    if (err instanceof AiProviderError) return res.status(err.status).json({ message: err.message, code: err.code });
    next(err);
  }
}

export async function aiAssistantHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = aiSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid AI prompt.' });
      return;
    }
    const result = await runCommunityAiAssistant(resolveOwnerKey(req), parsed.data);
    res.json(result);
  } catch (err) {
    if (err instanceof AiProviderError) {
      res.status(err.status).json({ message: err.message, code: err.code });
      return;
    }
    next(err);
  }
}
