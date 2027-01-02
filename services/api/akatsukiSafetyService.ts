import { apiRequest } from './client';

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

export interface AkatsukiP7Notification {
  id: string;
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
  friendRequests: boolean;
  collaborationRequests: boolean;
  groupAnnouncements: boolean;
  assignmentReminders: boolean;
  examReminders: boolean;
  projectMilestones: boolean;
  moderationDecisions: boolean;
  pushEnabled: boolean;
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
  ageTier: AgeTier;
  ageRestrictionsEnabled: boolean;
}

export interface AgeTierPolicy {
  label: string;
  allowExternalLinks: boolean;
  allowPrivateMessaging: false;
  strictProfanityFilter: boolean;
  maxDailyPosts: number;
  summary: string;
}

export interface SafetyScanResult {
  safe: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  categories: string[];
  findings: string[];
  requiresHumanReview: boolean;
  aiUsed: boolean;
  aiSummary: string;
  aiDisclaimer: string;
  privateMessagingBlocked: boolean;
}

export interface ModerationAppeal {
  id: string;
  alias: string;
  queueItemId: string;
  reason: string;
  status: 'pending' | 'upheld' | 'overturned';
  reviewerNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export const akatsukiSafetyService = {
  getNotifications(opts?: { unreadOnly?: boolean; type?: string }) {
    const qs = new URLSearchParams();
    if (opts?.unreadOnly) qs.set('unreadOnly', 'true');
    if (opts?.type && opts.type !== 'all') qs.set('type', opts.type);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ notifications: AkatsukiP7Notification[]; unreadCount: number; totalCount: number }>(
      `/akatsuki/safety/notifications${suffix}`
    );
  },

  markRead(id: string) {
    return apiRequest<{ notification: AkatsukiP7Notification }>(
      `/akatsuki/safety/notifications/${encodeURIComponent(id)}/read`,
      { method: 'POST' }
    );
  },

  markAllRead() {
    return apiRequest<{ updated: number }>('/akatsuki/safety/notifications/read-all', {
      method: 'POST',
    });
  },

  deleteNotification(id: string) {
    return apiRequest<{ deleted: boolean }>(
      `/akatsuki/safety/notifications/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  getPreferences() {
    return apiRequest<{ preferences: AkatsukiP7Preferences; agePolicies: Record<AgeTier, AgeTierPolicy> }>(
      '/akatsuki/safety/preferences'
    );
  },

  updatePreferences(patch: Partial<AkatsukiP7Preferences>) {
    return apiRequest<{ preferences: AkatsukiP7Preferences; agePolicies: Record<AgeTier, AgeTierPolicy> }>(
      '/akatsuki/safety/preferences',
      { method: 'PUT', body: JSON.stringify(patch) }
    );
  },

  getControls() {
    return apiRequest<{ controls: { blockedAliases: string[]; mutedAliases: string[] } }>(
      '/akatsuki/safety/controls'
    );
  },

  updateControls(action: 'block' | 'unblock' | 'mute' | 'unmute', targetAlias: string) {
    return apiRequest<{ controls: { blockedAliases: string[]; mutedAliases: string[] } }>(
      '/akatsuki/safety/controls',
      { method: 'POST', body: JSON.stringify({ action, targetAlias }) }
    );
  },

  scanContent(text: string, useAi = false) {
    return apiRequest<SafetyScanResult>('/akatsuki/safety/moderation/scan', {
      method: 'POST',
      body: JSON.stringify({ text, useAi }),
    });
  },

  getAppeals() {
    return apiRequest<{ appeals: ModerationAppeal[] }>('/akatsuki/safety/appeals');
  },

  submitAppeal(queueItemId: string, reason: string) {
    return apiRequest<{ appeal: ModerationAppeal }>('/akatsuki/safety/appeals', {
      method: 'POST',
      body: JSON.stringify({ queueItemId, reason }),
    });
  },
};
