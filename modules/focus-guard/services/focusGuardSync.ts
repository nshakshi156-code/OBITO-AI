import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { apiRequest } from '@/services/api/client';

import type { StudySessionPlan } from '../types';

const OFFLINE_QUEUE_KEY = 'obito_focus_guard_offline_queue_v1';

export interface QueuedFocusSessionSync {
  idempotencyKey: string;
  uid: string;
  session: StudySessionPlan;
  queuedAt: string;
}

async function readQueue(): Promise<QueuedFocusSessionSync[]> {
  try {
    const raw =
      Platform.OS === 'web' && typeof globalThis.localStorage !== 'undefined'
        ? globalThis.localStorage.getItem(OFFLINE_QUEUE_KEY)
        : await SecureStore.getItemAsync(OFFLINE_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedFocusSessionSync[]) : [];
  } catch {
    return [];
  }
}

async function writeQueue(items: QueuedFocusSessionSync[]): Promise<void> {
  const serialized = JSON.stringify(items);
  if (Platform.OS === 'web' && typeof globalThis.localStorage !== 'undefined') {
    globalThis.localStorage.setItem(OFFLINE_QUEUE_KEY, serialized);
    return;
  }
  await SecureStore.setItemAsync(OFFLINE_QUEUE_KEY, serialized);
}

export async function enqueueOfflineFocusSession(
  uid: string,
  session: StudySessionPlan
): Promise<void> {
  const queue = await readQueue();
  const idempotencyKey = `${uid}_${session.id}`;
  if (queue.some((q) => q.idempotencyKey === idempotencyKey)) {
    return;
  }
  queue.push({
    idempotencyKey,
    uid,
    session,
    queuedAt: new Date().toISOString(),
  });
  await writeQueue(queue);
}

export async function flushOfflineFocusSessions(uid: string): Promise<{
  synced: number;
  remaining: number;
}> {
  const queue = await readQueue();
  const remaining: QueuedFocusSessionSync[] = [];
  let synced = 0;

  for (const item of queue) {
    if (item.uid !== uid) {
      remaining.push(item);
      continue;
    }
    try {
      await apiRequest('/central/focus-guard/sessions', {
        method: 'POST',
        body: JSON.stringify({
          id: item.session.id,
          subjectName: item.session.subjectName,
          chapterTitle: item.session.chapterTitle,
          lessonTitle: item.session.lessonTitle,
          studyDurationMinutes: item.session.studyDurationMinutes,
          plannedBreakMinutes: item.session.plannedBreakMinutes,
          accumulatedSeconds: item.session.accumulatedSeconds,
          status: item.session.status,
          startedAt: item.session.startedAt,
          endedAt: item.session.endedAt,
          idempotencyKey: item.idempotencyKey,
        }),
      });
      synced++;
    } catch {
      remaining.push(item);
    }
  }

  await writeQueue(remaining);
  return { synced, remaining: remaining.length };
}

export async function emitFocusNotification(params: {
  title: string;
  body: string;
  category: 'study_reminder' | 'checkpoint_complete' | 'break_expired' | 'session_update';
}): Promise<void> {
  try {
    await apiRequest('/notifications', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  } catch {
    // Respect offline state silently
  }
}
