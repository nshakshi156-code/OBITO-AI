import crypto from 'crypto';
import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { env } from '../config/env';
import { AiProviderError, generateAiResponse } from './aiProviderService';
import { getFirebaseAdminStatus } from './firebaseAdminService';
import { awardProgressionEvent } from './rankEngineService';

export type PostType = 'explanation' | 'notes' | 'tip' | 'question' | 'diagram' | 'code' | 'robotics' | 'science' | 'equation' | 'project_demo' | 'quiz' | 'poll';
export type ProjectCategory = 'coding' | 'robotics' | 'virtual_lab' | 'science_model' | 'research' | 'creative';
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
  username: string;
  avatarUrl: string;
  bio: string;
  learningInterests: string[];
  achievements: string[];
  badges: string[];
  visibility: 'public' | 'friends' | 'private';
  optedIn: boolean;
  blockedAliases: string[];
  blockedOwnerKeys: string[];
  notificationPrefs: CommunityNotificationPrefs;
  updatedAt: string;
}

export interface CommunityRelationship {
  id: string;
  type: 'friend_request' | 'friend' | 'follow';
  fromOwnerKey: string;
  toOwnerKey: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface CommunityAccountReport {
  id: string;
  reporterKey: string;
  reportedOwnerKey: string;
  reportedAlias: string;
  reason: string;
  status: 'pending' | 'dismissed' | 'removed';
  createdAt: string;
}

export interface CommunityComment {
  id: string;
  targetType: 'post' | 'project';
  targetId: string;
  authorKey: string;
  authorAlias: string;
  parentId?: string;
  content: string;
  moderationStatus: ModerationStatus;
  createdAt: string;
  updatedAt?: string;
  acceptedAnswer?: boolean;
  reactions: { appreciation: number };
  reactedBy: string[];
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
  reactions: { helpful: number; insightful: number; appreciation: number };
  reactedBy: string[];
  poll?: { question: string; options: string[]; votes: Record<string, number>; votedBy: string[] };
  quiz?: { question: string; options: string[]; correctIndex: number; answeredBy: string[]; results: Record<string, number> };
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
  ownerKey: string;
  name: string;
  roomId: string;
  teacherAlias: string;
  missionTitle: string;
  description: string;
  subject: string;
  category: 'study' | 'exam_prep' | 'coding' | 'robotics' | 'innovation' | 'project';
  visibility: 'public' | 'invitation';
  requiresApproval: boolean;
  rules: string[];
  announcements: { text: string; createdAt: string }[];
  achievementNames: string[];
  goal: string;
  goalProgress: number;
  goalTarget: number;
  schedule: string;
  sharedResources: string[];
  memberAliases: string[];
  memberOwnerKeys: string[];
  progressCount: number;
  targetCount: number;
  createdAt: string;
}

export interface GroupMembership {
  id: string;
  groupId: string;
  ownerKey: string;
  alias: string;
  role: 'admin' | 'moderator' | 'member';
  status: 'pending' | 'approved';
  joinedAt: string;
}

export interface GroupInvitation {
  id: string;
  groupId: string;
  inviterKey: string;
  inviteeKey: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface GroupDiscussion {
  id: string;
  groupId: string;
  authorKey: string;
  authorAlias: string;
  content: string;
  moderationStatus: ModerationStatus;
  createdAt: string;
}

export interface GroupResource {
  id: string;
  groupId: string;
  authorKey: string;
  title: string;
  content: string;
  kind: 'note' | 'assignment' | 'whiteboard' | 'poll';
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
  { id: 'math-academy', name: 'Mathematics Academy', subject: 'Mathematics', description: 'Algebra, calculus, geometry proofs, and step-by-step problem solving.', pinnedMaterial: 'Pinned: Quadratic Equations & Trigonometry Identity Reference', resources: ['Sharingan AI Step-by-Step Mode', 'Kamui Library Formula Sheets'] },
  { id: 'physics-academy', name: 'Physics Academy', subject: 'Physics', description: 'Mechanics, optics, electromagnetism, and conceptual derivations.', pinnedMaterial: 'Pinned: Newton Laws & Free-Body Diagram Checklist', resources: ['Training Ground Physics Lab', 'Wave & Ray Optics Guide'] },
  { id: 'chemistry-academy', name: 'Chemistry Academy', subject: 'Chemistry', description: 'Atomic structure, stoichiometry, chemical bonding, and organic mechanisms.', pinnedMaterial: 'Pinned: Periodic Trends & Equation Balancing Rules', resources: ['Training Ground Chemistry Lab', 'Valency & Bonding Summary'] },
  { id: 'biology-academy', name: 'Biology Academy', subject: 'Biology', description: 'Cell biology, genetics, human physiology, and ecology.', pinnedMaterial: 'Pinned: Photosynthesis & Cellular Respiration Pathways', resources: ['Training Ground Microscope Lab', 'NCERT Biology Diagrams'] },
  { id: 'cs-academy', name: 'Computer Science Academy', subject: 'Computer Science', description: 'Data structures, algorithms, databases, and computer architecture.', pinnedMaterial: 'Pinned: Time Complexity & Recursion Fundamentals', resources: ['Training Ground Coding Lab', 'Algorithmic Thinking Notes'] },
  { id: 'coding-dojo', name: 'Coding Dojo', subject: 'Coding', description: 'Python, JavaScript, debugging challenges, and clean code reviews.', pinnedMaterial: 'Pinned: Safe Code Sharing & Debugging Checklist', resources: ['Shinobi Arcade Code Ninja', 'Python & JS Sandbox'] },
  { id: 'robotics-workshop', name: 'Robotics Workshop', subject: 'Robotics', description: 'Sensors, actuators, PID logic, and autonomous navigation mazes.', pinnedMaterial: 'Pinned: Sensor Logic & Kinematics Starter Notes', resources: ['Training Ground Robotics Lab', 'Electronics Breadboard Lab'] },
  { id: 'engineering-zone', name: 'Engineering Zone', subject: 'Engineering', description: 'Circuits, Ohm’s law, applied mechanics, and system design.', pinnedMaterial: 'Pinned: DC Circuit Analysis & Multimeter Safety Guide', resources: ['Training Ground Electronics Lab', 'Circuit Simulation Notes'] },
  { id: 'exam-prep', name: 'Competitive Exam Preparation', subject: 'Exam Prep', description: 'JEE, NEET, CUET, and Olympiad strategies and doubt resolution.', pinnedMaterial: 'Pinned: Official Syllabus Tracking & Mistake Log Template', resources: ['Hokage Exam Hall', 'Infinite Tsukuyomi Mock Arena'] },
  { id: 'general-hall', name: 'General Knowledge Hall', subject: 'General', description: 'Study habits, revision workflows, and interdisciplinary discoveries.', pinnedMaterial: 'Pinned: Spaced Repetition & Active Recall Guide', resources: ['Scrolls of Knowledge', 'Shinobi Missions Planner'] },
  { id: 'electronics-lab', name: 'Electronics Lab', subject: 'Electronics', description: 'Circuit components, embedded systems, sensors, PCB design, and safety.', pinnedMaterial: 'Pinned: Component Symbols & Breadboard Safety', resources: ['Training Ground Electronics Lab', 'Circuit Simulation Notes'] },
  { id: 'history-hall', name: 'History Hall', subject: 'History', description: 'Chronology, source analysis, world history, and historical interpretation.', pinnedMaterial: 'Pinned: Timeline & Source Evaluation Guide', resources: ['Kamui Library', 'Chronology Scrolls'] },
  { id: 'geography-hall', name: 'Geography Hall', subject: 'Geography', description: 'Physical geography, maps, climate, demography, and human geography.', pinnedMaterial: 'Pinned: Map Reading & Climate Interpretation', resources: ['Kamui Library', 'Map Practice Scrolls'] },
  { id: 'languages-hall', name: 'Languages Hall', subject: 'Languages', description: 'Vocabulary, grammar, reading, writing, translation, and speaking practice.', pinnedMaterial: 'Pinned: Active Recall Language Practice', resources: ['Kamui Library', 'Conversation Practice'] },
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
const recentPostTimes = new Map<string, number[]>();

export interface AkatsukiStore {
  getProfile(ownerKey: string): Promise<CommunityProfile | null>;
  setProfile(profile: CommunityProfile): Promise<void>;
  listProfiles(limit: number): Promise<CommunityProfile[]>;
  searchProfiles(query: string, limit: number): Promise<CommunityProfile[]>;
  getRelationship(id: string): Promise<CommunityRelationship | null>;
  setRelationship(relationship: CommunityRelationship): Promise<void>;
  deleteRelationship(id: string): Promise<void>;
  listRelationships(ownerKey: string, type: CommunityRelationship['type'], direction: 'incoming' | 'outgoing' | 'both', status?: CommunityRelationship['status']): Promise<CommunityRelationship[]>;
  setAccountReport(report: CommunityAccountReport): Promise<void>;
  listPosts(limit: number, cursor?: string): Promise<CommunityPost[]>;
  getPost(id: string): Promise<CommunityPost | null>;
  setPost(post: CommunityPost): Promise<void>;
  deletePost(id: string): Promise<void>;
  toggleSave(ownerKey: string, postId: string): Promise<boolean>;
  isSaved(ownerKey: string, postId: string): Promise<boolean>;
  react(ownerKey: string, postId: string, reactionType: 'helpful' | 'insightful' | 'appreciation'): Promise<CommunityPost>;
  listComments(targetId: string): Promise<CommunityComment[]>;
  getComment(id: string): Promise<CommunityComment | null>;
  setComment(comment: CommunityComment): Promise<void>;
  deleteComment(id: string): Promise<void>;
  reactToComment(ownerKey: string, commentId: string): Promise<CommunityComment>;
  votePoll(ownerKey: string, postId: string, optionIndex: number): Promise<CommunityPost>;
  answerQuiz(ownerKey: string, postId: string, optionIndex: number): Promise<{ post: CommunityPost; correct: boolean }>;
  listProjects(limit: number): Promise<CommunityProject[]>;
  getProject(id: string): Promise<CommunityProject | null>;
  setProject(project: CommunityProject): Promise<void>;
  listGroups(limit: number): Promise<CommunityStudyGroup[]>;
  getGroup(id: string): Promise<CommunityStudyGroup | null>;
  setGroup(group: CommunityStudyGroup): Promise<void>;
  deleteGroup(id: string): Promise<void>;
  getMembership(id: string): Promise<GroupMembership | null>;
  setMembership(membership: GroupMembership): Promise<void>;
  deleteMembership(id: string): Promise<void>;
  listMemberships(groupId: string): Promise<GroupMembership[]>;
  getInvitation(id: string): Promise<GroupInvitation | null>;
  setInvitation(invitation: GroupInvitation): Promise<void>;
  listInvitations(ownerKey: string): Promise<GroupInvitation[]>;
  setDiscussion(discussion: GroupDiscussion): Promise<void>;
  listDiscussions(groupId: string, limit: number): Promise<GroupDiscussion[]>;
  setResource(resource: GroupResource): Promise<void>;
  listResources(groupId: string, limit: number): Promise<GroupResource[]>;
  listReports(limit: number): Promise<CommunityReport[]>;
  getReport(id: string): Promise<CommunityReport | null>;
  setReport(report: CommunityReport): Promise<void>;
  listNotifications(ownerKey: string, limit: number): Promise<CommunityNotification[]>;
  setNotification(notification: CommunityNotification): Promise<void>;
  listAudit(limit: number): Promise<ModerationAuditEntry[]>;
  setAudit(entry: ModerationAuditEntry): Promise<void>;
}

const memory = {
  profiles: new Map<string, CommunityProfile>(),
  relationships: new Map<string, CommunityRelationship>(),
  accountReports: new Map<string, CommunityAccountReport>(),
  posts: new Map<string, CommunityPost>(),
  comments: new Map<string, CommunityComment>(),
  saved: new Set<string>(),
  projects: new Map<string, CommunityProject>(),
  groups: new Map<string, CommunityStudyGroup>(),
  memberships: new Map<string, GroupMembership>(),
  invitations: new Map<string, GroupInvitation>(),
  groupDiscussions: new Map<string, GroupDiscussion>(),
  groupResources: new Map<string, GroupResource>(),
  reports: new Map<string, CommunityReport>(),
  notifications: new Map<string, CommunityNotification>(),
  audit: new Map<string, ModerationAuditEntry>(),
};

function clone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }

const memoryStore: AkatsukiStore = {
  async getProfile(ownerKey) { return memory.profiles.get(ownerKey) ? clone(memory.profiles.get(ownerKey)!) : null; },
  async setProfile(profile) { memory.profiles.set(profile.ownerKey, clone(profile)); },
  async listProfiles(limit) {
    return clone(Array.from(memory.profiles.values()).slice(0, limit));
  },
  async searchProfiles(query, limit) {
    const q = query.trim().toLowerCase();
    return clone(Array.from(memory.profiles.values()).filter((profile) =>
      !q || profile.username.toLowerCase().includes(q) || profile.pseudonymousAlias.toLowerCase().includes(q)
    ).slice(0, limit));
  },
  async getRelationship(id) { return memory.relationships.get(id) ? clone(memory.relationships.get(id)!) : null; },
  async setRelationship(relationship) { memory.relationships.set(relationship.id, clone(relationship)); },
  async deleteRelationship(id) { memory.relationships.delete(id); },
  async listRelationships(ownerKey, type, direction, status) {
    return clone(Array.from(memory.relationships.values()).filter((relationship) =>
      relationship.type === type
      && (!status || relationship.status === status)
      && (direction === 'both'
        ? relationship.fromOwnerKey === ownerKey || relationship.toOwnerKey === ownerKey
        : direction === 'incoming'
          ? relationship.toOwnerKey === ownerKey
          : relationship.fromOwnerKey === ownerKey)
    ));
  },
  async setAccountReport(report) { memory.accountReports.set(report.id, clone(report)); },
  async listPosts(limit, cursor) {
    const all = Array.from(memory.posts.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const start = cursor ? all.findIndex((p) => p.createdAt < cursor) : 0;
    return clone(all.slice(start < 0 ? 0 : start, (start < 0 ? 0 : start) + limit));
  },
  async getPost(id) { return memory.posts.get(id) ? clone(memory.posts.get(id)!) : null; },
  async setPost(post) { memory.posts.set(post.id, clone(post)); },
  async deletePost(id) { memory.posts.delete(id); },
  async toggleSave(ownerKey, postId) {
    const key = `${ownerKey}:${postId}`;
    if (memory.saved.has(key)) { memory.saved.delete(key); return false; }
    memory.saved.add(key); return true;
  },
  async isSaved(ownerKey, postId) { return memory.saved.has(`${ownerKey}:${postId}`); },
  async react(ownerKey, postId, reactionType) {
    const post = memory.posts.get(postId);
    if (!post) throw new Error('Post not found.');
    post.reactions.appreciation ??= 0;
    const key = `${ownerKey}:${reactionType}`;
    if (!post.reactedBy.includes(key)) {
      post.reactedBy.push(key);
      post.reactions[reactionType] += 1;
      memory.posts.set(postId, clone(post));
    }
    return clone(post);
  },
  async listComments(targetId) { return clone(Array.from(memory.comments.values()).filter((c) => c.targetId === targetId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))); },
  async getComment(id) { return memory.comments.get(id) ? clone(memory.comments.get(id)!) : null; },
  async setComment(comment) { memory.comments.set(comment.id, clone(comment)); },
  async deleteComment(id) { memory.comments.delete(id); },
  async reactToComment(ownerKey, commentId) {
    const comment = memory.comments.get(commentId);
    if (!comment) throw new Error('Comment not found.');
    comment.reactions ??= { appreciation: 0 };
    comment.reactedBy ??= [];
    if (!comment.reactedBy.includes(ownerKey)) {
      comment.reactedBy.push(ownerKey);
      comment.reactions.appreciation += 1;
    }
    memory.comments.set(commentId, clone(comment));
    return clone(comment);
  },
  async votePoll(ownerKey, postId, optionIndex) {
    const post = memory.posts.get(postId);
    if (!post?.poll) throw new Error('Poll not found.');
    if (optionIndex < 0 || optionIndex >= post.poll.options.length) throw new Error('Invalid poll option.');
    post.poll.votedBy ??= [];
    if (post.poll.votedBy.includes(ownerKey)) throw new Error('You have already voted in this poll.');
    post.poll.votes[String(optionIndex)] = (post.poll.votes[String(optionIndex)] ?? 0) + 1;
    post.poll.votedBy.push(ownerKey);
    memory.posts.set(postId, clone(post));
    return clone(post);
  },
  async answerQuiz(ownerKey, postId, optionIndex) {
    const post = memory.posts.get(postId);
    if (!post?.quiz) throw new Error('Quiz not found.');
    if (optionIndex < 0 || optionIndex >= post.quiz.options.length) throw new Error('Invalid quiz option.');
    post.quiz.answeredBy ??= [];
    if (post.quiz.answeredBy.includes(ownerKey)) throw new Error('You have already answered this quiz.');
    post.quiz.results[String(optionIndex)] = (post.quiz.results[String(optionIndex)] ?? 0) + 1;
    post.quiz.answeredBy.push(ownerKey);
    memory.posts.set(postId, clone(post));
    return { post: clone(post), correct: post.quiz.correctIndex === optionIndex };
  },
  async listProjects(limit) { return clone(Array.from(memory.projects.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)); },
  async getProject(id) { return memory.projects.get(id) ? clone(memory.projects.get(id)!) : null; },
  async setProject(project) { memory.projects.set(project.id, clone(project)); },
  async listGroups(limit) { return clone(Array.from(memory.groups.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)); },
  async getGroup(id) { return memory.groups.get(id) ? clone(memory.groups.get(id)!) : null; },
  async setGroup(group) { memory.groups.set(group.id, clone(group)); },
  async deleteGroup(id) { memory.groups.delete(id); },
  async getMembership(id) { return memory.memberships.get(id) ? clone(memory.memberships.get(id)!) : null; },
  async setMembership(membership) { memory.memberships.set(membership.id, clone(membership)); },
  async deleteMembership(id) { memory.memberships.delete(id); },
  async listMemberships(groupId) { return clone(Array.from(memory.memberships.values()).filter((item) => item.groupId === groupId)); },
  async getInvitation(id) { return memory.invitations.get(id) ? clone(memory.invitations.get(id)!) : null; },
  async setInvitation(invitation) { memory.invitations.set(invitation.id, clone(invitation)); },
  async listInvitations(ownerKey) { return clone(Array.from(memory.invitations.values()).filter((item) => item.inviteeKey === ownerKey)); },
  async setDiscussion(discussion) { memory.groupDiscussions.set(discussion.id, clone(discussion)); },
  async listDiscussions(groupId, limit) { return clone(Array.from(memory.groupDiscussions.values()).filter((item) => item.groupId === groupId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)); },
  async setResource(resource) { memory.groupResources.set(resource.id, clone(resource)); },
  async listResources(groupId, limit) { return clone(Array.from(memory.groupResources.values()).filter((item) => item.groupId === groupId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)); },
  async listReports(limit) { return clone(Array.from(memory.reports.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)); },
  async getReport(id) { return memory.reports.get(id) ? clone(memory.reports.get(id)!) : null; },
  async setReport(report) { memory.reports.set(report.id, clone(report)); },
  async listNotifications(ownerKey, limit) { return clone(Array.from(memory.notifications.values()).filter((n) => n.ownerKey === ownerKey).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)); },
  async setNotification(notification) { memory.notifications.set(notification.id, clone(notification)); },
  async listAudit(limit) { return clone(Array.from(memory.audit.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)); },
  async setAudit(entry) { memory.audit.set(entry.id, clone(entry)); },
};

let customStore: AkatsukiStore | null = null;
export function setAkatsukiStoreForTests(store: AkatsukiStore | null): void { customStore = store; }
export function resetAkatsukiMemoryStoreForTests(): void {
  Object.values(memory).forEach((value) => {
    if (value instanceof Map) value.clear();
    if (value instanceof Set) value.clear();
  });
  recentPostTimes.clear();
}

function liveStore(): AkatsukiStore | null {
  const status = getFirebaseAdminStatus();
  if (!status.configured || !getApps().length) return null;
  const db = getFirestore();

  const docData = <T>(snap: FirebaseFirestore.DocumentSnapshot): T | null =>
    snap.exists ? (snap.data() as T) : null;

  return {
    async getProfile(ownerKey) { return docData<CommunityProfile>(await db.collection('akatsuki_profiles').doc(ownerKey).get()); },
    async setProfile(profile) { await db.collection('akatsuki_profiles').doc(profile.ownerKey).set(profile, { merge: true }); },
    async listProfiles(limit) {
      const snap = await db.collection('akatsuki_profiles').limit(limit).get();
      return snap.docs.map((doc) => doc.data() as CommunityProfile);
    },
    async searchProfiles(query, limit) {
      const normalized = query.trim().toLowerCase();
      if (!normalized) return this.listProfiles(limit);
      const snap = await db.collection('akatsuki_profiles').limit(300).get();
      return snap.docs.map((doc) => doc.data() as CommunityProfile).filter((profile) =>
        profile.username.toLowerCase().includes(normalized)
        || profile.pseudonymousAlias.toLowerCase().includes(normalized)
      ).slice(0, limit);
    },
    async getRelationship(id) { return docData<CommunityRelationship>(await db.collection('akatsuki_relationships').doc(id).get()); },
    async setRelationship(relationship) { await db.collection('akatsuki_relationships').doc(relationship.id).set(relationship, { merge: true }); },
    async deleteRelationship(id) { await db.collection('akatsuki_relationships').doc(id).delete(); },
    async listRelationships(ownerKey, type, direction, status) {
      const fields = direction === 'incoming' ? ['toOwnerKey']
        : direction === 'outgoing' ? ['fromOwnerKey']
        : ['fromOwnerKey', 'toOwnerKey'];
      const snaps = await Promise.all(fields.map((field) =>
        db.collection('akatsuki_relationships').where(field, '==', ownerKey).get()
      ));
      const byId = new Map<string, CommunityRelationship>();
      snaps.flatMap((snap) => snap.docs).forEach((doc) => {
        const relationship = doc.data() as CommunityRelationship;
        if (relationship.type === type && (!status || relationship.status === status)) byId.set(relationship.id, relationship);
      });
      return Array.from(byId.values());
    },
    async setAccountReport(report) { await db.collection('akatsuki_account_reports').doc(report.id).set(report); },
    async listPosts(limit, cursor) {
      let query: FirebaseFirestore.Query = db.collection('akatsuki_posts').orderBy('createdAt', 'desc');
      if (cursor) query = query.startAfter(cursor);
      const snap = await query.limit(limit).get();
      return snap.docs.map((d) => d.data() as CommunityPost);
    },
    async getPost(id) { return docData<CommunityPost>(await db.collection('akatsuki_posts').doc(id).get()); },
    async setPost(post) { await db.collection('akatsuki_posts').doc(post.id).set(post, { merge: true }); },
    async deletePost(id) { await db.collection('akatsuki_posts').doc(id).delete(); },
    async toggleSave(ownerKey, postId) {
      const id = crypto.createHash('sha256').update(`${ownerKey}:${postId}`).digest('hex');
      const ref = db.collection('akatsuki_saved_posts').doc(id);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists) { await tx.delete(ref); return false; }
        await tx.set(ref, { ownerKey, postId, createdAt: new Date().toISOString() });
        return true;
      });
    },
    async isSaved(ownerKey, postId) {
      const id = crypto.createHash('sha256').update(`${ownerKey}:${postId}`).digest('hex');
      return (await db.collection('akatsuki_saved_posts').doc(id).get()).exists;
    },
    async react(ownerKey, postId, reactionType) {
      const postRef = db.collection('akatsuki_posts').doc(postId);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(postRef);
        if (!snap.exists) throw new Error('Post not found.');
        const post = snap.data() as CommunityPost;
        post.reactions.appreciation ??= 0;
        const key = `${ownerKey}:${reactionType}`;
        if (!post.reactedBy.includes(key)) {
          post.reactedBy.push(key);
          post.reactions[reactionType] += 1;
          tx.update(postRef, { reactedBy: post.reactedBy, reactions: post.reactions });
        }
        return post;
      });
    },
    async answerQuiz(ownerKey, postId, optionIndex) {
      const ref = db.collection('akatsuki_posts').doc(postId);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new Error('Quiz not found.');
        const post = snap.data() as CommunityPost;
        if (!post.quiz) throw new Error('Quiz not found.');
        if (optionIndex < 0 || optionIndex >= post.quiz.options.length) throw new Error('Invalid quiz option.');
        post.quiz.answeredBy ??= [];
        if (post.quiz.answeredBy.includes(ownerKey)) throw new Error('You have already answered this quiz.');
        post.quiz.results[String(optionIndex)] = (post.quiz.results[String(optionIndex)] ?? 0) + 1;
        post.quiz.answeredBy.push(ownerKey);
        tx.update(ref, { quiz: post.quiz });
        return { post, correct: post.quiz.correctIndex === optionIndex };
      });
    },
    async listComments(targetId) {
      const snap = await db.collection('akatsuki_comments').where('targetId', '==', targetId).orderBy('createdAt', 'asc').get();
      return snap.docs.map((d) => d.data() as CommunityComment);
    },
    async getComment(id) { return docData<CommunityComment>(await db.collection('akatsuki_comments').doc(id).get()); },
    async setComment(comment) { await db.collection('akatsuki_comments').doc(comment.id).set(comment); },
    async deleteComment(id) { await db.collection('akatsuki_comments').doc(id).delete(); },
    async reactToComment(ownerKey, commentId) {
      const ref = db.collection('akatsuki_comments').doc(commentId);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new Error('Comment not found.');
        const comment = snap.data() as CommunityComment;
        comment.reactions ??= { appreciation: 0 };
        comment.reactedBy ??= [];
        if (!comment.reactedBy.includes(ownerKey)) {
          comment.reactedBy.push(ownerKey);
          comment.reactions.appreciation += 1;
          tx.update(ref, { reactedBy: comment.reactedBy, reactions: comment.reactions });
        }
        return comment;
      });
    },
    async votePoll(ownerKey, postId, optionIndex) {
      const ref = db.collection('akatsuki_posts').doc(postId);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new Error('Poll not found.');
        const post = snap.data() as CommunityPost;
        if (!post.poll) throw new Error('Poll not found.');
        if (optionIndex < 0 || optionIndex >= post.poll.options.length) throw new Error('Invalid poll option.');
        post.poll.votedBy ??= [];
        if (post.poll.votedBy.includes(ownerKey)) throw new Error('You have already voted in this poll.');
        post.poll.votes[String(optionIndex)] = (post.poll.votes[String(optionIndex)] ?? 0) + 1;
        post.poll.votedBy.push(ownerKey);
        tx.update(ref, { poll: post.poll });
        return post;
      });
    },
    async listProjects(limit) { const snap = await db.collection('akatsuki_projects').orderBy('createdAt', 'desc').limit(limit).get(); return snap.docs.map((d) => d.data() as CommunityProject); },
    async getProject(id) { return docData<CommunityProject>(await db.collection('akatsuki_projects').doc(id).get()); },
    async setProject(project) { await db.collection('akatsuki_projects').doc(project.id).set(project, { merge: true }); },
    async listGroups(limit) { const snap = await db.collection('akatsuki_study_groups').orderBy('createdAt', 'desc').limit(limit).get(); return snap.docs.map((d) => d.data() as CommunityStudyGroup); },
    async getGroup(id) { return docData<CommunityStudyGroup>(await db.collection('akatsuki_study_groups').doc(id).get()); },
    async setGroup(group) { await db.collection('akatsuki_study_groups').doc(group.id).set(group, { merge: true }); },
    async deleteGroup(id) { await db.collection('akatsuki_study_groups').doc(id).delete(); },
    async getMembership(id) { return docData<GroupMembership>(await db.collection('akatsuki_group_memberships').doc(id).get()); },
    async setMembership(membership) { await db.collection('akatsuki_group_memberships').doc(membership.id).set(membership, { merge: true }); },
    async deleteMembership(id) { await db.collection('akatsuki_group_memberships').doc(id).delete(); },
    async listMemberships(groupId) {
      const snap = await db.collection('akatsuki_group_memberships').where('groupId', '==', groupId).get();
      return snap.docs.map((doc) => doc.data() as GroupMembership);
    },
    async getInvitation(id) { return docData<GroupInvitation>(await db.collection('akatsuki_group_invitations').doc(id).get()); },
    async setInvitation(invitation) { await db.collection('akatsuki_group_invitations').doc(invitation.id).set(invitation, { merge: true }); },
    async listInvitations(ownerKey) {
      const snap = await db.collection('akatsuki_group_invitations').where('inviteeKey', '==', ownerKey).get();
      return snap.docs.map((doc) => doc.data() as GroupInvitation);
    },
    async setDiscussion(discussion) { await db.collection('akatsuki_group_discussions').doc(discussion.id).set(discussion); },
    async listDiscussions(groupId, limit) {
      const snap = await db.collection('akatsuki_group_discussions').where('groupId', '==', groupId).orderBy('createdAt', 'desc').limit(limit).get();
      return snap.docs.map((doc) => doc.data() as GroupDiscussion);
    },
    async setResource(resource) { await db.collection('akatsuki_group_resources').doc(resource.id).set(resource); },
    async listResources(groupId, limit) {
      const snap = await db.collection('akatsuki_group_resources').where('groupId', '==', groupId).orderBy('createdAt', 'desc').limit(limit).get();
      return snap.docs.map((doc) => doc.data() as GroupResource);
    },
    async listReports(limit) { const snap = await db.collection('akatsuki_reports').orderBy('createdAt', 'desc').limit(limit).get(); return snap.docs.map((d) => d.data() as CommunityReport); },
    async getReport(id) { return docData<CommunityReport>(await db.collection('akatsuki_reports').doc(id).get()); },
    async setReport(report) { await db.collection('akatsuki_reports').doc(report.id).set(report, { merge: true }); },
    async listNotifications(ownerKey, limit) { const snap = await db.collection('akatsuki_notifications').where('ownerKey', '==', ownerKey).orderBy('createdAt', 'desc').limit(limit).get(); return snap.docs.map((d) => d.data() as CommunityNotification); },
    async setNotification(notification) { await db.collection('akatsuki_notifications').doc(notification.id).set(notification); },
    async listAudit(limit) { const snap = await db.collection('akatsuki_moderation_audit').orderBy('createdAt', 'desc').limit(limit).get(); return snap.docs.map((d) => d.data() as ModerationAuditEntry); },
    async setAudit(entry) { await db.collection('akatsuki_moderation_audit').doc(entry.id).set(entry); },
  };
}

function getStore(): AkatsukiStore {
  if (customStore) return customStore;
  const live = liveStore();
  if (live) return live;
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return memoryStore;
  throw new Error('Firestore is unavailable. Akatsuki community storage cannot continue.');
}

function defaultAlias(ownerKey: string): string {
  const hash = crypto.createHash('sha256').update(ownerKey).digest('hex').slice(0, 4).toUpperCase();
  return `Shinobi-${hash}`;
}

export async function getOrCreateCommunityProfile(ownerKey: string): Promise<CommunityProfile> {
  const store = getStore();
  let profile = await store.getProfile(ownerKey);
  if (!profile) {
    const alias = defaultAlias(ownerKey);
    profile = {
      ownerKey,
      pseudonymousAlias: alias,
      username: alias.toLowerCase().replace(/[^a-z0-9]/g, ''),
      avatarUrl: '',
      bio: '',
      learningInterests: [],
      achievements: [],
      badges: [],
      visibility: 'public',
      optedIn: false,
      blockedAliases: [],
      blockedOwnerKeys: [],
      notificationPrefs: { responses: true, projectFeedback: true, groupUpdates: true, moderationDecisions: true, announcements: true },
      updatedAt: new Date().toISOString(),
    };
    await store.setProfile(profile);
  } else {
    profile.pseudonymousAlias ??= defaultAlias(ownerKey);
    profile.username ??= profile.pseudonymousAlias.toLowerCase().replace(/[^a-z0-9]/g, '');
    profile.avatarUrl ??= '';
    profile.bio ??= '';
    profile.learningInterests ??= [];
    profile.achievements ??= [];
    profile.badges ??= [];
    profile.visibility ??= 'public';
    profile.blockedAliases ??= [];
    profile.blockedOwnerKeys ??= [];
  }
  return profile;
}

async function pushNotification(ownerKey: string, notifType: keyof CommunityNotificationPrefs, title: string, message: string): Promise<void> {
  const profile = await getOrCreateCommunityProfile(ownerKey);
  if (!profile.notificationPrefs[notifType]) return;
  await getStore().setNotification({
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
  if (trimmed.startsWith('https://') || trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/webp;base64,')) return trimmed;
  throw new Error('Only HTTPS image URLs or PNG/JPEG/WebP image data are permitted.');
}

function checkContentSafety(text: string): { ok: boolean; reason?: string } {
  const lower = text.toLowerCase();
  for (const term of BLOCKED_TERMS) {
    if (lower.includes(term)) return { ok: false, reason: `Content blocked by safety filter (disallowed term: ${term}).` };
  }
  if (EMAIL_RE.test(text) || PHONE_RE.test(text)) {
    return { ok: false, reason: 'Privacy protection: do not include email addresses or phone numbers in public posts.' };
  }
  return { ok: true };
}

function checkSpamRateLimit(ownerKey: string): void {
  const now = Date.now();
  const recent = (recentPostTimes.get(ownerKey) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= 10) throw new Error('Rate limit reached: please wait before posting again.');
  recent.push(now);
  recentPostTimes.set(ownerKey, recent);
}

export async function getAkatsukiWorkspace(
  ownerKey: string,
  filters?: { roomId?: string; query?: string; postType?: string; sort?: 'latest' | 'popular'; limit?: number; cursor?: string; category?: 'for_you' | 'following' | 'trending' | 'latest' | 'unanswered' | 'my_subjects' | 'saved' }
) {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  const blocked = new Set(profile.blockedAliases);
  const limit = Math.max(1, Math.min(50, filters?.limit ?? 30));
  const query = (filters?.query ?? '').trim().toLowerCase();

  let posts = await store.listPosts(limit, filters?.cursor);
  posts = posts.filter((post) => post.moderationStatus !== 'removed' && !blocked.has(post.authorAlias) && !profile.blockedOwnerKeys.includes(post.authorKey));
  if (filters?.roomId && filters.roomId !== 'all') posts = posts.filter((post) => post.roomId === filters.roomId);
  if (filters?.postType && filters.postType !== 'all') posts = posts.filter((post) => post.postType === filters.postType);
  if (query) posts = posts.filter((post) => post.title.toLowerCase().includes(query) || post.content.toLowerCase().includes(query) || post.tags.some((tag) => tag.toLowerCase().includes(query)));
  if (filters?.category === 'following') {
    const following = await store.listRelationships(ownerKey, 'follow', 'outgoing', 'accepted');
    const followingKeys = new Set(following.map((item) => item.toOwnerKey));
    posts = posts.filter((post) => followingKeys.has(post.authorKey));
  }
  if (filters?.category === 'trending') {
    posts = [...posts].sort((a, b) =>
      ((b.reactions.helpful + b.reactions.insightful + (b.reactions.appreciation ?? 0)) -
       (a.reactions.helpful + a.reactions.insightful + (a.reactions.appreciation ?? 0))));
  }
  if (filters?.category === 'unanswered') posts = posts.filter((post) => post.postType === 'question');
  if (filters?.category === 'my_subjects') {
    const interests = profile.learningInterests.map((interest) => interest.toLowerCase());
    posts = posts.filter((post) => interests.some((interest) =>
      post.tags.some((tag) => tag.toLowerCase().includes(interest))
      || post.title.toLowerCase().includes(interest)
      || post.content.toLowerCase().includes(interest)
      || post.roomId.toLowerCase().includes(interest)));
  }
  if (filters?.category === 'saved') {
    const savedPosts: typeof posts = [];
    for (const post of posts) if (await store.isSaved(ownerKey, post.id)) savedPosts.push(post);
    posts = savedPosts;
  }
  if (filters?.sort === 'popular') posts = [...posts].sort((a, b) => (b.reactions.helpful + b.reactions.insightful) - (a.reactions.helpful + a.reactions.insightful));

  const visiblePosts = [];
  for (const post of posts) {
    const comments = (await store.listComments(post.id)).filter((comment) =>
      comment.moderationStatus !== 'removed'
      && !blocked.has(comment.authorAlias)
      && !profile.blockedOwnerKeys.includes(comment.authorKey));
    const visiblePoll = post.poll ? {
      question: post.poll.question,
      options: post.poll.options,
      votes: post.poll.votes,
    } : undefined;
    const visibleQuiz = post.quiz ? {
      question: post.quiz.question,
      options: post.quiz.options,
      hasAnswered: post.quiz.answeredBy.includes(ownerKey),
      results: post.quiz.results,
      ...(post.authorKey === ownerKey ? { correctIndex: post.quiz.correctIndex } : {}),
    } : undefined;
    visiblePosts.push({
      ...post,
      authorKey: undefined,
      reactedBy: undefined,
      poll: visiblePoll,
      quiz: visibleQuiz,
      isSaved: await store.isSaved(ownerKey, post.id),
      isOwner: post.authorKey === ownerKey,
      comments: comments.map(({ authorKey: commentOwnerKey, reactedBy: _reactedBy, ...comment }) => ({
        ...comment,
        isOwner: commentOwnerKey === ownerKey,
      })),
    });
  }

  let projects = (await store.listProjects(limit)).filter((project) => project.moderationStatus !== 'removed' && !blocked.has(project.authorAlias));
  if (query) projects = projects.filter((project) => project.title.toLowerCase().includes(query) || project.description.toLowerCase().includes(query) || project.technologies.some((technology) => technology.toLowerCase().includes(query)));
  const visibleProjects = [];
  for (const project of projects) {
    const comments = (await store.listComments(project.id)).filter((comment) => comment.moderationStatus !== 'removed' && !blocked.has(comment.authorAlias));
    visibleProjects.push({
      ...project,
      authorKey: undefined,
      isOwner: project.authorKey === ownerKey,
      comments: comments.map(({ authorKey: _authorKey, reactedBy: _reactedBy, ...comment }) => comment),
    });
  }

  const allGroups = await store.listGroups(limit);
  const groups = [];
  for (const { ownerKey: groupOwnerKey, memberOwnerKeys: _memberOwnerKeys, ...group } of allGroups) {
    const membership = await store.getMembership(`${group.id}:${ownerKey}`);
    if (group.visibility === 'invitation' && groupOwnerKey !== ownerKey && membership?.status !== 'approved') continue;
    groups.push({ ...group, isOwner: groupOwnerKey === ownerKey });
  }
  const notifications = await store.listNotifications(ownerKey, 30);
  const reportDocs = await store.listReports(30);
  const moderationQueue = reportDocs.map(({ reporterKey: _reporterKey, ...report }) => report);
  const auditLog = await store.listAudit(30);

  return {
    profile: {
      ownerKey: '',
      pseudonymousAlias: profile.pseudonymousAlias,
      username: profile.username,
      avatarUrl: profile.avatarUrl,
      bio: profile.bio,
      learningInterests: profile.learningInterests,
      achievements: profile.achievements,
      badges: profile.badges,
      visibility: profile.visibility,
      optedIn: profile.optedIn,
      blockedAliases: [],
      blockedOwnerKeys: [],
      notificationPrefs: profile.notificationPrefs,
      updatedAt: profile.updatedAt,
    },
    rules: COMMUNITY_RULES,
    rooms: DISCUSSION_ROOMS,
    posts: visiblePosts,
    projects: visibleProjects,
    studyGroups: groups,
    notifications: notifications.map(({ ownerKey: _ownerKey, ...notification }) => notification),
    moderationQueue,
    auditLog,
  };
}

export async function updateCommunityPrivacy(ownerKey: string, input: { optedIn?: boolean; notificationPrefs?: Partial<CommunityNotificationPrefs> }): Promise<CommunityProfile> {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  if (typeof input.optedIn === 'boolean') profile.optedIn = input.optedIn;
  if (input.notificationPrefs) profile.notificationPrefs = { ...profile.notificationPrefs, ...input.notificationPrefs };
  profile.updatedAt = new Date().toISOString();
  await store.setProfile(profile);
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
    poll?: { question: string; options: string[] };
    quiz?: { question: string; options: string[]; correctIndex: number };
  }
): Promise<CommunityPost> {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  checkSpamRateLimit(ownerKey);
  const safety = checkContentSafety(`${input.title} ${input.content} ${input.codeSnippet ?? ''}`);
  if (!safety.ok) throw new Error(safety.reason);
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
    imageUrl: validateSafeImageUrl(input.imageUrl),
    tags: (input.tags ?? []).slice(0, 6),
    reactions: { helpful: 0, insightful: 0, appreciation: 0 },
    reactedBy: [],
    moderationStatus: 'approved',
    createdAt: now,
    updatedAt: now,
    poll: input.poll && input.poll.options.length >= 2
      ? { question: input.poll.question.trim(), options: input.poll.options.slice(0, 6).map((option) => option.trim()).filter(Boolean), votes: {}, votedBy: [] }
      : undefined,
    quiz: input.quiz && input.quiz.options.length >= 2
      ? { question: input.quiz.question.trim(), options: input.quiz.options.slice(0, 6).map((option) => option.trim()).filter(Boolean), correctIndex: input.quiz.correctIndex, answeredBy: [], results: {} }
      : undefined,
  };
  await store.setPost(post);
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

export async function updatePost(ownerKey: string, postId: string, input: { title?: string; content?: string; codeSnippet?: string; imageUrl?: string; poll?: { question: string; options: string[] }; quiz?: { question: string; options: string[]; correctIndex: number } }): Promise<CommunityPost> {
  const store = getStore();
  const post = await store.getPost(postId);
  if (!post) throw new Error('Post not found.');
  if (post.authorKey !== ownerKey) throw new Error('Only the author can edit this post.');
  const nextTitle = input.title !== undefined ? input.title.trim() : post.title;
  const nextContent = input.content !== undefined ? input.content.trim() : post.content;
  const safety = checkContentSafety(`${nextTitle} ${nextContent} ${input.codeSnippet ?? ''}`);
  if (!safety.ok) throw new Error(safety.reason);
  post.title = nextTitle;
  post.content = nextContent;
  if (input.codeSnippet !== undefined) post.codeSnippet = input.codeSnippet.trim();
  if (input.imageUrl !== undefined) post.imageUrl = validateSafeImageUrl(input.imageUrl);
  if (input.poll) post.poll = { question: input.poll.question.trim(), options: input.poll.options.slice(0, 6).map((option) => option.trim()).filter(Boolean), votes: {}, votedBy: [] };
  if (input.quiz) post.quiz = { question: input.quiz.question.trim(), options: input.quiz.options.slice(0, 6).map((option) => option.trim()).filter(Boolean), correctIndex: input.quiz.correctIndex, answeredBy: [], results: {} };
  post.updatedAt = new Date().toISOString();
  await store.setPost(post);
  return post;
}

export async function deletePost(ownerKey: string, postId: string): Promise<void> {
  const store = getStore();
  const post = await store.getPost(postId);
  if (!post) throw new Error('Post not found.');
  if (post.authorKey !== ownerKey) throw new Error('Only the author can delete this post.');
  await store.deletePost(postId);
}

export async function toggleSavePost(ownerKey: string, postId: string): Promise<{ saved: boolean }> {
  const store = getStore();
  if (!await store.getPost(postId)) throw new Error('Post not found.');
  return { saved: await store.toggleSave(ownerKey, postId) };
}

export async function reactToPost(ownerKey: string, postId: string, reactionType: 'helpful' | 'insightful' | 'appreciation'): Promise<CommunityPost> {
  const store = getStore();
  const before = await store.getPost(postId);
  if (!before) throw new Error('Post not found.');
  const post = await store.react(ownerKey, postId, reactionType);
  const key = `${ownerKey}:${reactionType}`;
  if (!before.reactedBy.includes(key) && before.authorKey !== ownerKey) {
    await awardProgressionEvent(before.authorKey, {
      idempotencyKey: `community-react-${postId}-${key}`,
      sourceModule: 'akatsuki-community',
      activityType: 'helpful-contribution',
      xpAmount: 10,
      coinsAmount: 2,
      description: `Received ${reactionType} reaction on "${before.title}"`,
    });
  }
  return post;
}

export async function addComment(ownerKey: string, targetType: 'post' | 'project', targetId: string, content: string, parentId?: string): Promise<CommunityComment> {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  const safety = checkContentSafety(content);
  if (!safety.ok) throw new Error(safety.reason);
  let targetAuthorKey: string | null = null;
  let targetTitle = '';
  if (targetType === 'post') {
    const target = await store.getPost(targetId);
    if (!target) throw new Error('Post not found.');
    targetAuthorKey = target.authorKey;
    targetTitle = target.title;
  } else {
    const target = await store.getProject(targetId);
    if (!target) throw new Error('Project not found.');
    targetAuthorKey = target.authorKey;
    targetTitle = target.title;
  }
  if (parentId) {
    const parent = await store.getComment(parentId);
    if (!parent || parent.targetType !== targetType || parent.targetId !== targetId) throw new Error('Parent comment not found.');
  }
  const comment: CommunityComment = {
    id: crypto.randomUUID(),
    targetType,
    targetId,
    authorKey: ownerKey,
    authorAlias: profile.pseudonymousAlias,
    parentId,
    content: content.trim(),
    moderationStatus: 'approved',
    createdAt: new Date().toISOString(),
    reactions: { appreciation: 0 },
    reactedBy: [],
  };
  await store.setComment(comment);
  if (targetAuthorKey && targetAuthorKey !== ownerKey) {
    await pushNotification(targetAuthorKey, targetType === 'post' ? 'responses' : 'projectFeedback',
      targetType === 'post' ? 'New response to your post' : 'New project feedback',
      `A new comment was added to "${targetTitle}".`);
  }
  return comment;
}

export async function updateComment(ownerKey: string, commentId: string, content: string): Promise<CommunityComment> {
  const store = getStore();
  const comment = await store.getComment(commentId);
  if (!comment) throw new Error('Comment not found.');
  if (comment.authorKey !== ownerKey) throw new Error('Only the comment author can edit this comment.');
  const safety = checkContentSafety(content);
  if (!safety.ok) throw new Error(safety.reason);
  comment.content = content.trim();
  comment.updatedAt = new Date().toISOString();
  await store.setComment(comment);
  return comment;
}

export async function deleteComment(ownerKey: string, commentId: string): Promise<void> {
  const store = getStore();
  const comment = await store.getComment(commentId);
  if (!comment) throw new Error('Comment not found.');
  if (comment.authorKey !== ownerKey) throw new Error('Only the comment author can delete this comment.');
  await store.deleteComment(commentId);
}

export async function reactToComment(ownerKey: string, commentId: string): Promise<CommunityComment> {
  return getStore().reactToComment(ownerKey, commentId);
}

export async function acceptCommentAnswer(ownerKey: string, postId: string, commentId: string): Promise<CommunityComment> {
  const store = getStore();
  const post = await store.getPost(postId);
  if (!post) throw new Error('Post not found.');
  if (post.authorKey !== ownerKey) throw new Error('Only the post author can accept an answer.');
  const comment = await store.getComment(commentId);
  if (!comment || comment.targetType !== 'post' || comment.targetId !== postId) throw new Error('Comment not found.');
  const comments = await store.listComments(postId);
  for (const item of comments) {
    if (item.acceptedAnswer) { item.acceptedAnswer = false; await store.setComment(item); }
  }
  comment.acceptedAnswer = true;
  await store.setComment(comment);
  return comment;
}

export async function voteCommunityPoll(ownerKey: string, postId: string, optionIndex: number): Promise<CommunityPost> {
  return getStore().votePoll(ownerKey, postId, optionIndex);
}

export async function answerCommunityQuiz(ownerKey: string, postId: string, optionIndex: number): Promise<{ post: CommunityPost; correct: boolean }> {
  return getStore().answerQuiz(ownerKey, postId, optionIndex);
}

export async function createProject(ownerKey: string, input: {
  title: string; description: string; category: ProjectCategory; technologies?: string[];
  learningObjectives?: string; progressPercent?: number; screenshotUrl?: string;
}): Promise<CommunityProject> {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  checkSpamRateLimit(ownerKey);
  const safety = checkContentSafety(`${input.title} ${input.description} ${input.learningObjectives ?? ''}`);
  if (!safety.ok) throw new Error(safety.reason);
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
    screenshotUrl: validateSafeImageUrl(input.screenshotUrl),
    moderationStatus: 'approved',
    createdAt: new Date().toISOString(),
  };
  await store.setProject(project);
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

export async function createStudyGroup(ownerKey: string, input: {
  name: string;
  roomId: string;
  missionTitle: string;
  description?: string;
  subject?: string;
  category?: 'study' | 'exam_prep' | 'coding' | 'robotics' | 'innovation' | 'project';
  visibility?: 'public' | 'invitation';
  requiresApproval?: boolean;
  rules?: string[];
  sharedResources?: string[];
  targetCount?: number;
  goal?: string;
  goalTarget?: number;
  schedule?: string;
}): Promise<CommunityStudyGroup> {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  const safety = checkContentSafety(`${input.name} ${input.missionTitle}`);
  if (!safety.ok) throw new Error(safety.reason);
  const group: CommunityStudyGroup = {
    id: crypto.randomUUID(),
    ownerKey,
    name: input.name.trim(),
    roomId: input.roomId,
    teacherAlias: profile.pseudonymousAlias,
    missionTitle: input.missionTitle.trim(),
    description: (input.description ?? '').trim().slice(0, 1000),
    subject: (input.subject ?? input.roomId).trim().slice(0, 80),
    category: input.category ?? 'study',
    visibility: input.visibility ?? 'public',
    requiresApproval: input.requiresApproval ?? false,
    rules: (input.rules ?? []).slice(0, 12).map((rule) => rule.trim()).filter(Boolean),
    announcements: [],
    achievementNames: [],
    goal: (input.goal ?? input.missionTitle).trim().slice(0, 200),
    goalProgress: 0,
    goalTarget: Math.max(1, Math.min(100, input.goalTarget ?? input.targetCount ?? 5)),
    schedule: (input.schedule ?? '').trim().slice(0, 200),
    sharedResources: (input.sharedResources ?? []).slice(0, 6),
    memberAliases: [profile.pseudonymousAlias],
    memberOwnerKeys: [ownerKey],
    progressCount: 0,
    targetCount: Math.max(1, Math.min(20, input.targetCount ?? 5)),
    createdAt: new Date().toISOString(),
  };
  await store.setGroup(group);
  await store.setMembership({
    id: `${group.id}:${ownerKey}`,
    groupId: group.id,
    ownerKey,
    alias: profile.pseudonymousAlias,
    role: 'admin',
    status: 'approved',
    joinedAt: new Date().toISOString(),
  });
  return group;
}

export async function joinStudyGroup(ownerKey: string, groupId: string): Promise<CommunityStudyGroup> {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  const group = await store.getGroup(groupId);
  if (!group) throw new Error('Study group not found.');
  if (group.visibility === 'invitation') {
    const invitations = await store.listInvitations(ownerKey);
    if (!invitations.some((item) => item.groupId === groupId && item.status === 'pending')) throw new Error('This group requires an invitation.');
  }
  const membershipId = `${groupId}:${ownerKey}`;
  const existing = await store.getMembership(membershipId);
  if (existing?.status === 'approved') return group;
  const approved = !group.requiresApproval || group.ownerKey === ownerKey;
  await store.setMembership({
    id: membershipId,
    groupId,
    ownerKey,
    alias: profile.pseudonymousAlias,
    role: 'member',
    status: approved ? 'approved' : 'pending',
    joinedAt: new Date().toISOString(),
  });
  if (approved) {
    if (!group.memberOwnerKeys.includes(ownerKey)) group.memberOwnerKeys.push(ownerKey);
    if (!group.memberAliases.includes(profile.pseudonymousAlias)) group.memberAliases.push(profile.pseudonymousAlias);
    await store.setGroup(group);
    await pushNotification(ownerKey, 'groupUpdates', 'Joined Study Group', `You joined "${group.name}" — Mission: ${group.missionTitle}.`);
  } else {
    await pushNotification(group.ownerKey, 'groupUpdates', 'Membership Request', `${profile.pseudonymousAlias} requested to join "${group.name}".`);
  }
  return group;
}

export async function advanceGroupMission(ownerKey: string, groupId: string): Promise<CommunityStudyGroup> {
  const store = getStore();
  const group = await store.getGroup(groupId);
  if (!group) throw new Error('Study group not found.');
  if (!group.memberOwnerKeys.includes(ownerKey)) throw new Error('Join the study group before updating mission progress.');
  group.progressCount = Math.min(group.targetCount, group.progressCount + 1);
  await store.setGroup(group);
  return group;
}

async function requireGroupAdmin(store: AkatsukiStore, ownerKey: string, groupId: string): Promise<CommunityStudyGroup> {
  const group = await store.getGroup(groupId);
  if (!group) throw new Error('Study group not found.');
  const membership = await store.getMembership(`${groupId}:${ownerKey}`);
  if (group.ownerKey !== ownerKey && (!membership || membership.status !== 'approved' || !['admin', 'moderator'].includes(membership.role))) {
    throw new Error('Only group administrators or moderators can perform this action.');
  }
  return group;
}

export async function updateStudyGroup(ownerKey: string, groupId: string, input: {
  name?: string; roomId?: string; missionTitle?: string; description?: string; subject?: string;
  category?: 'study' | 'exam_prep' | 'coding' | 'robotics' | 'innovation' | 'project';
  visibility?: 'public' | 'invitation'; requiresApproval?: boolean; rules?: string[];
  sharedResources?: string[]; targetCount?: number; goal?: string; goalTarget?: number; schedule?: string;
}): Promise<CommunityStudyGroup> {
  const store = getStore();
  const group = await requireGroupAdmin(store, ownerKey, groupId);
  if (input.name !== undefined) group.name = input.name.trim();
  if (input.roomId !== undefined) group.roomId = input.roomId;
  if (input.missionTitle !== undefined) group.missionTitle = input.missionTitle.trim();
  if (input.description !== undefined) group.description = input.description.trim().slice(0, 1000);
  if (input.subject !== undefined) group.subject = input.subject.trim();
  if (input.category !== undefined) group.category = input.category;
  if (input.visibility !== undefined) group.visibility = input.visibility;
  if (input.requiresApproval !== undefined) group.requiresApproval = input.requiresApproval;
  if (input.rules !== undefined) group.rules = input.rules.slice(0, 12).map((rule) => rule.trim()).filter(Boolean);
  if (input.sharedResources !== undefined) group.sharedResources = input.sharedResources.slice(0, 12);
  if (input.targetCount !== undefined) group.targetCount = Math.max(1, Math.min(20, input.targetCount));
  if (input.goal !== undefined) group.goal = input.goal.trim();
  if (input.goalTarget !== undefined) group.goalTarget = Math.max(1, Math.min(100, input.goalTarget));
  if (input.schedule !== undefined) group.schedule = input.schedule.trim();
  await store.setGroup(group);
  return group;
}

export async function deleteStudyGroup(ownerKey: string, groupId: string): Promise<void> {
  const store = getStore();
  const group = await store.getGroup(groupId);
  if (!group) throw new Error('Study group not found.');
  if (group.ownerKey !== ownerKey) throw new Error('Only the group owner can delete this group.');
  await store.deleteGroup(groupId);
}

export async function leaveStudyGroup(ownerKey: string, groupId: string): Promise<void> {
  const store = getStore();
  const group = await store.getGroup(groupId);
  if (!group) throw new Error('Study group not found.');
  if (group.ownerKey === ownerKey) throw new Error('The group owner cannot leave; transfer ownership or delete the group.');
  await store.deleteMembership(`${groupId}:${ownerKey}`);
  group.memberOwnerKeys = group.memberOwnerKeys.filter((key) => key !== ownerKey);
  await store.setGroup(group);
}

export async function approveStudyGroupMember(ownerKey: string, groupId: string, memberKey: string, approve: boolean): Promise<void> {
  const store = getStore();
  await requireGroupAdmin(store, ownerKey, groupId);
  const membership = await store.getMembership(`${groupId}:${memberKey}`);
  if (!membership) throw new Error('Membership request not found.');
  if (!approve) { await store.deleteMembership(membership.id); return; }
  membership.status = 'approved';
  await store.setMembership(membership);
  const group = await store.getGroup(groupId);
  if (group && !group.memberOwnerKeys.includes(memberKey)) {
    group.memberOwnerKeys.push(memberKey);
    if (!group.memberAliases.includes(membership.alias)) group.memberAliases.push(membership.alias);
    await store.setGroup(group);
  }
}

export async function inviteStudyGroupMember(ownerKey: string, groupId: string, inviteeKey: string): Promise<GroupInvitation> {
  const store = getStore();
  await requireGroupAdmin(store, ownerKey, groupId);
  if (ownerKey === inviteeKey) throw new Error('You cannot invite yourself.');
  const profile = await store.getProfile(inviteeKey);
  if (!profile || !profile.optedIn) throw new Error('Student profile not found.');
  if (profile.blockedOwnerKeys.includes(ownerKey)) throw new Error('Invitation cannot be sent.');
  const id = crypto.createHash('sha256').update(`${groupId}:${inviteeKey}`).digest('hex');
  const existing = await store.getInvitation(id);
  if (existing?.status === 'pending') throw new Error('Invitation already sent.');
  const invitation: GroupInvitation = { id, groupId, inviterKey: ownerKey, inviteeKey, status: 'pending', createdAt: new Date().toISOString() };
  await store.setInvitation(invitation);
  await pushNotification(inviteeKey, 'groupUpdates', 'Study Group Invitation', `You were invited to join a study group.`);
  return invitation;
}

export async function respondStudyGroupInvitation(ownerKey: string, invitationId: string, accept: boolean): Promise<void> {
  const store = getStore();
  const invitation = await store.getInvitation(invitationId);
  if (!invitation || invitation.inviteeKey !== ownerKey) throw new Error('Invitation not found.');
  if (invitation.status !== 'pending') throw new Error('Invitation is no longer pending.');
  invitation.status = accept ? 'accepted' : 'declined';
  await store.setInvitation(invitation);
  if (accept) await joinStudyGroup(ownerKey, invitation.groupId);
}

export async function listStudyGroupInvitations(ownerKey: string): Promise<GroupInvitation[]> {
  return (await getStore().listInvitations(ownerKey)).filter((item) => item.status === 'pending');
}

export async function listStudyGroupMemberships(ownerKey: string, groupId: string): Promise<GroupMembership[]> {
  const store = getStore();
  await requireGroupAdmin(store, ownerKey, groupId);
  return store.listMemberships(groupId);
}

export async function postGroupDiscussion(ownerKey: string, groupId: string, content: string): Promise<GroupDiscussion> {
  const store = getStore();
  const group = await store.getGroup(groupId);
  if (!group) throw new Error('Study group not found.');
  const membership = await store.getMembership(`${groupId}:${ownerKey}`);
  if (!membership || membership.status !== 'approved') throw new Error('Join the group before participating.');
  const profile = await getOrCreateCommunityProfile(ownerKey);
  const safety = checkContentSafety(content);
  if (!safety.ok) throw new Error(safety.reason);
  const discussion: GroupDiscussion = {
    id: crypto.randomUUID(),
    groupId,
    authorKey: ownerKey,
    authorAlias: profile.pseudonymousAlias,
    content: content.trim(),
    moderationStatus: 'approved',
    createdAt: new Date().toISOString(),
  };
  await store.setDiscussion(discussion);
  return discussion;
}

export async function listGroupDiscussions(ownerKey: string, groupId: string, limit = 30): Promise<GroupDiscussion[]> {
  const store = getStore();
  const membership = await store.getMembership(`${groupId}:${ownerKey}`);
  const group = await store.getGroup(groupId);
  if (!group) throw new Error('Study group not found.');
  if (group.visibility === 'invitation' && (!membership || membership.status !== 'approved')) throw new Error('Group membership is required.');
  const discussions = await store.listDiscussions(groupId, Math.max(1, Math.min(50, limit)));
  return discussions.map((item) => ({ ...item, authorKey: '' }));
}

export async function addGroupResource(ownerKey: string, groupId: string, input: {
  title: string; content: string; kind: 'note' | 'assignment' | 'whiteboard' | 'poll';
}): Promise<GroupResource> {
  const store = getStore();
  const membership = await store.getMembership(`${groupId}:${ownerKey}`);
  if (!membership || membership.status !== 'approved') throw new Error('Join the group before adding resources.');
  const safety = checkContentSafety(`${input.title} ${input.content}`);
  if (!safety.ok) throw new Error(safety.reason);
  const resource: GroupResource = {
    id: crypto.randomUUID(),
    groupId,
    authorKey: ownerKey,
    title: input.title.trim().slice(0, 160),
    content: input.content.trim().slice(0, 8000),
    kind: input.kind,
    createdAt: new Date().toISOString(),
  };
  await store.setResource(resource);
  return resource;
}

export async function listGroupResources(ownerKey: string, groupId: string, limit = 30): Promise<GroupResource[]> {
  const store = getStore();
  const membership = await store.getMembership(`${groupId}:${ownerKey}`);
  if (!membership || membership.status !== 'approved') throw new Error('Group membership is required.');
  const resources = await store.listResources(groupId, Math.max(1, Math.min(50, limit)));
  return resources.map((item) => ({ ...item, authorKey: '' }));
}

export async function updateGroupProgress(ownerKey: string, groupId: string, increment = 1): Promise<CommunityStudyGroup> {
  const store = getStore();
  const group = await requireGroupAdmin(store, ownerKey, groupId);
  group.goalProgress = Math.min(group.goalTarget, group.goalProgress + Math.max(1, Math.min(10, increment)));
  if (group.goalProgress >= group.goalTarget && !group.achievementNames.includes('Goal Complete')) {
    group.achievementNames.push('Goal Complete');
  }
  await store.setGroup(group);
  return group;
}

export async function postGroupAnnouncement(ownerKey: string, groupId: string, message: string): Promise<CommunityStudyGroup> {
  const store = getStore();
  const group = await requireGroupAdmin(store, ownerKey, groupId);
  const safety = checkContentSafety(message);
  if (!safety.ok) throw new Error(safety.reason);
  group.announcements = [{ text: message.trim(), createdAt: new Date().toISOString() }, ...group.announcements].slice(0, 20);
  await store.setGroup(group);
  return group;
}

export async function runGroupAiMentor(ownerKey: string, groupId: string, input: {
  mode: 'explain' | 'quiz' | 'summarize' | 'doubts' | 'activities' | 'schedule' | 'languages' | 'socratic';
  prompt: string;
  language?: string;
}): Promise<{ aiGenerated: true; verificationNotice: string; mode: string; response: string }> {
  const store = getStore();
  const membership = await store.getMembership(`${groupId}:${ownerKey}`);
  if (!membership || membership.status !== 'approved') throw new Error('Join the group before using the group mentor.');
  const modeInstruction: Record<typeof input.mode, string> = {
    explain: 'Explain the concept clearly in age-appropriate language.',
    quiz: 'Generate a short collaborative group quiz with answers and explanations.',
    summarize: 'Summarize the supplied discussion and identify key learning points.',
    doubts: 'Identify unanswered doubts and suggest safe next questions.',
    activities: 'Suggest practical collaborative learning activities.',
    schedule: 'Generate a realistic, personalized group study schedule.',
    languages: `Explain the concept clearly in ${input.language ?? 'English'} and preserve key terminology.`,
    socratic: 'Use the Socratic method: ask guided questions rather than immediately giving the full answer.',
  };
  try {
    const response = await generateAiResponse({
      message: `You are the OBITO AI Group Mentor. ${modeInstruction[input.mode]}\nNever guarantee accuracy. Encourage official curriculum verification.\nGroup request:\n${input.prompt}`,
      mode: 'detailed',
      language: input.language ?? 'English',
    });
    if (!response) throw new AiProviderError('AI Group Mentor returned an empty response.', 502, 'AI_MENTOR_EMPTY');
    return {
      aiGenerated: true,
      verificationNotice: 'AI-generated educational guidance - verify with official sources.',
      mode: input.mode,
      response,
    };
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    throw new AiProviderError('Unable to reach AI Group Mentor.', 502, 'AI_MENTOR_ERROR');
  }
}

export async function reportContent(ownerKey: string, input: { targetType: 'post' | 'comment' | 'project'; targetId: string; reason: string }): Promise<CommunityReport> {
  const store = getStore();
  let targetAlias = 'Unknown';
  if (input.targetType === 'post') {
    const target = await store.getPost(input.targetId);
    if (!target) throw new Error('Target post not found.');
    targetAlias = target.authorAlias;
  } else if (input.targetType === 'project') {
    const target = await store.getProject(input.targetId);
    if (!target) throw new Error('Target project not found.');
    targetAlias = target.authorAlias;
  } else {
    const target = await store.getComment(input.targetId);
    if (!target) throw new Error('Target comment not found.');
    targetAlias = target.authorAlias;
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
  await store.setReport(report);
  await pushNotification(ownerKey, 'moderationDecisions', 'Report Submitted',
    `Your report on ${input.targetType} by ${targetAlias} is queued for moderation.`);
  return report;
}

export async function blockUserAlias(ownerKey: string, alias: string, block: boolean): Promise<CommunityProfile> {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  if (alias === profile.pseudonymousAlias) throw new Error('You cannot block your own alias.');
  profile.blockedAliases = block
    ? Array.from(new Set([...profile.blockedAliases, alias]))
    : profile.blockedAliases.filter((item) => item !== alias);
  profile.updatedAt = new Date().toISOString();
  await store.setProfile(profile);
  return profile;
}

export async function moderateReport(ownerKey: string, reportId: string, decision: 'approved' | 'removed' | 'dismissed', note?: string): Promise<CommunityReport> {
  const store = getStore();
  const moderator = await getOrCreateCommunityProfile(ownerKey);
  const report = await store.getReport(reportId);
  if (!report) throw new Error('Report not found.');
  report.status = decision;
  report.moderatorNote = (note ?? '').trim();
  report.resolvedAt = new Date().toISOString();
  await store.setReport(report);
  if (decision === 'removed') {
    if (report.targetType === 'post') {
      const target = await store.getPost(report.targetId);
      if (target) { target.moderationStatus = 'removed'; await store.setPost(target); }
    } else if (report.targetType === 'project') {
      const target = await store.getProject(report.targetId);
      if (target) { target.moderationStatus = 'removed'; await store.setProject(target); }
    } else {
      const target = await store.getComment(report.targetId);
      if (target) { target.moderationStatus = 'removed'; await store.setComment(target); }
    }
  }
  await store.setAudit({
    id: crypto.randomUUID(),
    moderatorAlias: moderator.pseudonymousAlias,
    action: `report_${decision}`,
    targetType: report.targetType,
    targetId: report.targetId,
    note: report.moderatorNote || `Report ${decision}`,
    createdAt: new Date().toISOString(),
  });
  await pushNotification(report.reporterKey, 'moderationDecisions', 'Moderation Decision',
    `Your report was ${decision}. ${report.moderatorNote || ''}`.trim());
  return report;
}

export async function markNotificationRead(ownerKey: string, notifId: string): Promise<void> {
  const store = getStore();
  const notifications = await store.listNotifications(ownerKey, 100);
  const notification = notifications.find((item) => item.id === notifId);
  if (notification) {
    notification.read = true;
    await store.setNotification(notification);
  }
}

export async function updateCommunityProfile(ownerKey: string, input: {
  username?: string;
  pseudonymousAlias?: string;
  avatarUrl?: string;
  bio?: string;
  learningInterests?: string[];
  achievements?: string[];
  badges?: string[];
  visibility?: 'public' | 'friends' | 'private';
}): Promise<CommunityProfile> {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  if (input.username !== undefined) {
    const username = input.username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    if (username.length < 3 || username.length > 24) throw new Error('Community username must be 3 to 24 characters.');
    const matches = await store.searchProfiles(username, 50);
    if (matches.some((item) => item.ownerKey !== ownerKey && item.username.toLowerCase() === username)) {
      throw new Error('That community username is already in use.');
    }
    profile.username = username;
  }
  if (input.pseudonymousAlias !== undefined) {
    const alias = input.pseudonymousAlias.trim();
    if (alias.length < 3 || alias.length > 40) throw new Error('Pseudonymous alias must be 3 to 40 characters.');
    profile.pseudonymousAlias = alias;
  }
  if (input.avatarUrl !== undefined) profile.avatarUrl = validateSafeImageUrl(input.avatarUrl);
  if (input.bio !== undefined) {
    const safety = checkContentSafety(input.bio);
    if (!safety.ok) throw new Error(safety.reason);
    profile.bio = input.bio.trim().slice(0, 500);
  }
  const textFields = [
    ...(input.learningInterests ?? []),
    ...(input.achievements ?? []),
    ...(input.badges ?? []),
  ];
  for (const text of textFields) {
    const safety = checkContentSafety(text);
    if (!safety.ok) throw new Error(safety.reason);
  }
  if (input.learningInterests !== undefined) profile.learningInterests = input.learningInterests.map((item) => item.trim()).filter(Boolean).slice(0, 12);
  if (input.achievements !== undefined) profile.achievements = input.achievements.map((item) => item.trim()).filter(Boolean).slice(0, 20);
  if (input.badges !== undefined) profile.badges = input.badges.map((item) => item.trim()).filter(Boolean).slice(0, 20);
  if (input.visibility !== undefined) profile.visibility = input.visibility;
  profile.updatedAt = new Date().toISOString();
  await store.setProfile(profile);
  return profile;
}

export async function resolveCommunityUsername(username: string): Promise<CommunityProfile | null> {
  const store = getStore();
  const profiles = await store.searchProfiles(username, 50);
  return profiles.find((profile) =>
    profile.username.toLowerCase() === username.trim().toLowerCase()
    || profile.pseudonymousAlias.toLowerCase() === username.trim().toLowerCase()
  ) ?? null;
}

function publicProfile(profile: CommunityProfile, viewerKey: string, friends: Set<string>): CommunityProfile | null {
  if (profile.ownerKey === viewerKey) return profile;
  if (profile.blockedOwnerKeys.includes(viewerKey) || profile.visibility === 'private') return null;
  if (profile.visibility === 'friends' && !friends.has(profile.ownerKey)) return null;
  return profile;
}

export async function searchCommunityProfiles(ownerKey: string, query: string, limit = 20): Promise<CommunityProfile[]> {
  const store = getStore();
  const viewer = await getOrCreateCommunityProfile(ownerKey);
  const friendRelationships = await store.listRelationships(ownerKey, 'friend', 'both', 'accepted');
  const friends = new Set(friendRelationships.map((item) => item.fromOwnerKey === ownerKey ? item.toOwnerKey : item.fromOwnerKey));
  const profiles = await store.searchProfiles(query.trim(), Math.max(1, Math.min(50, limit)));
  return profiles
    .filter((profile) => profile.ownerKey !== ownerKey && profile.optedIn)
    .filter((profile) => !viewer.blockedOwnerKeys.includes(profile.ownerKey))
    .filter((profile) => !profile.blockedOwnerKeys.includes(ownerKey))
    .map((profile) => publicProfile(profile, ownerKey, friends))
    .filter((profile): profile is CommunityProfile => profile !== null)
    .map((profile) => ({ ...profile, ownerKey: '', blockedOwnerKeys: [], blockedAliases: [] }));
}

export async function getCommunityProfile(ownerKey: string, targetOwnerKey: string): Promise<CommunityProfile | null> {
  const store = getStore();
  const viewer = await getOrCreateCommunityProfile(ownerKey);
  const target = await store.getProfile(targetOwnerKey);
  if (!target) return null;
  if (target.blockedOwnerKeys.includes(ownerKey) || viewer.blockedOwnerKeys.includes(targetOwnerKey)) return null;
  if (target.visibility === 'private') return ownerKey === targetOwnerKey ? target : null;
  if (target.visibility === 'friends') {
    const relationships = await store.listRelationships(ownerKey, 'friend', 'both', 'accepted');
    const isFriend = relationships.some((item) =>
      (item.fromOwnerKey === ownerKey && item.toOwnerKey === targetOwnerKey)
      || (item.toOwnerKey === ownerKey && item.fromOwnerKey === targetOwnerKey));
    if (!isFriend && ownerKey !== targetOwnerKey) return null;
  }
  const safe = { ...target, ownerKey: '', blockedOwnerKeys: [], blockedAliases: [] };
  return ownerKey === targetOwnerKey ? target : safe;
}

function relationshipId(fromOwnerKey: string, toOwnerKey: string, type: CommunityRelationship['type']): string {
  return crypto.createHash('sha256').update(`${type}:${fromOwnerKey}:${toOwnerKey}`).digest('hex');
}

export async function sendFriendRequest(ownerKey: string, targetOwnerKey: string): Promise<CommunityRelationship> {
  if (ownerKey === targetOwnerKey) throw new Error('You cannot send a friend request to yourself.');
  const store = getStore();
  const target = await store.getProfile(targetOwnerKey);
  if (!target || !target.optedIn) throw new Error('Student profile not found.');
  if (target.blockedOwnerKeys.includes(ownerKey)) throw new Error('Friend request cannot be sent.');
  const reverse = relationshipId(targetOwnerKey, ownerKey, 'friend_request');
  if (await store.getRelationship(reverse)) throw new Error('A friend request is already pending.');
  const id = relationshipId(ownerKey, targetOwnerKey, 'friend_request');
  const existing = await store.getRelationship(id);
  if (existing) {
    if (existing.status === 'pending') throw new Error('Friend request already sent.');
    if (existing.status === 'accepted') throw new Error('You are already friends.');
  }
  const relationship: CommunityRelationship = { id, type: 'friend_request', fromOwnerKey: ownerKey, toOwnerKey: targetOwnerKey, status: 'pending', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  await store.setRelationship(relationship);
  await pushNotification(targetOwnerKey, 'announcements', 'New Friend Request', 'A student sent you a community friend request.');
  return relationship;
}

export async function cancelFriendRequest(ownerKey: string, targetOwnerKey: string): Promise<void> {
  const store = getStore();
  const relationship = await store.getRelationship(relationshipId(ownerKey, targetOwnerKey, 'friend_request'));
  if (!relationship || relationship.status !== 'pending') throw new Error('Friend request not found.');
  await store.deleteRelationship(relationship.id);
}

async function resolveFriendDecision(ownerKey: string, requesterKey: string, accept: boolean): Promise<void> {
  const store = getStore();
  const requestId = relationshipId(requesterKey, ownerKey, 'friend_request');
  const request = await store.getRelationship(requestId);
  if (!request || request.status !== 'pending') throw new Error('Friend request not found.');
  if (accept) {
    request.status = 'accepted';
    request.updatedAt = new Date().toISOString();
    await store.setRelationship(request);
    const friendId = relationshipId(requesterKey, ownerKey, 'friend');
    await store.setRelationship({ id: friendId, type: 'friend', fromOwnerKey: requesterKey, toOwnerKey: ownerKey, status: 'accepted', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  } else {
    await store.deleteRelationship(request.id);
  }
}

export async function acceptFriendRequest(ownerKey: string, requesterKey: string): Promise<void> {
  await resolveFriendDecision(ownerKey, requesterKey, true);
}
export async function rejectFriendRequest(ownerKey: string, requesterKey: string): Promise<void> {
  await resolveFriendDecision(ownerKey, requesterKey, false);
}

export async function listCommunityFriends(ownerKey: string): Promise<CommunityProfile[]> {
  const store = getStore();
  const relationships = await store.listRelationships(ownerKey, 'friend', 'both', 'accepted');
  const keys = relationships.map((item) => item.fromOwnerKey === ownerKey ? item.toOwnerKey : item.fromOwnerKey);
  const profiles = await Promise.all(keys.map((key) => store.getProfile(key)));
  return profiles.filter((profile): profile is CommunityProfile => !!profile)
    .map((profile) => ({ ...profile, ownerKey: '', blockedOwnerKeys: [], blockedAliases: [] }));
}

export async function listCommunityFriendRequests(ownerKey: string): Promise<{ incoming: CommunityProfile[]; outgoing: CommunityProfile[] }> {
  const store = getStore();
  const incoming = await store.listRelationships(ownerKey, 'friend_request', 'incoming', 'pending');
  const outgoing = await store.listRelationships(ownerKey, 'friend_request', 'outgoing', 'pending');
  const incomingProfiles = await Promise.all(incoming.map((item) => store.getProfile(item.fromOwnerKey)));
  const outgoingProfiles = await Promise.all(outgoing.map((item) => store.getProfile(item.toOwnerKey)));
  return {
    incoming: incomingProfiles.filter((profile): profile is CommunityProfile => !!profile).map((profile) => ({ ...profile, ownerKey: '', blockedOwnerKeys: [], blockedAliases: [] })),
    outgoing: outgoingProfiles.filter((profile): profile is CommunityProfile => !!profile).map((profile) => ({ ...profile, ownerKey: '', blockedOwnerKeys: [], blockedAliases: [] })),
  };
}

export async function removeCommunityFriend(ownerKey: string, targetOwnerKey: string): Promise<void> {
  const store = getStore();
  await store.deleteRelationship(relationshipId(ownerKey, targetOwnerKey, 'friend'));
  await store.deleteRelationship(relationshipId(targetOwnerKey, ownerKey, 'friend'));
}

export async function followStudent(ownerKey: string, targetOwnerKey: string): Promise<CommunityRelationship> {
  if (ownerKey === targetOwnerKey) throw new Error('You cannot follow yourself.');
  const store = getStore();
  const target = await store.getProfile(targetOwnerKey);
  if (!target || !target.optedIn) throw new Error('Student profile not found.');
  if (target.blockedOwnerKeys.includes(ownerKey)) throw new Error('Unable to follow this student.');
  const id = relationshipId(ownerKey, targetOwnerKey, 'follow');
  if (await store.getRelationship(id)) throw new Error('You already follow this student.');
  const relationship: CommunityRelationship = { id, type: 'follow', fromOwnerKey: ownerKey, toOwnerKey: targetOwnerKey, status: 'accepted', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  await store.setRelationship(relationship);
  return relationship;
}

export async function unfollowStudent(ownerKey: string, targetOwnerKey: string): Promise<void> {
  const store = getStore();
  await store.deleteRelationship(relationshipId(ownerKey, targetOwnerKey, 'follow'));
}

export async function listCommunityFollows(ownerKey: string, kind: 'followers' | 'following'): Promise<CommunityProfile[]> {
  const store = getStore();
  const relationships = await store.listRelationships(ownerKey, 'follow', kind === 'followers' ? 'incoming' : 'outgoing', 'accepted');
  const keys = relationships.map((item) => kind === 'followers' ? item.fromOwnerKey : item.toOwnerKey);
  const profiles = await Promise.all(keys.map((key) => store.getProfile(key)));
  return profiles.filter((profile): profile is CommunityProfile => !!profile)
    .map((profile) => ({ ...profile, ownerKey: '', blockedOwnerKeys: [], blockedAliases: [] }));
}

export async function blockCommunityOwner(ownerKey: string, targetOwnerKey: string, block: boolean): Promise<CommunityProfile> {
  if (ownerKey === targetOwnerKey) throw new Error('You cannot block your own profile.');
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  profile.blockedOwnerKeys = block
    ? Array.from(new Set([...profile.blockedOwnerKeys, targetOwnerKey]))
    : profile.blockedOwnerKeys.filter((key) => key !== targetOwnerKey);
  profile.updatedAt = new Date().toISOString();
  await store.setProfile(profile);
  if (block) {
    await store.deleteRelationship(relationshipId(ownerKey, targetOwnerKey, 'friend_request'));
    await store.deleteRelationship(relationshipId(targetOwnerKey, ownerKey, 'friend_request'));
    await store.deleteRelationship(relationshipId(ownerKey, targetOwnerKey, 'friend'));
    await store.deleteRelationship(relationshipId(targetOwnerKey, ownerKey, 'friend'));
    await store.deleteRelationship(relationshipId(ownerKey, targetOwnerKey, 'follow'));
  }
  return { ...profile, ownerKey: '', blockedOwnerKeys: [] };
}

export async function reportCommunityAccount(ownerKey: string, targetOwnerKey: string, reason: string): Promise<CommunityAccountReport> {
  if (ownerKey === targetOwnerKey) throw new Error('You cannot report your own profile.');
  if (reason.trim().length < 4) throw new Error('Please provide a reason.');
  const store = getStore();
  const target = await store.getProfile(targetOwnerKey);
  if (!target) throw new Error('Student profile not found.');
  const report: CommunityAccountReport = {
    id: crypto.randomUUID(),
    reporterKey: ownerKey,
    reportedOwnerKey: targetOwnerKey,
    reportedAlias: target.pseudonymousAlias,
    reason: reason.trim().slice(0, 500),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await store.setAccountReport(report);
  return report;
}

export async function runCommunityAiAssistant(_ownerKey: string, input: { mode: 'explain' | 'summarize' | 'code_help' | 'review_accuracy'; prompt: string }) {
  const prompt = [
    'You are SHARINGAN AI, the Community Learning Assistant inside OBITO AI - THE SHINOBI ACADEMY.',
    'Clearly identify your response as AI-generated educational guidance and never treat unverified student posts as authoritative.',
    `Mode: ${input.mode}`,
    `Student Request / Discussion Content:\n${input.prompt}`,
  ].join('\n\n');
  try {
    const response = await generateAiResponse({ message: prompt, mode: 'detailed', language: 'English' });
    if (!response) throw new AiProviderError('AI Community Assistant returned an empty response.', 502, 'AI_ASSISTANT_EMPTY');
    return {
      aiGenerated: true,
      verificationNotice: 'AI-generated guidance - verify against official curriculum sources.',
      mode: input.mode,
      response,
    };
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    throw new AiProviderError('Unable to reach AI Community Assistant.', 502, 'AI_ASSISTANT_ERROR');
  }
}
