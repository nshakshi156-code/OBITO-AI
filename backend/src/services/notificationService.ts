import crypto from 'crypto';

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

/**
 * Replaceable notification store interface (ready for future Firebase / DB adapter swap).
 */
export interface INotificationStore {
  getPrefs(ownerKey: string): CentralNotificationPrefs;
  setPrefs(ownerKey: string, prefs: CentralNotificationPrefs): void;
  list(ownerKey: string): CentralNotification[];
  saveList(ownerKey: string, items: CentralNotification[]): void;
}

const notificationsMap = new Map<string, CentralNotification[]>();
const prefsMap = new Map<string, CentralNotificationPrefs>();

const defaultNotificationStore: INotificationStore = {
  getPrefs(ownerKey) {
    let prefs = prefsMap.get(ownerKey);
    if (!prefs) {
      prefs = {
        learning_reminder: true,
        mission_update: true,
        exam_alert: true,
        challenge_update: true,
        community: true,
        achievement: true,
        security: true,
      };
      prefsMap.set(ownerKey, prefs);
    }
    return prefs;
  },
  setPrefs(ownerKey, prefs) {
    prefsMap.set(ownerKey, prefs);
  },
  list(ownerKey) {
    return notificationsMap.get(ownerKey) ?? [];
  },
  saveList(ownerKey, items) {
    notificationsMap.set(ownerKey, items);
  },
};

let activeStore: INotificationStore = defaultNotificationStore;

export function setNotificationStoreAdapter(store: INotificationStore): void {
  activeStore = store;
}

export function getNotificationPreferences(ownerKey: string): CentralNotificationPrefs {
  return activeStore.getPrefs(ownerKey);
}

export function updateNotificationPreferences(
  ownerKey: string,
  updates: Partial<CentralNotificationPrefs>
): CentralNotificationPrefs {
  const current = activeStore.getPrefs(ownerKey);
  const next = { ...current, ...updates };
  activeStore.setPrefs(ownerKey, next);
  return next;
}

export function emitCentralNotification(
  ownerKey: string,
  input: {
    category: CentralNotificationCategory;
    title: string;
    message: string;
    sourceModule: string;
    dedupeKey?: string;
  }
): CentralNotification | null {
  const prefs = activeStore.getPrefs(ownerKey);
  if (!prefs[input.category]) {
    return null;
  }

  const list = [...activeStore.list(ownerKey)];
  if (input.dedupeKey && list.some((item) => item.dedupeKey === input.dedupeKey)) {
    return null;
  }

  const item: CentralNotification = {
    id: crypto.randomUUID(),
    ownerKey,
    category: input.category,
    title: input.title.trim(),
    message: input.message.trim(),
    sourceModule: input.sourceModule,
    dedupeKey: input.dedupeKey,
    read: false,
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  if (list.length > 100) list.length = 100;
  activeStore.saveList(ownerKey, list);
  return item;
}

export function getNotifications(ownerKey: string): {
  notifications: CentralNotification[];
  unreadCount: number;
  preferences: CentralNotificationPrefs;
} {
  const list = activeStore.list(ownerKey);
  return {
    notifications: list,
    unreadCount: list.filter((n) => !n.read).length,
    preferences: activeStore.getPrefs(ownerKey),
  };
}

export function markCentralNotificationRead(ownerKey: string, notifId: string): boolean {
  const list = activeStore.list(ownerKey);
  const target = list.find((n) => n.id === notifId);
  if (!target) return false;
  target.read = true;
  activeStore.saveList(ownerKey, [...list]);
  return true;
}

export function markAllCentralNotificationsRead(ownerKey: string): number {
  const list = activeStore.list(ownerKey);
  let count = 0;
  for (const n of list) {
    if (!n.read) {
      n.read = true;
      count += 1;
    }
  }
  activeStore.saveList(ownerKey, [...list]);
  return count;
}
