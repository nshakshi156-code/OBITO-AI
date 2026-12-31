import { AppState, type AppStateStatus, Platform } from 'react-native';
import { create } from 'zustand';

import { apiRequest } from '@/services/api/client';
import { offlineSyncService } from '@/services/offline';
import type {
  OfflineActionType,
  QueuedOfflineAction,
} from '@/services/offline/offlineSyncService';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:4000/api';

interface OfflineState {
  isOnline: boolean;
  isSyncing: boolean;
  queue: QueuedOfflineAction[];
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  initialized: boolean;
  initConnectivity: () => () => void;
  checkConnectivity: () => Promise<boolean>;
  enqueueAction: (input: {
    idempotencyKey: string;
    type: OfflineActionType;
    endpoint: string;
    method: 'POST' | 'PUT' | 'PATCH';
    body: unknown;
  }) => Promise<{ queued: boolean; duplicate: boolean }>;
  syncNow: () => Promise<void>;
  retryFailed: () => Promise<void>;
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  isOnline: true,
  isSyncing: false,
  queue: [],
  lastSyncedAt: null,
  lastSyncError: null,
  initialized: false,

  checkConnectivity: async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false) {
      set({ isOnline: false });
      return false;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      const online = res.ok;
      const wasOffline = !get().isOnline;
      set({ isOnline: online });
      if (online && (wasOffline || get().queue.some((q) => q.status === 'pending'))) {
        void get().syncNow();
      }
      return online;
    } catch {
      set({ isOnline: false });
      return false;
    } finally {
      clearTimeout(timer);
    }
  },

  initConnectivity: () => {
    if (get().initialized) {
      return () => undefined;
    }
    set({ initialized: true });

    void offlineSyncService.getQueue().then((queue) => set({ queue }));
    void get().checkConnectivity();

    const cleanups: (() => void)[] = [];

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => {
        void get().checkConnectivity();
      };
      const handleOffline = () => {
        set({ isOnline: false });
      };
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      cleanups.push(() => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      });
    }

    const appSub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        void get().checkConnectivity();
      }
    });
    cleanups.push(() => appSub.remove());

    return () => {
      cleanups.forEach((fn) => fn());
      set({ initialized: false });
    };
  },

  enqueueAction: async (input) => {
    const res = await offlineSyncService.enqueue(input);
    set({ queue: res.queue });
    if (get().isOnline) {
      void get().syncNow();
    }
    return { queued: res.queued, duplicate: res.duplicate };
  },

  syncNow: async () => {
    if (get().isSyncing) return;
    set({ isSyncing: true, lastSyncError: null });
    try {
      const result = await offlineSyncService.syncPending(async (action) => {
        await apiRequest(action.endpoint, {
          method: action.method,
          body: action.body,
        });
      });
      set({
        queue: result.queue,
        isSyncing: false,
        lastSyncedAt: result.syncedCount > 0 ? new Date().toISOString() : get().lastSyncedAt,
        lastSyncError:
          result.failedCount > 0
            ? `${result.failedCount} action(s) failed to sync. Tap Retry Sync.`
            : null,
      });
    } catch (err) {
      set({
        isSyncing: false,
        lastSyncError: err instanceof Error ? err.message : 'Synchronization failed.',
      });
    }
  },

  retryFailed: async () => {
    const queue = await offlineSyncService.retryFailed();
    set({ queue, lastSyncError: null });
    await get().syncNow();
  },
}));
