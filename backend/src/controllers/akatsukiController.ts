import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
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
  reactToPost,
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
  postType: z.enum(['explanation', 'notes', 'tip', 'question', 'diagram', 'code', 'robotics', 'science']),
  title: z.string().trim().min(3).max(200),
  content: z.string().trim().min(5).max(5000),
  codeSnippet: z.string().max(4000).optional(),
  imageUrl: z.string().max(500000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).optional(),
});

const updatePostSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  content: z.string().trim().min(5).max(5000).optional(),
  codeSnippet: z.string().max(4000).optional(),
});

const commentSchema = z.object({
  content: z.string().trim().min(2).max(1500),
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
  sharedResources: z.array(z.string().trim().min(1).max(120)).optional(),
  targetCount: z.number().int().min(1).max(20).optional(),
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

export function getWorkspaceHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const roomId = typeof req.query.roomId === 'string' ? req.query.roomId : undefined;
    const query = typeof req.query.query === 'string' ? req.query.query : undefined;
    const postType = typeof req.query.postType === 'string' ? req.query.postType : undefined;
    const sort = req.query.sort === 'popular' ? 'popular' : 'latest';
    res.json(getAkatsukiWorkspace(resolveOwnerKey(req), { roomId, query, postType, sort }));
  } catch (err) {
    next(err);
  }
}

export function updatePrivacyHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = privacySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid privacy payload.' });
      return;
    }
    res.json({ profile: updateCommunityPrivacy(resolveOwnerKey(req), parsed.data) });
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

export function updatePostHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = updatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid update payload.' });
      return;
    }
    const post = updatePost(resolveOwnerKey(req), String(req.params.id), parsed.data);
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

export function deletePostHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    deletePost(resolveOwnerKey(req), String(req.params.id));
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

export function toggleSavePostHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json(toggleSavePost(resolveOwnerKey(req), String(req.params.id)));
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
    const type = req.body?.reactionType === 'insightful' ? 'insightful' : 'helpful';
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

export function addPostCommentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = commentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid comment.' });
      return;
    }
    const comment = addComment(resolveOwnerKey(req), 'post', String(req.params.id), parsed.data.content);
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

export function addProjectCommentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = commentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid feedback.' });
      return;
    }
    const comment = addComment(resolveOwnerKey(req), 'project', String(req.params.id), parsed.data.content);
    res.status(201).json({ comment });
  } catch (err) {
    if (err instanceof Error) {
      res.status(err.message.includes('not found') ? 404 : 400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function createGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = groupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid group payload.' });
      return;
    }
    res.status(201).json({ group: createStudyGroup(resolveOwnerKey(req), parsed.data) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function joinGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ group: joinStudyGroup(resolveOwnerKey(req), String(req.params.id)) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function advanceGroupHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json({ group: advanceGroupMission(resolveOwnerKey(req), String(req.params.id)) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(err.message.includes('Join') ? 403 : 404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function reportContentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid report.' });
      return;
    }
    res.status(201).json({ report: reportContent(resolveOwnerKey(req), parsed.data) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(404).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function blockUserHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = blockSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid block request.' });
      return;
    }
    res.json({ profile: blockUserAlias(resolveOwnerKey(req), parsed.data.alias, parsed.data.block) });
  } catch (err) {
    if (err instanceof Error) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function moderateReportHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = moderateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid moderation decision.' });
      return;
    }
    const report = moderateReport(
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

export function markNotificationHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    markNotificationRead(resolveOwnerKey(req), String(req.params.id));
    res.json({ ok: true });
  } catch (err) {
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
