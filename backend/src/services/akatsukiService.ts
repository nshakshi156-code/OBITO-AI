import crypto from 'crypto';

import { AiProviderError, generateAiResponse } from './aiProviderService';
import { awardProgressionEvent } from './rankEngineService';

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

export type ModerationStatus = 'approved' | 'flagged' | 'removed';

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
  authorKey: string;
  authorAlias: string;
  content: string;
  moderationStatus: ModerationStatus;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  authorKey: string;
  authorAlias: string;
  roomId: string;
  postType: PostType;
  title: string;
  content: string;
  codeSnippet: string;
  imageUrl: string;
  tags: string[];
  reactions: { helpful: number; insightful: number };
  reactedBy: string[];
  moderationStatus: ModerationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityProject {
  id: string;
  authorKey: string;
  authorAlias: string;
  title: string;
  description: string;
  category: ProjectCategory;
  technologies: string[];
  learningObjectives: string;
  progressPercent: number;
  screenshotUrl: string;
  moderationStatus: ModerationStatus;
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
  createdAt: string;
}

export interface CommunityReport {
  id: string;
  reporterKey: string;
  targetType: 'post' | 'comment' | 'project';
  targetId: string;
  targetAlias: string;
  reason: string;
  status: 'pending' | 'approved' | 'removed' | 'dismissed';
  moderatorNote: string;
  createdAt: string;
  resolvedAt?: string;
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
  ownerKey: string;
  notifType: keyof CommunityNotificationPrefs;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export const DISCUSSION_ROOMS: DiscussionRoom[] = [
  {
    id: 'math-academy',
    name: 'Mathematics Academy',
    subject: 'Mathematics',
    description: 'Algebra, calculus, geometry proofs, and step-by-step problem solving.',
    pinnedMaterial: 'Pinned: Quadratic Equations & Trigonometry Identity Reference',
    resources: ['Sharingan AI Step-by-Step Mode', 'Kamui Library Formula Sheets'],
  },
  {
    id: 'physics-academy',
    name: 'Physics Academy',
    subject: 'Physics',
    description: 'Mechanics, optics, electromagnetism, and conceptual derivations.',
    pinnedMaterial: 'Pinned: Newton Laws & Free-Body Diagram Checklist',
    resources: ['Training Ground Physics Lab', 'Wave & Ray Optics Guide'],
  },
  {
    id: 'chemistry-academy',
    name: 'Chemistry Academy',
    subject: 'Chemistry',
    description: 'Atomic structure, stoichiometry, chemical bonding, and organic mechanisms.',
    pinnedMaterial: 'Pinned: Periodic Trends & Equation Balancing Rules',
    resources: ['Training Ground Chemistry Lab', 'Valency & Bonding Summary'],
  },
  {
    id: 'biology-academy',
    name: 'Biology Academy',
    subject: 'Biology',
    description: 'Cell biology, genetics, human physiology, and ecology.',
    pinnedMaterial: 'Pinned: Photosynthesis & Cellular Respiration Pathways',
    resources: ['Training Ground Microscope Lab', 'NCERT Biology Diagrams'],
  },
  {
    id: 'cs-academy',
    name: 'Computer Science Academy',
    subject: 'Computer Science',
    description: 'Data structures, algorithms, databases, and computer architecture.',
    pinnedMaterial: 'Pinned: Time Complexity & Recursion Fundamentals',
    resources: ['Training Ground Coding Lab', 'Algorithmic Thinking Notes'],
  },
  {
    id: 'coding-dojo',
    name: 'Coding Dojo',
    subject: 'Coding',
    description: 'Python, JavaScript, debugging challenges, and clean code reviews.',
    pinnedMaterial: 'Pinned: Safe Code Sharing & Debugging Checklist',
    resources: ['Shinobi Arcade Code Ninja', 'Python & JS Sandbox'],
  },
  {
    id: 'robotics-workshop',
    name: 'Robotics Workshop',
    subject: 'Robotics',
    description: 'Sensors, actuators, PID logic, and autonomous navigation mazes.',
    pinnedMaterial: 'Pinned: Sensor Logic & Kinematics Starter Notes',
    resources: ['Training Ground Robotics Lab', 'Electronics Breadboard Lab'],
  },
  {
    id: 'engineering-zone',
    name: 'Engineering Zone',
    subject: 'Engineering',
    description: 'Circuits, Ohm’s law, applied mechanics, and system design.',
    pinnedMaterial: 'Pinned: DC Circuit Analysis & Multimeter Safety Guide',
    resources: ['Training Ground Electronics Lab', 'Circuit Simulation Notes'],
  },
  {
    id: 'exam-prep',
    name: 'Competitive Exam Preparation',
    subject: 'Exam Prep',
    description: 'JEE, NEET, CUET, and Olympiad strategies and doubt resolution.',
    pinnedMaterial: 'Pinned: Official Syllabus Tracking & Mistake Log Template',
    resources: ['Hokage Exam Hall', 'Infinite Tsukuyomi Mock Arena'],
  },
  {
    id: 'general-hall',
    name: 'General Knowledge Hall',
    subject: 'General',
    description: 'Study habits, revision workflows, and interdisciplinary discoveries.',
    pinnedMaterial: 'Pinned: Spaced Repetition & Active Recall Guide',
    resources: ['Scrolls of Knowledge', 'Shinobi Missions Planner'],
  },
];

export const COMMUNITY_RULES: string[] = [
  'Participation is optional and pseudonymous. Never share real names, emails, phone numbers, ages, schools, or locations.',
  'No unrestricted direct messages. All collaboration happens in moderated rooms, projects, or teacher-managed study groups.',
  'Share only accurate, respectful educational content, original notes, or your own project work.',
  'AI-assisted explanations are labeled clearly and should be verified against your curriculum.',
];

const BLOCKED_TERMS = ['hate', 'harass', 'spamlink', 'scam', 'cheat-leak'];
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(\+?\d[\d\s-]{7,}\d)/;

const profilesStore = new Map<string, CommunityProfile>();
const postsStore: CommunityPost[] = [];
const commentsStore: CommunityComment[] = [];
const savedStore = new Map<string, Set<string>>();
const projectsStore: CommunityProject[] = [];
const groupsStore: CommunityStudyGroup[] = [];
const reportsStore: CommunityReport[] = [];
const auditStore: ModerationAuditEntry[] = [];
const notificationsStore: CommunityNotification[] = [];
const recentPostTimes = new Map<string, number[]>();

function defaultAlias(ownerKey: string): string {
  const hash = crypto.createHash('sha256').update(ownerKey).digest('hex').slice(0, 4).toUpperCase();
  return `Shinobi-${hash}`;
}

export function getOrCreateCommunityProfile(ownerKey: string): CommunityProfile {
  let profile = profilesStore.get(ownerKey);
  if (!profile) {
    profile = {
      ownerKey,
      pseudonymousAlias: defaultAlias(ownerKey),
      optedIn: false,
      blockedAliases: [],
      notificationPrefs: {
        responses: true,
        projectFeedback: true,
        groupUpdates: true,
        moderationDecisions: true,
        announcements: true,
      },
      updatedAt: new Date().toISOString(),
    };
    profilesStore.set(ownerKey, profile);
  }
  return profile;
}

function pushNotification(
  ownerKey: string,
  notifType: keyof CommunityNotificationPrefs,
  title: string,
  message: string
) {
  const prof = getOrCreateCommunityProfile(ownerKey);
  if (!prof.notificationPrefs[notifType]) return;
  notificationsStore.unshift({
    id: crypto.randomUUID(),
    ownerKey,
    notifType,
    title,
    message,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

function validateSafeImageUrl(url?: string): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return trimmed;
  }
  throw new Error('Only HTTPS image URLs or PNG/JPEG/WebP image data are permitted.');
}

function checkContentSafety(text: string): { ok: boolean; reason?: string } {
  const lower = text.toLowerCase();
  for (const term of BLOCKED_TERMS) {
    if (lower.includes(term)) {
      return { ok: false, reason: `Content blocked by safety filter (disallowed term: ${term}).` };
    }
  }
  if (EMAIL_RE.test(text) || PHONE_RE.test(text)) {
    return {
      ok: false,
      reason: 'Privacy protection: do not include email addresses or phone numbers in public posts.',
    };
  }
  return { ok: true };
}

function checkSpamRateLimit(ownerKey: string) {
  const now = Date.now();
  const recent = (recentPostTimes.get(ownerKey) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 10) {
    throw new Error('Rate limit reached: please wait before posting again.');
  }
  recent.push(now);
  recentPostTimes.set(ownerKey, recent);
}

export function getAkatsukiWorkspace(
  ownerKey: string,
  filters?: { roomId?: string; query?: string; postType?: string; sort?: 'latest' | 'popular' }
) {
  const profile = getOrCreateCommunityProfile(ownerKey);
  const blocked = new Set(profile.blockedAliases);
  const savedIds = savedStore.get(ownerKey) ?? new Set<string>();
  const q = (filters?.query ?? '').trim().toLowerCase();

  let visiblePosts = postsStore.filter(
    (p) => p.moderationStatus !== 'removed' && !blocked.has(p.authorAlias)
  );
  if (filters?.roomId && filters.roomId !== 'all') {
    visiblePosts = visiblePosts.filter((p) => p.roomId === filters.roomId);
  }
  if (filters?.postType && filters.postType !== 'all') {
    visiblePosts = visiblePosts.filter((p) => p.postType === filters.postType);
  }
  if (q) {
    visiblePosts = visiblePosts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }
  if (filters?.sort === 'popular') {
    visiblePosts = [...visiblePosts].sort(
      (a, b) =>
        b.reactions.helpful + b.reactions.insightful - (a.reactions.helpful + a.reactions.insightful)
    );
  }

  let visibleProjects = projectsStore.filter(
    (p) => p.moderationStatus !== 'removed' && !blocked.has(p.authorAlias)
  );
  if (q) {
    visibleProjects = visibleProjects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.technologies.some((t) => t.toLowerCase().includes(q))
    );
  }

  const commentsByTarget = new Map<string, CommunityComment[]>();
  for (const c of commentsStore) {
    if (c.moderationStatus === 'removed' || blocked.has(c.authorAlias)) continue;
    const list = commentsByTarget.get(c.targetId) ?? [];
    list.push(c);
    commentsByTarget.set(c.targetId, list);
  }

  return {
    profile,
    rules: COMMUNITY_RULES,
    rooms: DISCUSSION_ROOMS,
    posts: visiblePosts.map((p) => ({
      ...p,
      isSaved: savedIds.has(p.id),
      isOwner: p.authorKey === ownerKey,
      comments: commentsByTarget.get(p.id) ?? [],
    })),
    projects: visibleProjects.map((pr) => ({
      ...pr,
      isOwner: pr.authorKey === ownerKey,
      comments: commentsByTarget.get(pr.id) ?? [],
    })),
    studyGroups: groupsStore,
    notifications: notificationsStore.filter((n) => n.ownerKey === ownerKey).slice(0, 30),
    moderationQueue: reportsStore.slice(0, 30),
    auditLog: auditStore.slice(0, 30),
  };
}

export function updateCommunityPrivacy(
  ownerKey: string,
  input: { optedIn?: boolean; notificationPrefs?: Partial<CommunityNotificationPrefs> }
): CommunityProfile {
  const profile = getOrCreateCommunityProfile(ownerKey);
  if (typeof input.optedIn === 'boolean') {
    profile.optedIn = input.optedIn;
  }
  if (input.notificationPrefs) {
    profile.notificationPrefs = { ...profile.notificationPrefs, ...input.notificationPrefs };
  }
  profile.updatedAt = new Date().toISOString();
  return profile;
}

export async function createPost(
  ownerKey: string,
  input: {
    roomId: string;
    postType: PostType;
    title: string;
    content: string;
    codeSnippet?: string;
    imageUrl?: string;
    tags?: string[];
  }
) {
  const profile = getOrCreateCommunityProfile(ownerKey);
  checkSpamRateLimit(ownerKey);

  const safety = checkContentSafety(`${input.title} ${input.content} ${input.codeSnippet ?? ''}`);
  if (!safety.ok) {
    throw new Error(safety.reason);
  }
  const safeImageUrl = validateSafeImageUrl(input.imageUrl);

  const now = new Date().toISOString();
  const post: CommunityPost = {
    id: crypto.randomUUID(),
    authorKey: ownerKey,
    authorAlias: profile.pseudonymousAlias,
    roomId: input.roomId,
    postType: input.postType,
    title: input.title.trim(),
    content: input.content.trim(),
    codeSnippet: (input.codeSnippet ?? '').trim(),
    imageUrl: safeImageUrl,
    tags: (input.tags ?? []).slice(0, 6),
    reactions: { helpful: 0, insightful: 0 },
    reactedBy: [],
    moderationStatus: 'approved',
    createdAt: now,
    updatedAt: now,
  };
  postsStore.unshift(post);

  await awardProgressionEvent(ownerKey, {
    idempotencyKey: `community-post-${post.id}`,
    sourceModule: 'akatsuki-community',
    activityType: 'knowledge-post',
    xpAmount: 20,
    coinsAmount: 5,
    description: `Shared educational post: ${post.title}`,
  });

  return post;
}

export function updatePost(
  ownerKey: string,
  postId: string,
  input: { title?: string; content?: string; codeSnippet?: string }
): CommunityPost {
  const post = postsStore.find((p) => p.id === postId);
  if (!post) throw new Error('Post not found.');
  if (post.authorKey !== ownerKey) throw new Error('Only the author can edit this post.');

  const nextTitle = input.title !== undefined ? input.title.trim() : post.title;
  const nextContent = input.content !== undefined ? input.content.trim() : post.content;
  const safety = checkContentSafety(`${nextTitle} ${nextContent} ${input.codeSnippet ?? ''}`);
  if (!safety.ok) throw new Error(safety.reason);

  post.title = nextTitle;
  post.content = nextContent;
  if (input.codeSnippet !== undefined) post.codeSnippet = input.codeSnippet.trim();
  post.updatedAt = new Date().toISOString();
  return post;
}

export function deletePost(ownerKey: string, postId: string): void {
  const idx = postsStore.findIndex((p) => p.id === postId);
  if (idx === -1) throw new Error('Post not found.');
  if (postsStore[idx].authorKey !== ownerKey) {
    throw new Error('Only the author can delete this post.');
  }
  postsStore.splice(idx, 1);
}

export function toggleSavePost(ownerKey: string, postId: string): { saved: boolean } {
  const post = postsStore.find((p) => p.id === postId);
  if (!post) throw new Error('Post not found.');
  let set = savedStore.get(ownerKey);
  if (!set) {
    set = new Set();
    savedStore.set(ownerKey, set);
  }
  if (set.has(postId)) {
    set.delete(postId);
    return { saved: false };
  }
  set.add(postId);
  return { saved: true };
}

export async function reactToPost(
  ownerKey: string,
  postId: string,
  reactionType: 'helpful' | 'insightful'
): Promise<CommunityPost> {
  const post = postsStore.find((p) => p.id === postId);
  if (!post) throw new Error('Post not found.');
  const key = `${ownerKey}:${reactionType}`;
  if (!post.reactedBy.includes(key)) {
    post.reactedBy.push(key);
    post.reactions[reactionType] += 1;
    if (post.authorKey !== ownerKey) {
      await awardProgressionEvent(post.authorKey, {
        idempotencyKey: `community-react-${postId}-${key}`,
        sourceModule: 'akatsuki-community',
        activityType: 'helpful-contribution',
        xpAmount: 10,
        coinsAmount: 2,
        description: `Received ${reactionType} reaction on "${post.title}"`,
      });
    }
  }
  return post;
}

export function addComment(
  ownerKey: string,
  targetType: 'post' | 'project',
  targetId: string,
  content: string
): CommunityComment {
  const profile = getOrCreateCommunityProfile(ownerKey);
  const safety = checkContentSafety(content);
  if (!safety.ok) throw new Error(safety.reason);

  let targetAuthorKey: string | null = null;
  let targetTitle = '';
  if (targetType === 'post') {
    const p = postsStore.find((x) => x.id === targetId);
    if (!p) throw new Error('Post not found.');
    targetAuthorKey = p.authorKey;
    targetTitle = p.title;
  } else {
    const pr = projectsStore.find((x) => x.id === targetId);
    if (!pr) throw new Error('Project not found.');
    targetAuthorKey = pr.authorKey;
    targetTitle = pr.title;
  }

  const comment: CommunityComment = {
    id: crypto.randomUUID(),
    targetType,
    targetId,
    authorKey: ownerKey,
    authorAlias: profile.pseudonymousAlias,
    content: content.trim(),
    moderationStatus: 'approved',
    createdAt: new Date().toISOString(),
  };
  commentsStore.push(comment);

  if (targetAuthorKey && targetAuthorKey !== ownerKey) {
    pushNotification(
      targetAuthorKey,
      targetType === 'post' ? 'responses' : 'projectFeedback',
      targetType === 'post' ? 'New response to your post' : 'New project feedback',
      `${profile.pseudonymousAlias} commented on "${targetTitle}".`
    );
  }

  return comment;
}

export async function createProject(
  ownerKey: string,
  input: {
    title: string;
    description: string;
    category: ProjectCategory;
    technologies?: string[];
    learningObjectives?: string;
    progressPercent?: number;
    screenshotUrl?: string;
  }
) {
  const profile = getOrCreateCommunityProfile(ownerKey);
  checkSpamRateLimit(ownerKey);
  const safety = checkContentSafety(`${input.title} ${input.description} ${input.learningObjectives ?? ''}`);
  if (!safety.ok) throw new Error(safety.reason);
  const safeUrl = validateSafeImageUrl(input.screenshotUrl);

  const project: CommunityProject = {
    id: crypto.randomUUID(),
    authorKey: ownerKey,
    authorAlias: profile.pseudonymousAlias,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    technologies: (input.technologies ?? []).slice(0, 8),
    learningObjectives: (input.learningObjectives ?? '').trim(),
    progressPercent: Math.max(0, Math.min(100, input.progressPercent ?? 100)),
    screenshotUrl: safeUrl,
    moderationStatus: 'approved',
    createdAt: new Date().toISOString(),
  };
  projectsStore.unshift(project);

  await awardProgressionEvent(ownerKey, {
    idempotencyKey: `community-project-${project.id}`,
    sourceModule: 'akatsuki-community',
    activityType: 'project-showcase',
    xpAmount: 35,
    coinsAmount: 10,
    description: `Showcased student project: ${project.title}`,
  });

  return project;
}

export function createStudyGroup(
  ownerKey: string,
  input: { name: string; roomId: string; missionTitle: string; sharedResources?: string[]; targetCount?: number }
): CommunityStudyGroup {
  const profile = getOrCreateCommunityProfile(ownerKey);
  const safety = checkContentSafety(`${input.name} ${input.missionTitle}`);
  if (!safety.ok) throw new Error(safety.reason);

  const group: CommunityStudyGroup = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    roomId: input.roomId,
    teacherAlias: profile.pseudonymousAlias,
    missionTitle: input.missionTitle.trim(),
    sharedResources: (input.sharedResources ?? []).slice(0, 6),
    memberAliases: [profile.pseudonymousAlias],
    progressCount: 0,
    targetCount: Math.max(1, Math.min(20, input.targetCount ?? 5)),
    createdAt: new Date().toISOString(),
  };
  groupsStore.unshift(group);
  return group;
}

export function joinStudyGroup(ownerKey: string, groupId: string): CommunityStudyGroup {
  const profile = getOrCreateCommunityProfile(ownerKey);
  const group = groupsStore.find((g) => g.id === groupId);
  if (!group) throw new Error('Study group not found.');
  if (!group.memberAliases.includes(profile.pseudonymousAlias)) {
    group.memberAliases.push(profile.pseudonymousAlias);
    pushNotification(
      ownerKey,
      'groupUpdates',
      'Joined Study Group',
      `You joined "${group.name}" — Mission: ${group.missionTitle}.`
    );
  }
  return group;
}

export function advanceGroupMission(ownerKey: string, groupId: string): CommunityStudyGroup {
  const profile = getOrCreateCommunityProfile(ownerKey);
  const group = groupsStore.find((g) => g.id === groupId);
  if (!group) throw new Error('Study group not found.');
  if (!group.memberAliases.includes(profile.pseudonymousAlias)) {
    throw new Error('Join the study group before updating mission progress.');
  }
  group.progressCount = Math.min(group.targetCount, group.progressCount + 1);
  return group;
}

export function reportContent(
  ownerKey: string,
  input: { targetType: 'post' | 'comment' | 'project'; targetId: string; reason: string }
): CommunityReport {
  let targetAlias = 'Unknown';
  if (input.targetType === 'post') {
    const p = postsStore.find((x) => x.id === input.targetId);
    if (!p) throw new Error('Target post not found.');
    targetAlias = p.authorAlias;
  } else if (input.targetType === 'project') {
    const pr = projectsStore.find((x) => x.id === input.targetId);
    if (!pr) throw new Error('Target project not found.');
    targetAlias = pr.authorAlias;
  } else {
    const c = commentsStore.find((x) => x.id === input.targetId);
    if (!c) throw new Error('Target comment not found.');
    targetAlias = c.authorAlias;
  }

  const report: CommunityReport = {
    id: crypto.randomUUID(),
    reporterKey: ownerKey,
    targetType: input.targetType,
    targetId: input.targetId,
    targetAlias,
    reason: input.reason.trim(),
    status: 'pending',
    moderatorNote: '',
    createdAt: new Date().toISOString(),
  };
  reportsStore.unshift(report);
  pushNotification(
    ownerKey,
    'moderationDecisions',
    'Report Submitted',
    `Your report on ${input.targetType} by ${targetAlias} is queued for moderation.`
  );
  return report;
}

export function blockUserAlias(ownerKey: string, alias: string, block: boolean): CommunityProfile {
  const profile = getOrCreateCommunityProfile(ownerKey);
  if (alias === profile.pseudonymousAlias) {
    throw new Error('You cannot block your own alias.');
  }
  if (block) {
    if (!profile.blockedAliases.includes(alias)) profile.blockedAliases.push(alias);
  } else {
    profile.blockedAliases = profile.blockedAliases.filter((a) => a !== alias);
  }
  profile.updatedAt = new Date().toISOString();
  return profile;
}

export function moderateReport(
  ownerKey: string,
  reportId: string,
  decision: 'approved' | 'removed' | 'dismissed',
  note?: string
): CommunityReport {
  const moderator = getOrCreateCommunityProfile(ownerKey);
  const report = reportsStore.find((r) => r.id === reportId);
  if (!report) throw new Error('Report not found.');

  report.status = decision;
  report.moderatorNote = (note ?? '').trim();
  report.resolvedAt = new Date().toISOString();

  if (decision === 'removed') {
    if (report.targetType === 'post') {
      const p = postsStore.find((x) => x.id === report.targetId);
      if (p) p.moderationStatus = 'removed';
    } else if (report.targetType === 'project') {
      const pr = projectsStore.find((x) => x.id === report.targetId);
      if (pr) pr.moderationStatus = 'removed';
    } else {
      const c = commentsStore.find((x) => x.id === report.targetId);
      if (c) c.moderationStatus = 'removed';
    }
  }

  auditStore.unshift({
    id: crypto.randomUUID(),
    moderatorAlias: moderator.pseudonymousAlias,
    action: `report_${decision}`,
    targetType: report.targetType,
    targetId: report.targetId,
    note: report.moderatorNote || `Report ${decision}`,
    createdAt: new Date().toISOString(),
  });

  pushNotification(
    report.reporterKey,
    'moderationDecisions',
    'Moderation Decision',
    `Report (${report.targetType}) was marked as ${decision}.`
  );

  return report;
}

export function markNotificationRead(ownerKey: string, notifId: string): void {
  const n = notificationsStore.find((x) => x.id === notifId && x.ownerKey === ownerKey);
  if (n) n.read = true;
}

export async function runCommunityAiAssistant(
  _ownerKey: string,
  input: { mode: 'explain' | 'summarize' | 'code_help' | 'review_accuracy'; prompt: string }
) {
  const prompt = [
    `You are SHARINGAN AI, the Community Learning Assistant inside OBITO AI — THE SHINOBI ACADEMY.`,
    `Clearly identify your response as AI-generated educational guidance and never treat unverified student posts as authoritative.`,
    `Mode: ${input.mode}`,
    `Student Request / Discussion Content:\n${input.prompt}`,
  ].join('\n\n');

  try {
    const response = await generateAiResponse({
      message: prompt,
      mode: 'detailed',
      language: 'English',
    });

    if (!response) {
      throw new AiProviderError('AI Community Assistant returned an empty response.', 502, 'AI_ASSISTANT_EMPTY');
    }

    return {
      aiGenerated: true,
      verificationNotice: 'AI-generated guidance — verify against official curriculum sources.',
      mode: input.mode,
      response,
    };
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    throw new AiProviderError('Unable to reach AI Community Assistant.', 502, 'AI_ASSISTANT_ERROR');
  }
}
