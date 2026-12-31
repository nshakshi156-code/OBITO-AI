import { apiRequest } from './client';

export type PostType =
  | 'explanation'
  | 'notes'
  | 'tip'
  | 'question'
  | 'diagram'
  | 'code'
  | 'robotics'
  | 'science';

export type ProjectCategory =
  | 'coding'
  | 'robotics'
  | 'virtual_lab'
  | 'science_model'
  | 'research'
  | 'creative';

export interface DiscussionRoom {
  id: string;
  name: string;
  subject: string;
  description: string;
  pinnedMaterial: string;
  resources: string[];
}

export interface CommunityNotificationPrefs {
  responses: boolean;
  projectFeedback: boolean;
  groupUpdates: boolean;
  moderationDecisions: boolean;
  announcements: boolean;
}

export interface CommunityProfile {
  ownerKey: string;
  pseudonymousAlias: string;
  optedIn: boolean;
  blockedAliases: string[];
  notificationPrefs: CommunityNotificationPrefs;
  updatedAt: string;
}

export interface CommunityComment {
  id: string;
  targetType: 'post' | 'project';
  targetId: string;
  authorAlias: string;
  content: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  authorAlias: string;
  roomId: string;
  postType: PostType;
  title: string;
  content: string;
  codeSnippet: string;
  imageUrl: string;
  tags: string[];
  reactions: { helpful: number; insightful: number };
  isSaved: boolean;
  isOwner: boolean;
  comments: CommunityComment[];
  createdAt: string;
}

export interface CommunityProject {
  id: string;
  authorAlias: string;
  title: string;
  description: string;
  category: ProjectCategory;
  technologies: string[];
  learningObjectives: string;
  progressPercent: number;
  screenshotUrl: string;
  isOwner: boolean;
  comments: CommunityComment[];
  createdAt: string;
}

export interface CommunityStudyGroup {
  id: string;
  name: string;
  roomId: string;
  teacherAlias: string;
  missionTitle: string;
  sharedResources: string[];
  memberAliases: string[];
  progressCount: number;
  targetCount: number;
}

export interface CommunityReport {
  id: string;
  targetType: 'post' | 'comment' | 'project';
  targetId: string;
  targetAlias: string;
  reason: string;
  status: 'pending' | 'approved' | 'removed' | 'dismissed';
  moderatorNote: string;
  createdAt: string;
}

export interface ModerationAuditEntry {
  id: string;
  moderatorAlias: string;
  action: string;
  targetType: string;
  targetId: string;
  note: string;
  createdAt: string;
}

export interface CommunityNotification {
  id: string;
  notifType: keyof CommunityNotificationPrefs;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface AkatsukiWorkspace {
  profile: CommunityProfile;
  rules: string[];
  rooms: DiscussionRoom[];
  posts: CommunityPost[];
  projects: CommunityProject[];
  studyGroups: CommunityStudyGroup[];
  notifications: CommunityNotification[];
  moderationQueue: CommunityReport[];
  auditLog: ModerationAuditEntry[];
}

export const akatsukiService = {
  getWorkspace: (params?: {
    roomId?: string;
    query?: string;
    postType?: string;
    sort?: 'latest' | 'popular';
  }): Promise<AkatsukiWorkspace> => {
    const qs = new URLSearchParams();
    if (params?.roomId) qs.set('roomId', params.roomId);
    if (params?.query) qs.set('query', params.query);
    if (params?.postType) qs.set('postType', params.postType);
    if (params?.sort) qs.set('sort', params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<AkatsukiWorkspace>(`/akatsuki/workspace${suffix}`);
  },

  updatePrivacy: (payload: {
    optedIn?: boolean;
    notificationPrefs?: Partial<CommunityNotificationPrefs>;
  }): Promise<{ profile: CommunityProfile }> =>
    apiRequest('/akatsuki/privacy', { method: 'PUT', body: payload }),

  createPost: (payload: {
    roomId: string;
    postType: PostType;
    title: string;
    content: string;
    codeSnippet?: string;
    imageUrl?: string;
    tags?: string[];
  }): Promise<{ post: CommunityPost }> =>
    apiRequest('/akatsuki/posts', { method: 'POST', body: payload }),

  updatePost: (
    postId: string,
    payload: { title?: string; content?: string; codeSnippet?: string }
  ): Promise<{ post: CommunityPost }> =>
    apiRequest(`/akatsuki/posts/${postId}`, { method: 'PATCH', body: payload }),

  deletePost: (postId: string): Promise<{ deleted: boolean }> =>
    apiRequest(`/akatsuki/posts/${postId}`, { method: 'DELETE' }),

  toggleSavePost: (postId: string): Promise<{ saved: boolean }> =>
    apiRequest(`/akatsuki/posts/${postId}/save`, { method: 'POST' }),

  reactToPost: (postId: string, reactionType: 'helpful' | 'insightful') =>
    apiRequest(`/akatsuki/posts/${postId}/react`, {
      method: 'POST',
      body: { reactionType },
    }),

  addPostComment: (postId: string, content: string) =>
    apiRequest(`/akatsuki/posts/${postId}/comments`, {
      method: 'POST',
      body: { content },
    }),

  createProject: (payload: {
    title: string;
    description: string;
    category: ProjectCategory;
    technologies?: string[];
    learningObjectives?: string;
    progressPercent?: number;
    screenshotUrl?: string;
  }) => apiRequest('/akatsuki/projects', { method: 'POST', body: payload }),

  addProjectComment: (projectId: string, content: string) =>
    apiRequest(`/akatsuki/projects/${projectId}/comments`, {
      method: 'POST',
      body: { content },
    }),

  createStudyGroup: (payload: {
    name: string;
    roomId: string;
    missionTitle: string;
    sharedResources?: string[];
    targetCount?: number;
  }) => apiRequest('/akatsuki/groups', { method: 'POST', body: payload }),

  joinStudyGroup: (groupId: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/join`, { method: 'POST' }),

  advanceGroupMission: (groupId: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/progress`, { method: 'POST' }),

  reportContent: (payload: {
    targetType: 'post' | 'comment' | 'project';
    targetId: string;
    reason: string;
  }) => apiRequest('/akatsuki/reports', { method: 'POST', body: payload }),

  moderateReport: (
    reportId: string,
    decision: 'approved' | 'removed' | 'dismissed',
    note?: string
  ) =>
    apiRequest(`/akatsuki/reports/${reportId}/moderate`, {
      method: 'POST',
      body: { decision, note },
    }),

  blockAlias: (alias: string, block = true) =>
    apiRequest('/akatsuki/block', { method: 'POST', body: { alias, block } }),

  markNotificationRead: (notifId: string) =>
    apiRequest(`/akatsuki/notifications/${notifId}/read`, { method: 'POST' }),

  runAiAssistant: (
    mode: 'explain' | 'summarize' | 'code_help' | 'review_accuracy',
    prompt: string
  ): Promise<{
    aiGenerated: boolean;
    verificationNotice: string;
    response: string;
  }> =>
    apiRequest('/akatsuki/ai-assistant', {
      method: 'POST',
      body: { mode, prompt },
      timeoutMs: 30000,
    }),
};
