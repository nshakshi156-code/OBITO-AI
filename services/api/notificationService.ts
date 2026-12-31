import { apiRequest } from './client';

export type CentralNotificationCategory =
  | 'learning_reminder'
  | 'mission_update'
  | 'exam_alert'
  | 'challenge_update'
  | 'community'
  | 'achievement'
  | 'security';

export interface CentralNotificationPrefs {
  learning_reminder: boolean;
  mission_update: boolean;
  exam_alert: boolean;
  challenge_update: boolean;
  community: boolean;
  achievement: boolean;
  security: boolean;
}

export interface CentralNotification {
  id: string;
  ownerKey: string;
  category: CentralNotificationCategory;
  title: string;
  message: string;
  sourceModule: string;
  dedupeKey?: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationsPayload {
  notifications: CentralNotification[];
  unreadCount: number;
  preferences: CentralNotificationPrefs;
}

export const notificationApiService = {
  getAll: (): Promise<NotificationsPayload> => apiRequest('/notifications'),

  updatePreferences: (
    prefs: Partial<CentralNotificationPrefs>
  ): Promise<{ preferences: CentralNotificationPrefs }> =>
    apiRequest('/notifications/preferences', { method: 'PUT', body: prefs }),

  trigger: (payload: {
    category: CentralNotificationCategory;
    title: string;
    message: string;
    sourceModule?: string;
    dedupeKey?: string;
  }): Promise<{ created: boolean; notification: CentralNotification | null }> =>
    apiRequest('/notifications/trigger', { method: 'POST', body: payload }),

  markRead: (id: string): Promise<{ ok: boolean }> =>
    apiRequest(`/notifications/${id}/read`, { method: 'POST' }),

  markAllRead: (): Promise<{ marked: number }> =>
    apiRequest('/notifications/read-all', { method: 'POST' }),
};
