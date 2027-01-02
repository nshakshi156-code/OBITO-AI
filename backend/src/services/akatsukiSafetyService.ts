import crypto from 'crypto';
import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { AiProviderError, generateAiResponse } from './aiProviderService';
import { getFirebaseAdminStatus } from './firebaseAdminService';

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------

export type SafetyNotificationType =
  | 'friend_request'
  | 'collaboration_invite'
  | 'study_group_announcement'
  | 'assignment_reminder'
  | 'exam_reminder'
  | 'project_milestone'
  | 'moderation_decision'
  | 'appeal_update'
  | 'system_safety';

export type AgeTier = 'junior' | 'teen' | 'adult_student';

export type ModerationSeverity = 'low' | 'medium' | 'high' | 'critical';
export type ModerationDecision = 'pending_review' | 'approved' | 'warned' | 'removed' | 'dismissed' | 'appealed';
export type AppealStatus = 'pending' | 'upheld' | 'overturned';

export interface AkatsukiP7Notification {
  id: string;
  ownerKey: string;
  type: SafetyNotificationType;
  title: string;
  message: string;
  actionRoute?: string;
  sourceId?: string;
  read: boolean;
  pushQueued: boolean;
  suppressedByQuietHours: boolean;
  createdAt: string;
  readAt?: string;
}

export interface AkatsukiP7Preferences {
  ownerKey: string;
  friendRequests: boolean;
  collaborationRequests: boolean;
  groupAnnouncements: boolean;
  assignmentReminders: boolean;
  examReminders: boolean;
  projectMilestones: boolean;
  moderationDecisions: boolean;
  pushEnabled: boolean;
  quietHoursEnabled: boolean;
  quietStartHour: number; // 0-23
  quietEndHour: number;   // 0-23
  ageTier: AgeTier;
  ageRestrictionsEnabled: boolean;
  updatedAt: string;
}

export interface AkatsukiPushToken {
  id: string;
  ownerKey: string;
  platform: 'android' | 'ios' | 'web';
  token: string;
  deviceLabel: string;
  active: boolean;
  registeredAt: string;
}

export interface AkatsukiSafetyControls {
  ownerKey: string;
  blockedAliases: string[];
  blockedOwnerKeys: string[];
  mutedAliases: string[];
  mutedOwnerKeys: string[];
  updatedAt: string;
}

export interface ModerationQueueItem {
  id: string;
  reporterKey: string;
  targetType: 'post' | 'comment' | 'project' | 'account' | 'discussion';
  targetId: string;
  targetAlias: string;
  contentPreview: string;
  reason: string;
  severity: ModerationSeverity;
  categories: string[];
  requiresHumanReview: boolean;
  aiAssisted: boolean;
  aiSummary: string;
  aiDisclaimer: string;
  status: ModerationDecision;
  decisionBy?: string;
  decisionNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface ModerationAppeal {
  id: string;
  ownerKey: string;
  alias: string;
  queueItemId: string;
  reason: string;
  status: AppealStatus;
  reviewerNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface SafetyAuditEntry {
  id: string;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  note: string;
  createdAt: string;
}

export class AkatsukiSafetyError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export const AI_MODERATION_DISCLAIMER =
  'AI-assisted safety analysis is advisory only. Serious moderation decisions always require human owner review.';

export const AGE_TIER_POLICIES: Record<AgeTier, {
  label: string;
  allowExternalLinks: boolean;
  allowPrivateMessaging: false;
  strictProfanityFilter: boolean;
  maxDailyPosts: number;
  summary: string;
}> = {
  junior: {
    label: 'Junior Learner (Under 13)',
    allowExternalLinks: false,
    allowPrivateMessaging: false,
    strictProfanityFilter: true,
    maxDailyPosts: 10,
    summary: 'Strict content & PII filters, external links blocked, moderated rooms only, no private messaging.',
  },
  teen: {
    label: 'Teen Scholar (13–17)',
    allowExternalLinks: false,
    allowPrivateMessaging: false,
    strictProfanityFilter: true,
    maxDailyPosts: 25,
    summary: 'Enhanced bullying & PII protection, unverified links restricted, moderated collaboration only, no unrestricted DMs.',
  },
  adult_student: {
    label: 'Senior / College Student (18+)',
    allowExternalLinks: true,
    allowPrivateMessaging: false,
    strictProfanityFilter: false,
    maxDailyPosts: 50,
    summary: 'HTTPS educational links allowed, safety & PII filtering active, no unrestricted private messaging.',
  },
};

// ---------------------------------------------------------------------------
// Detection Engines: Quiet Hours, Bullying, Harassment, Spam, PII
// ---------------------------------------------------------------------------

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(\+?\d[\d\s-]{7,}\d)/;
const AADHAAR_RE = /\b\d{4}\s\d{4}\s\d{4}\b/;
const URL_RE = /https?:\/\/[^\s]+/i;

const BULLYING_TERMS = ['idiot', 'stupid', 'loser', 'worthless', 'shut up', 'dumbass', 'nobody likes you', 'ugly'];
const HARASSMENT_TERMS = ['harass', 'threat', 'doxx', 'stalk', 'kill yourself', 'hurt you', 'blackmail'];
const SPAM_TERMS = ['buy now', 'free money', 'click here', 'spamlink', 'promo code', 'guaranteed profit', 'scam', 'telegram link'];
const CRITICAL_TERMS = ['kill yourself', 'suicide', 'hurt myself', 'doxx', 'blackmail', 'threat'];

export function isWithinQuietHours(prefs: AkatsukiP7Preferences, now = new Date()): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const hour = now.getHours();
  const start = prefs.quietStartHour;
  const end = prefs.quietEndHour;
  if (start === end) return false;
  if (start < end) return hour >= start && hour < end;
  // Overnight window (e.g., 22 -> 7)
  return hour >= start || hour < end;
}

export function detectContentRisks(text: string, ageTier: AgeTier = 'teen') {
  const lower = (text ?? '').toLowerCase();
  const categories: string[] = [];
  const findings: string[] = [];

  if (EMAIL_RE.test(text) || PHONE_RE.test(text) || AADHAAR_RE.test(text)) {
    categories.push('pii');
    findings.push('Possible personal information detected (email, phone number, or ID pattern).');
  }
  for (const term of CRITICAL_TERMS) {
    if (lower.includes(term)) {
      categories.push('harassment');
      categories.push('safety_critical');
      findings.push(`Critical safety term detected requiring urgent human review.`);
      break;
    }
  }
  for (const term of BULLYING_TERMS) {
    if (lower.includes(term)) {
      categories.push('bullying');
      findings.push('Possible bullying or disrespectful language detected.');
      break;
    }
  }
  for (const term of HARASSMENT_TERMS) {
    if (lower.includes(term)) {
      if (!categories.includes('harassment')) categories.push('harassment');
      findings.push('Possible harassment or threatening language detected.');
      break;
    }
  }
  for (const term of SPAM_TERMS) {
    if (lower.includes(term)) {
      categories.push('spam');
      findings.push('Possible spam or promotional scam pattern detected.');
      break;
    }
  }
  // Excessive repetition spam check
  if (/(.)\1{9,}/.test(text) || (text.length > 40 && text === text.toUpperCase() && /[A-Z]{20,}/.test(text))) {
    if (!categories.includes('spam')) categories.push('spam');
    findings.push('Repeated-character or excessive-caps spam pattern detected.');
  }
  // Age-tier link restriction
  if (!AGE_TIER_POLICIES[ageTier].allowExternalLinks && URL_RE.test(text)) {
    categories.push('age_restriction_link');
    findings.push(`External links are restricted for the ${AGE_TIER_POLICIES[ageTier].label} safety tier.`);
  }

  const uniqueCats = Array.from(new Set(categories));
  let severity: ModerationSeverity = 'low';
  if (uniqueCats.includes('safety_critical')) severity = 'critical';
  else if (uniqueCats.includes('harassment') || uniqueCats.includes('pii')) severity = 'high';
  else if (uniqueCats.includes('bullying') || uniqueCats.includes('spam')) severity = 'medium';

  const requiresHumanReview = severity === 'high' || severity === 'critical';
  const safe = uniqueCats.length === 0;

  return {
    safe,
    severity,
    categories: uniqueCats,
    findings,
    requiresHumanReview,
    ageTier,
    privateMessagingBlocked: true,
  };
}

// ---------------------------------------------------------------------------
// Store Interface (Firestore live + Test-only memory)
// ---------------------------------------------------------------------------

interface SafetyStore {
  setNotification(n: AkatsukiP7Notification): Promise<void>;
  getNotification(id: string): Promise<AkatsukiP7Notification | null>;
  deleteNotification(id: string): Promise<void>;
  listNotifications(ownerKey: string, limit: number): Promise<AkatsukiP7Notification[]>;

  getPreferences(ownerKey: string): Promise<AkatsukiP7Preferences | null>;
  setPreferences(prefs: AkatsukiP7Preferences): Promise<void>;

  setPushToken(token: AkatsukiPushToken): Promise<void>;
  listPushTokens(ownerKey: string): Promise<AkatsukiPushToken[]>;

  getSafetyControls(ownerKey: string): Promise<AkatsukiSafetyControls | null>;
  setSafetyControls(controls: AkatsukiSafetyControls): Promise<void>;

  setQueueItem(item: ModerationQueueItem): Promise<void>;
  getQueueItem(id: string): Promise<ModerationQueueItem | null>;
  listQueueItems(limit: number): Promise<ModerationQueueItem[]>;

  setAppeal(appeal: ModerationAppeal): Promise<void>;
  getAppeal(id: string): Promise<ModerationAppeal | null>;
  listAppeals(ownerKey?: string): Promise<ModerationAppeal[]>;

  addAudit(entry: SafetyAuditEntry): Promise<void>;
  listAudit(limit: number): Promise<SafetyAuditEntry[]>;
}

const mem = {
  notifications: new Map<string, AkatsukiP7Notification>(),
  preferences: new Map<string, AkatsukiP7Preferences>(),
  pushTokens: new Map<string, AkatsukiPushToken>(),
  controls: new Map<string, AkatsukiSafetyControls>(),
  queue: new Map<string, ModerationQueueItem>(),
  appeals: new Map<string, ModerationAppeal>(),
  audit: new Map<string, SafetyAuditEntry>(),
};

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

const memoryStore: SafetyStore = {
  async setNotification(n) { mem.notifications.set(n.id, clone(n)); },
  async getNotification(id) { return mem.notifications.has(id) ? clone(mem.notifications.get(id)!) : null; },
  async deleteNotification(id) { mem.notifications.delete(id); },
  async listNotifications(ownerKey, limit) {
    return clone(
      Array.from(mem.notifications.values())
        .filter((n) => n.ownerKey === ownerKey)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit)
    );
  },
  async getPreferences(ownerKey) { return mem.preferences.has(ownerKey) ? clone(mem.preferences.get(ownerKey)!) : null; },
  async setPreferences(prefs) { mem.preferences.set(prefs.ownerKey, clone(prefs)); },
  async setPushToken(token) { mem.pushTokens.set(token.id, clone(token)); },
  async listPushTokens(ownerKey) {
    return clone(Array.from(mem.pushTokens.values()).filter((t) => t.ownerKey === ownerKey && t.active));
  },
  async getSafetyControls(ownerKey) { return mem.controls.has(ownerKey) ? clone(mem.controls.get(ownerKey)!) : null; },
  async setSafetyControls(controls) { mem.controls.set(controls.ownerKey, clone(controls)); },
  async setQueueItem(item) { mem.queue.set(item.id, clone(item)); },
  async getQueueItem(id) { return mem.queue.has(id) ? clone(mem.queue.get(id)!) : null; },
  async listQueueItems(limit) {
    return clone(
      Array.from(mem.queue.values())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit)
    );
  },
  async setAppeal(appeal) { mem.appeals.set(appeal.id, clone(appeal)); },
  async getAppeal(id) { return mem.appeals.has(id) ? clone(mem.appeals.get(id)!) : null; },
  async listAppeals(ownerKey) {
    return clone(
      Array.from(mem.appeals.values())
        .filter((a) => !ownerKey || a.ownerKey === ownerKey)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    );
  },
  async addAudit(entry) { mem.audit.set(entry.id, clone(entry)); },
  async listAudit(limit) {
    return clone(
      Array.from(mem.audit.values())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit)
    );
  },
};

export function resetAkatsukiSafetyMemoryStoreForTests(): void {
  Object.values(mem).forEach((m) => m.clear());
}

function liveFirestoreStore(): SafetyStore | null {
  const status = getFirebaseAdminStatus();
  if (!status.configured || !getApps().length) return null;
  const db = getFirestore();
  const docData = <T>(snap: FirebaseFirestore.DocumentSnapshot): T | null => (snap.exists ? (snap.data() as T) : null);

  return {
    async setNotification(n) { await db.collection('akatsuki_p7_notifications').doc(n.id).set(n, { merge: true }); },
    async getNotification(id) { return docData<AkatsukiP7Notification>(await db.collection('akatsuki_p7_notifications').doc(id).get()); },
    async deleteNotification(id) { await db.collection('akatsuki_p7_notifications').doc(id).delete(); },
    async listNotifications(ownerKey, limit) {
      const snap = await db.collection('akatsuki_p7_notifications').where('ownerKey', '==', ownerKey).get();
      return snap.docs
        .map((d) => d.data() as AkatsukiP7Notification)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
    },
    async getPreferences(ownerKey) { return docData<AkatsukiP7Preferences>(await db.collection('akatsuki_p7_preferences').doc(ownerKey).get()); },
    async setPreferences(prefs) { await db.collection('akatsuki_p7_preferences').doc(prefs.ownerKey).set(prefs, { merge: true }); },
    async setPushToken(token) { await db.collection('akatsuki_p7_push_tokens').doc(token.id).set(token, { merge: true }); },
    async listPushTokens(ownerKey) {
      const snap = await db.collection('akatsuki_p7_push_tokens').where('ownerKey', '==', ownerKey).get();
      return snap.docs.map((d) => d.data() as AkatsukiPushToken).filter((t) => t.active);
    },
    async getSafetyControls(ownerKey) { return docData<AkatsukiSafetyControls>(await db.collection('akatsuki_p7_safety_controls').doc(ownerKey).get()); },
    async setSafetyControls(controls) { await db.collection('akatsuki_p7_safety_controls').doc(controls.ownerKey).set(controls, { merge: true }); },
    async setQueueItem(item) { await db.collection('akatsuki_p7_moderation_queue').doc(item.id).set(item, { merge: true }); },
    async getQueueItem(id) { return docData<ModerationQueueItem>(await db.collection('akatsuki_p7_moderation_queue').doc(id).get()); },
    async listQueueItems(limit) {
      const snap = await db.collection('akatsuki_p7_moderation_queue').orderBy('createdAt', 'desc').limit(limit).get();
      return snap.docs.map((d) => d.data() as ModerationQueueItem);
    },
    async setAppeal(appeal) { await db.collection('akatsuki_p7_appeals').doc(appeal.id).set(appeal, { merge: true }); },
    async getAppeal(id) { return docData<ModerationAppeal>(await db.collection('akatsuki_p7_appeals').doc(id).get()); },
    async listAppeals(ownerKey) {
      let q: FirebaseFirestore.Query = db.collection('akatsuki_p7_appeals');
      if (ownerKey) q = q.where('ownerKey', '==', ownerKey);
      const snap = await q.get();
      return snap.docs.map((d) => d.data() as ModerationAppeal).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async addAudit(entry) { await db.collection('akatsuki_p7_audit').doc(entry.id).set(entry); },
    async listAudit(limit) {
      const snap = await db.collection('akatsuki_p7_audit').orderBy('createdAt', 'desc').limit(limit).get();
      return snap.docs.map((d) => d.data() as SafetyAuditEntry);
    },
  };
}

function getStore(): SafetyStore {
  const live = liveFirestoreStore();
  if (live) return live;
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return memoryStore;
  throw new AkatsukiSafetyError('Firestore is unavailable. Akatsuki safety & notifications storage cannot continue.', 503);
}

// ---------------------------------------------------------------------------
// Notification Centre & Preferences
// ---------------------------------------------------------------------------

function defaultPreferences(ownerKey: string): AkatsukiP7Preferences {
  return {
    ownerKey,
    friendRequests: true,
    collaborationRequests: true,
    groupAnnouncements: true,
    assignmentReminders: true,
    examReminders: true,
    projectMilestones: true,
    moderationDecisions: true,
    pushEnabled: false,
    quietHoursEnabled: true,
    quietStartHour: 22,
    quietEndHour: 7,
    ageTier: 'teen',
    ageRestrictionsEnabled: true,
    updatedAt: new Date().toISOString(),
  };
}

export async function getPreferences(ownerKey: string): Promise<AkatsukiP7Preferences> {
  const store = getStore();
  const existing = await store.getPreferences(ownerKey);
  if (existing) return existing;
  const defaults = defaultPreferences(ownerKey);
  await store.setPreferences(defaults);
  return defaults;
}

export async function updatePreferences(
  ownerKey: string,
  patch: Partial<Omit<AkatsukiP7Preferences, 'ownerKey' | 'updatedAt'>>
): Promise<AkatsukiP7Preferences> {
  const current = await getPreferences(ownerKey);
  const next: AkatsukiP7Preferences = {
    ...current,
    ...(typeof patch.friendRequests === 'boolean' ? { friendRequests: patch.friendRequests } : {}),
    ...(typeof patch.collaborationRequests === 'boolean' ? { collaborationRequests: patch.collaborationRequests } : {}),
    ...(typeof patch.groupAnnouncements === 'boolean' ? { groupAnnouncements: patch.groupAnnouncements } : {}),
    ...(typeof patch.assignmentReminders === 'boolean' ? { assignmentReminders: patch.assignmentReminders } : {}),
    ...(typeof patch.examReminders === 'boolean' ? { examReminders: patch.examReminders } : {}),
    ...(typeof patch.projectMilestones === 'boolean' ? { projectMilestones: patch.projectMilestones } : {}),
    ...(typeof patch.moderationDecisions === 'boolean' ? { moderationDecisions: patch.moderationDecisions } : {}),
    ...(typeof patch.pushEnabled === 'boolean' ? { pushEnabled: patch.pushEnabled } : {}),
    ...(typeof patch.quietHoursEnabled === 'boolean' ? { quietHoursEnabled: patch.quietHoursEnabled } : {}),
    ...(typeof patch.quietStartHour === 'number' ? { quietStartHour: Math.max(0, Math.min(23, Math.floor(patch.quietStartHour))) } : {}),
    ...(typeof patch.quietEndHour === 'number' ? { quietEndHour: Math.max(0, Math.min(23, Math.floor(patch.quietEndHour))) } : {}),
    ...(patch.ageTier && patch.ageTier in AGE_TIER_POLICIES ? { ageTier: patch.ageTier } : {}),
    ...(typeof patch.ageRestrictionsEnabled === 'boolean' ? { ageRestrictionsEnabled: patch.ageRestrictionsEnabled } : {}),
    updatedAt: new Date().toISOString(),
  };
  await getStore().setPreferences(next);
  return next;
}

function isTypeEnabled(prefs: AkatsukiP7Preferences, type: SafetyNotificationType): boolean {
  switch (type) {
    case 'friend_request': return prefs.friendRequests;
    case 'collaboration_invite': return prefs.collaborationRequests;
    case 'study_group_announcement': return prefs.groupAnnouncements;
    case 'assignment_reminder': return prefs.assignmentReminders;
    case 'exam_reminder': return prefs.examReminders;
    case 'project_milestone': return prefs.projectMilestones;
    case 'moderation_decision':
    case 'appeal_update': return prefs.moderationDecisions;
    case 'system_safety': return true;
  }
}

export async function emitNotification(input: {
  ownerKey: string;
  type: SafetyNotificationType;
  title: string;
  message: string;
  actionRoute?: string;
  sourceId?: string;
  now?: Date;
}): Promise<{ delivered: boolean; suppressedByQuietHours: boolean; notification?: AkatsukiP7Notification }> {
  const store = getStore();
  const prefs = await getPreferences(input.ownerKey);
  if (!isTypeEnabled(prefs, input.type)) {
    return { delivered: false, suppressedByQuietHours: false };
  }
  const quiet = input.type !== 'system_safety' && input.type !== 'moderation_decision' && isWithinQuietHours(prefs, input.now);
  const tokens = await store.listPushTokens(input.ownerKey);
  const notification: AkatsukiP7Notification = {
    id: crypto.randomUUID(),
    ownerKey: input.ownerKey,
    type: input.type,
    title: input.title.trim().slice(0, 120),
    message: input.message.trim().slice(0, 500),
    ...(input.actionRoute ? { actionRoute: input.actionRoute.slice(0, 120) } : {}),
    ...(input.sourceId ? { sourceId: input.sourceId.slice(0, 120) } : {}),
    read: false,
    pushQueued: Boolean(prefs.pushEnabled && !quiet && tokens.length > 0),
    suppressedByQuietHours: quiet,
    createdAt: (input.now ?? new Date()).toISOString(),
  };
  await store.setNotification(notification);
  return { delivered: true, suppressedByQuietHours: quiet, notification };
}

export async function listNotificationsForUser(ownerKey: string, opts?: { unreadOnly?: boolean; type?: string; limit?: number }) {
  const limit = Math.max(1, Math.min(100, opts?.limit ?? 50));
  const all = await getStore().listNotifications(ownerKey, limit);
  const unreadCount = all.filter((n) => !n.read).length;
  let filtered = all;
  if (opts?.unreadOnly) filtered = filtered.filter((n) => !n.read);
  if (opts?.type && opts.type !== 'all') filtered = filtered.filter((n) => n.type === opts.type);
  return {
    notifications: filtered.map(({ ownerKey: _ok, ...rest }) => rest),
    unreadCount,
    totalCount: all.length,
  };
}

export async function markNotificationRead(ownerKey: string, notificationId: string) {
  const store = getStore();
  const notif = await store.getNotification(notificationId);
  if (!notif || notif.ownerKey !== ownerKey) {
    throw new AkatsukiSafetyError('Notification not found.', 404);
  }
  notif.read = true;
  notif.readAt = new Date().toISOString();
  await store.setNotification(notif);
  const { ownerKey: _ok, ...safe } = notif;
  return { notification: safe };
}

export async function markAllNotificationsRead(ownerKey: string) {
  const store = getStore();
  const all = await store.listNotifications(ownerKey, 100);
  const now = new Date().toISOString();
  let updated = 0;
  for (const n of all) {
    if (!n.read) {
      n.read = true;
      n.readAt = now;
      await store.setNotification(n);
      updated += 1;
    }
  }
  return { updated };
}

export async function deleteNotificationForUser(ownerKey: string, notificationId: string) {
  const store = getStore();
  const notif = await store.getNotification(notificationId);
  if (!notif || notif.ownerKey !== ownerKey) {
    throw new AkatsukiSafetyError('Notification not found.', 404);
  }
  await store.deleteNotification(notificationId);
  return { deleted: true, id: notificationId };
}

export async function registerAndroidPushToken(
  ownerKey: string,
  input: { token?: string; platform?: 'android' | 'ios' | 'web'; deviceLabel?: string }
) {
  const token = (input.token ?? '').trim();
  if (token.length < 16 || token.length > 512) {
    throw new AkatsukiSafetyError('Invalid push token format.', 400);
  }
  const id = crypto.createHash('sha256').update(`${ownerKey}:${token}`).digest('hex').slice(0, 32);
  const rec: AkatsukiPushToken = {
    id,
    ownerKey,
    platform: input.platform && ['android', 'ios', 'web'].includes(input.platform) ? input.platform : 'android',
    token,
    deviceLabel: (input.deviceLabel ?? 'Android device').trim().slice(0, 60),
    active: true,
    registeredAt: new Date().toISOString(),
  };
  await getStore().setPushToken(rec);
  return {
    registered: true,
    platform: rec.platform,
    deliveryStatus: 'queued_ready',
    note: 'Token stored safely in Firestore. Live FCM/Expo push delivery requires native Android build + expo-notifications configuration.',
  };
}

// ---------------------------------------------------------------------------
// Safety Controls: Block, Mute
// ---------------------------------------------------------------------------

export async function getSafetyControls(ownerKey: string): Promise<AkatsukiSafetyControls> {
  const existing = await getStore().getSafetyControls(ownerKey);
  if (existing) return existing;
  return {
    ownerKey,
    blockedAliases: [],
    blockedOwnerKeys: [],
    mutedAliases: [],
    mutedOwnerKeys: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function updateSafetyList(
  ownerKey: string,
  action: 'block' | 'unblock' | 'mute' | 'unmute',
  targetAlias: string,
  targetOwnerKey?: string
) {
  const alias = targetAlias.trim().slice(0, 60);
  if (!alias) throw new AkatsukiSafetyError('Target alias is required.', 400);
  if (targetOwnerKey && targetOwnerKey === ownerKey) {
    throw new AkatsukiSafetyError(`You cannot ${action} yourself.`, 400);
  }
  const controls = await getSafetyControls(ownerKey);
  const toggleArr = (arr: string[], val: string, add: boolean) => {
    const set = new Set(arr);
    if (add) set.add(val);
    else set.delete(val);
    return Array.from(set);
  };

  if (action === 'block' || action === 'unblock') {
    controls.blockedAliases = toggleArr(controls.blockedAliases, alias, action === 'block');
    if (targetOwnerKey) controls.blockedOwnerKeys = toggleArr(controls.blockedOwnerKeys, targetOwnerKey, action === 'block');
  } else {
    controls.mutedAliases = toggleArr(controls.mutedAliases, alias, action === 'mute');
    if (targetOwnerKey) controls.mutedOwnerKeys = toggleArr(controls.mutedOwnerKeys, targetOwnerKey, action === 'mute');
  }
  controls.updatedAt = new Date().toISOString();
  await getStore().setSafetyControls(controls);
  await getStore().addAudit({
    id: crypto.randomUUID(),
    actor: `student:${ownerKey.slice(0, 8)}`,
    action: `safety_${action}`,
    targetType: 'account',
    targetId: alias,
    note: `User updated ${action} list.`,
    createdAt: controls.updatedAt,
  });

  const { ownerKey: _ok, blockedOwnerKeys: _bk, mutedOwnerKeys: _mk, ...safe } = controls;
  return safe;
}

// ---------------------------------------------------------------------------
// AI-Assisted Moderation, Reporting & Appeals
// ---------------------------------------------------------------------------

export async function runAiAssistedModerationScan(
  ownerKey: string,
  input: { text?: string; useAi?: boolean }
) {
  const text = (input.text ?? '').trim().slice(0, 2000);
  if (!text) throw new AkatsukiSafetyError('Text is required for safety analysis.', 400);
  const prefs = await getPreferences(ownerKey);
  const det = detectContentRisks(text, prefs.ageTier);

  let aiUsed = false;
  let aiSummary = det.safe
    ? 'No obvious bullying, harassment, spam, or PII risks detected by deterministic rules.'
    : `Flagged ${det.categories.join(', ')} (${det.severity.toUpperCase()}). ${det.requiresHumanReview ? 'Human review required.' : ''}`;

  if (input.useAi) {
    try {
      const reply = await generateAiResponse({
        message: `Evaluate this student community post for bullying, harassment, spam, personal information, and age-appropriateness. Be concise (max 3 bullets) and never quote back any private info.\n\nContent:\n${text}`,
        mode: 'simple',
        language: 'English',
        subject: 'Student Safety Moderation',
      });
      aiUsed = true;
      aiSummary = reply.slice(0, 600);
    } catch (err) {
      if (err instanceof AiProviderError) {
        aiUsed = false;
      }
    }
  }

  return {
    ...det,
    aiUsed,
    aiSummary,
    aiDisclaimer: AI_MODERATION_DISCLAIMER,
  };
}

export async function submitModerationReport(
  ownerKey: string,
  input: {
    targetType?: ModerationQueueItem['targetType'];
    targetId?: string;
    targetAlias?: string;
    contentPreview?: string;
    reason?: string;
  }
) {
  const store = getStore();
  const targetId = (input.targetId ?? '').trim().slice(0, 120);
  const reason = (input.reason ?? '').trim().slice(0, 500);
  if (!targetId || reason.length < 5) {
    throw new AkatsukiSafetyError('Target ID and a clear reason (min 5 characters) are required.', 400);
  }
  const preview = (input.contentPreview ?? reason).slice(0, 280);
  const scan = detectContentRisks(`${preview} ${reason}`);

  const item: ModerationQueueItem = {
    id: crypto.randomUUID(),
    reporterKey: ownerKey,
    targetType: input.targetType && ['post', 'comment', 'project', 'account', 'discussion'].includes(input.targetType)
      ? input.targetType
      : 'post',
    targetId,
    targetAlias: (input.targetAlias ?? 'Shinobi').trim().slice(0, 60),
    contentPreview: preview,
    reason,
    severity: scan.severity,
    categories: scan.categories,
    requiresHumanReview: scan.requiresHumanReview || scan.severity === 'medium' || scan.severity === 'high' || scan.severity === 'critical',
    aiAssisted: true,
    aiSummary: scan.findings.join(' ') || 'Submitted for human moderator review.',
    aiDisclaimer: AI_MODERATION_DISCLAIMER,
    status: 'pending_review',
    createdAt: new Date().toISOString(),
  };
  await store.setQueueItem(item);
  await store.addAudit({
    id: crypto.randomUUID(),
    actor: `student:${ownerKey.slice(0, 8)}`,
    action: 'report_submitted',
    targetType: item.targetType,
    targetId: item.targetId,
    note: `Severity: ${item.severity}; humanReviewRequired=${item.requiresHumanReview}`,
    createdAt: item.createdAt,
  });

  return {
    reportId: item.id,
    status: item.status,
    severity: item.severity,
    requiresHumanReview: item.requiresHumanReview,
    aiDisclaimer: AI_MODERATION_DISCLAIMER,
  };
}

export async function submitModerationAppeal(
  ownerKey: string,
  alias: string,
  input: { queueItemId?: string; reason?: string }
) {
  const store = getStore();
  const queueItemId = (input.queueItemId ?? '').trim();
  const reason = (input.reason ?? '').trim().slice(0, 600);
  if (!queueItemId || reason.length < 10) {
    throw new AkatsukiSafetyError('Moderation decision ID and appeal reason (min 10 chars) are required.', 400);
  }
  const item = await store.getQueueItem(queueItemId);
  if (!item) throw new AkatsukiSafetyError('Moderation item not found.', 404);

  const existing = await store.listAppeals(ownerKey);
  if (existing.some((a) => a.queueItemId === queueItemId && a.status === 'pending')) {
    throw new AkatsukiSafetyError('An appeal for this item is already pending human review.', 409);
  }

  const appeal: ModerationAppeal = {
    id: crypto.randomUUID(),
    ownerKey,
    alias: alias || 'Shinobi',
    queueItemId,
    reason,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await store.setAppeal(appeal);
  await store.addAudit({
    id: crypto.randomUUID(),
    actor: `student:${ownerKey.slice(0, 8)}`,
    action: 'appeal_submitted',
    targetType: 'moderation_queue',
    targetId: queueItemId,
    note: 'Appeal queued for owner review.',
    createdAt: appeal.createdAt,
  });
  const { ownerKey: _ok, ...safe } = appeal;
  return { appeal: safe };
}

export async function listMyAppeals(ownerKey: string) {
  const appeals = await getStore().listAppeals(ownerKey);
  return { appeals: appeals.map(({ ownerKey: _ok, ...rest }) => rest) };
}

// ---------------------------------------------------------------------------
// Private Owner-Only Moderation Dashboard Functions
// ---------------------------------------------------------------------------

export async function ownerGetModerationDashboard() {
  const store = getStore();
  const [queue, appeals, audit] = await Promise.all([
    store.listQueueItems(100),
    store.listAppeals(),
    store.listAudit(100),
  ]);
  return {
    pendingCount: queue.filter((q) => q.status === 'pending_review').length,
    criticalCount: queue.filter((q) => q.severity === 'critical' && q.status === 'pending_review').length,
    pendingAppealsCount: appeals.filter((a) => a.status === 'pending').length,
    queue,
    appeals,
    audit,
    aiDisclaimer: AI_MODERATION_DISCLAIMER,
  };
}

export async function ownerDecideQueueItem(
  ownerUid: string,
  queueItemId: string,
  decision: Exclude<ModerationDecision, 'pending_review' | 'appealed'>,
  note: string
) {
  const store = getStore();
  const item = await store.getQueueItem(queueItemId);
  if (!item) throw new AkatsukiSafetyError('Moderation queue item not found.', 404);
  item.status = decision;
  item.decisionBy = ownerUid;
  item.decisionNote = note.trim().slice(0, 400);
  item.resolvedAt = new Date().toISOString();
  await store.setQueueItem(item);

  await store.addAudit({
    id: crypto.randomUUID(),
    actor: `owner:${ownerUid}`,
    action: `moderation_decision_${decision}`,
    targetType: item.targetType,
    targetId: item.targetId,
    note: item.decisionNote || 'Human owner review completed.',
    createdAt: item.resolvedAt,
  });

  await emitNotification({
    ownerKey: item.reporterKey,
    type: 'moderation_decision',
    title: 'Moderation Report Reviewed',
    message: `Your safety report (${item.targetType}) was reviewed. Status: ${decision}.`,
    sourceId: item.id,
  });

  return { item };
}

export async function ownerResolveAppeal(
  ownerUid: string,
  appealId: string,
  status: Exclude<AppealStatus, 'pending'>,
  reviewerNote: string
) {
  const store = getStore();
  const appeal = await store.getAppeal(appealId);
  if (!appeal) throw new AkatsukiSafetyError('Appeal not found.', 404);
  appeal.status = status;
  appeal.reviewerNote = reviewerNote.trim().slice(0, 400);
  appeal.resolvedAt = new Date().toISOString();
  await store.setAppeal(appeal);

  await store.addAudit({
    id: crypto.randomUUID(),
    actor: `owner:${ownerUid}`,
    action: `appeal_${status}`,
    targetType: 'appeal',
    targetId: appealId,
    note: appeal.reviewerNote || 'Owner reviewed appeal.',
    createdAt: appeal.resolvedAt,
  });

  await emitNotification({
    ownerKey: appeal.ownerKey,
    type: 'appeal_update',
    title: 'Moderation Appeal Decision',
    message: `Your appeal was ${status} after human review.`,
    sourceId: appealId,
  });

  return { appeal };
}
