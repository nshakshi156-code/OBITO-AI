import { apiRequest } from './client';

export type PostType =
  | 'explanation'
  | 'notes'
  | 'tip'
  | 'question'
  | 'diagram'
  | 'code'
  | 'robotics'
  | 'science'
  | 'equation'
  | 'project_demo'
  | 'quiz'
  | 'poll';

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
  username: string;
  avatarUrl: string;
  bio: string;
  learningInterests: string[];
  achievements: string[];
  badges: string[];
  visibility: 'public' | 'friends' | 'private';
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
  parentId?: string;
  acceptedAnswer?: boolean;
  reactions?: { appreciation: number };
  isOwner?: boolean;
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
  reactions: { helpful: number; insightful: number; appreciation?: number };
  poll?: { question: string; options: string[]; votes: Record<string, number>; votedBy?: string[] };
  quiz?: { question: string; options: string[]; hasAnswered?: boolean; results?: Record<string, number>; correctIndex?: number };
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
  description?: string;
  subject?: string;
  category?: 'study' | 'exam_prep' | 'coding' | 'robotics' | 'innovation' | 'project';
  visibility?: 'public' | 'invitation';
  requiresApproval?: boolean;
  rules?: string[];
  announcements?: { text: string; createdAt: string }[];
  achievementNames?: string[];
  goal?: string;
  goalProgress?: number;
  goalTarget?: number;
  schedule?: string;
  sharedResources: string[];
  memberAliases: string[];
  progressCount: number;
  targetCount: number;
  isOwner?: boolean;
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
    category?: 'for_you' | 'following' | 'trending' | 'latest' | 'unanswered' | 'my_subjects' | 'saved';
    limit?: number;
    cursor?: string;
  }): Promise<AkatsukiWorkspace> => {
    const qs = new URLSearchParams();
    if (params?.roomId) qs.set('roomId', params.roomId);
    if (params?.query) qs.set('query', params.query);
    if (params?.postType) qs.set('postType', params.postType);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.category) qs.set('category', params.category);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.cursor) qs.set('cursor', params.cursor);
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
    poll?: { question: string; options: string[] };
    quiz?: { question: string; options: string[]; correctIndex: number };
  }): Promise<{ post: CommunityPost }> =>
    apiRequest('/akatsuki/posts', { method: 'POST', body: payload }),

  updatePost: (
    postId: string,
    payload: { title?: string; content?: string; codeSnippet?: string; imageUrl?: string; poll?: { question: string; options: string[] }; quiz?: { question: string; options: string[]; correctIndex: number } }
  ): Promise<{ post: CommunityPost }> =>
    apiRequest(`/akatsuki/posts/${postId}`, { method: 'PATCH', body: payload }),

  deletePost: (postId: string): Promise<{ deleted: boolean }> =>
    apiRequest(`/akatsuki/posts/${postId}`, { method: 'DELETE' }),

  toggleSavePost: (postId: string): Promise<{ saved: boolean }> =>
    apiRequest(`/akatsuki/posts/${postId}/save`, { method: 'POST' }),

  reactToPost: (postId: string, reactionType: 'helpful' | 'insightful' | 'appreciation') =>
    apiRequest(`/akatsuki/posts/${postId}/react`, {
      method: 'POST',
      body: { reactionType },
    }),

  addPostComment: (postId: string, content: string, parentId?: string) =>
    apiRequest(`/akatsuki/posts/${postId}/comments`, {
      method: 'POST',
      body: { content, parentId },
    }),
  updateComment: (commentId: string, content: string) =>
    apiRequest(`/akatsuki/comments/${commentId}`, { method: 'PATCH', body: { content } }),
  deleteComment: (commentId: string) =>
    apiRequest(`/akatsuki/comments/${commentId}`, { method: 'DELETE' }),
  reactToComment: (commentId: string) =>
    apiRequest(`/akatsuki/comments/${commentId}/react`, { method: 'POST' }),
  acceptCommentAnswer: (postId: string, commentId: string) =>
    apiRequest(`/akatsuki/posts/${postId}/comments/${commentId}/accept`, { method: 'POST' }),
  votePoll: (postId: string, optionIndex: number) =>
    apiRequest(`/akatsuki/posts/${postId}/poll-vote`, { method: 'POST', body: { optionIndex } }),
  answerQuiz: (postId: string, optionIndex: number): Promise<{ post: CommunityPost; correct: boolean }> =>
    apiRequest(`/akatsuki/posts/${postId}/quiz-answer`, { method: 'POST', body: { optionIndex } }),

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
    description?: string;
    subject?: string;
    category?: 'study' | 'exam_prep' | 'coding' | 'robotics' | 'innovation' | 'project';
    visibility?: 'public' | 'invitation';
    requiresApproval?: boolean;
    rules?: string[];
    goal?: string;
    goalTarget?: number;
    schedule?: string;
  }) => apiRequest('/akatsuki/groups', { method: 'POST', body: payload }),

  joinStudyGroup: (groupId: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/join`, { method: 'POST' }),

  advanceGroupMission: (groupId: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/progress`, { method: 'POST' }),
  updateStudyGroup: (groupId: string, payload: Record<string, unknown>) =>
    apiRequest(`/akatsuki/groups/${groupId}`, { method: 'PATCH', body: payload }),
  deleteStudyGroup: (groupId: string) =>
    apiRequest(`/akatsuki/groups/${groupId}`, { method: 'DELETE' }),
  leaveStudyGroup: (groupId: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/leave`, { method: 'POST' }),
  inviteStudyGroupMember: (groupId: string, username: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/invites`, { method: 'POST', body: { username } }),
  getStudyGroupInvitations: () =>
    apiRequest('/akatsuki/group-invitations'),
  respondStudyGroupInvitation: (invitationId: string, accept: boolean) =>
    apiRequest(`/akatsuki/group-invitations/${invitationId}/respond`, { method: 'POST', body: { accept } }),
  approveStudyGroupMember: (groupId: string, memberKey: string, approve: boolean) =>
    apiRequest(`/akatsuki/groups/${groupId}/members/approve`, { method: 'POST', body: { memberKey, approve } }),
  postGroupDiscussion: (groupId: string, content: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/discussions`, { method: 'POST', body: { content } }),
  getGroupDiscussions: (groupId: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/discussions`),
  addGroupResource: (groupId: string, payload: { title: string; content: string; kind: 'note' | 'assignment' | 'whiteboard' | 'poll' }) =>
    apiRequest(`/akatsuki/groups/${groupId}/resources`, { method: 'POST', body: payload }),
  getGroupResources: (groupId: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/resources`),
  postGroupAnnouncement: (groupId: string, message: string) =>
    apiRequest(`/akatsuki/groups/${groupId}/announcements`, { method: 'POST', body: { message } }),
  updateGroupProgress: (groupId: string, increment = 1) =>
    apiRequest(`/akatsuki/groups/${groupId}/goal-progress`, { method: 'POST', body: { increment } }),
  runGroupAiMentor: (groupId: string, payload: {
    mode: 'explain' | 'quiz' | 'summarize' | 'doubts' | 'activities' | 'schedule' | 'languages' | 'socratic';
    prompt: string;
    language?: string;
  }) => apiRequest(`/akatsuki/groups/${groupId}/ai-mentor`, { method: 'POST', body: payload, timeoutMs: 30000 }),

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

  getMyProfile: (): Promise<{ profile: CommunityProfile }> =>
    apiRequest('/akatsuki/profiles/me'),
  updateProfile: (payload: {
    username?: string;
    pseudonymousAlias?: string;
    avatarUrl?: string;
    bio?: string;
    learningInterests?: string[];
    achievements?: string[];
    badges?: string[];
    visibility?: 'public' | 'friends' | 'private';
  }): Promise<{ profile: CommunityProfile }> =>
    apiRequest('/akatsuki/profiles/me', { method: 'PUT', body: payload }),
  searchProfiles: (query: string): Promise<{ profiles: CommunityProfile[] }> =>
    apiRequest(`/akatsuki/profiles/search?q=${encodeURIComponent(query)}`),
  getProfile: (username: string): Promise<{ profile: CommunityProfile }> =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}`),
  sendFriendRequest: (username: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/friend-request`, { method: 'POST' }),
  cancelFriendRequest: (username: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/friend-request`, { method: 'DELETE' }),
  acceptFriendRequest: (username: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/friend-request/accept`, { method: 'POST' }),
  rejectFriendRequest: (username: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/friend-request/reject`, { method: 'POST' }),
  getFriendRequests: (): Promise<{ incoming: CommunityProfile[]; outgoing: CommunityProfile[] }> =>
    apiRequest('/akatsuki/friend-requests'),
  getFriends: (): Promise<{ friends: CommunityProfile[] }> =>
    apiRequest('/akatsuki/friends'),
  removeFriend: (username: string) =>
    apiRequest(`/akatsuki/friends/${encodeURIComponent(username)}`, { method: 'DELETE' }),
  followProfile: (username: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/follow`, { method: 'POST' }),
  unfollowProfile: (username: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/follow`, { method: 'DELETE' }),
  getFollowers: (): Promise<{ profiles: CommunityProfile[] }> =>
    apiRequest('/akatsuki/followers'),
  getFollowing: (): Promise<{ profiles: CommunityProfile[] }> =>
    apiRequest('/akatsuki/following'),
  blockProfile: (username: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/block`, { method: 'POST' }),
  unblockProfile: (username: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/block`, { method: 'DELETE' }),
  reportProfile: (username: string, reason: string) =>
    apiRequest(`/akatsuki/profiles/${encodeURIComponent(username)}/report`, { method: 'POST', body: { reason } }),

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
