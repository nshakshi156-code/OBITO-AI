import crypto from 'crypto';

import {
  listOwnedFirestoreDocs,
  upsertOwnedFirestoreDoc,
} from './firestoreRepository';

const processedSessionSyncKeys = new Set<string>();
const processedUnlockKeys = new Set<string>();

export interface FocusSessionSyncPayload {
  id: string;
  subjectName: string;
  chapterTitle: string;
  lessonTitle: string;
  studyDurationMinutes: number;
  plannedBreakMinutes: number;
  accumulatedSeconds: number;
  status: string;
  startedAt?: string | null;
  endedAt?: string | null;
  idempotencyKey?: string;
}

export async function saveAuthenticatedFocusSession(
  uid: string,
  payload: FocusSessionSyncPayload
) {
  const dedupeKey = `${uid}:session:${payload.idempotencyKey ?? payload.id}`;
  if (processedSessionSyncKeys.has(dedupeKey)) {
    return { duplicate: true, sessionId: payload.id };
  }
  processedSessionSyncKeys.add(dedupeKey);

  await upsertOwnedFirestoreDoc('learningProgress', `fg_session_${payload.id}`, uid, {
    type: 'focus_guard_session',
    sessionId: payload.id,
    subjectName: payload.subjectName,
    chapterTitle: payload.chapterTitle,
    lessonTitle: payload.lessonTitle,
    studyDurationMinutes: payload.studyDurationMinutes,
    plannedBreakMinutes: payload.plannedBreakMinutes,
    accumulatedSeconds: payload.accumulatedSeconds,
    status: payload.status,
    startedAt: payload.startedAt ?? null,
    endedAt: payload.endedAt ?? null,
  });

  return { duplicate: false, sessionId: payload.id };
}

export async function listAuthenticatedFocusSessions(uid: string) {
  const docs = await listOwnedFirestoreDocs('learningProgress', uid, 30, 0);
  return docs.filter((d) => d.type === 'focus_guard_session');
}

export async function authorizeFocusBreakUnlock(
  uid: string,
  input: {
    sessionId: string;
    plannedBreakMinutes: number;
    questionsCount: number;
    answeredCount: number;
    earnedPoints: number;
    maxPoints: number;
    accessibilityAccommodationUsed?: boolean;
    idempotencyKey?: string;
  }
) {
  if (input.questionsCount !== 10) {
    throw new Error('Forbidden: Strict Focus Mode requires a 10-question Chunin Exam checkpoint.');
  }
  if (input.answeredCount < 10 && !input.accessibilityAccommodationUsed) {
    throw new Error(
      'Forbidden: All 10 Chunin Exam answers must be submitted before unlocking your planned break.'
    );
  }
  const accuracyPercent = Math.round((input.earnedPoints / input.maxPoints) * 100);
  if (accuracyPercent < 60 && !input.accessibilityAccommodationUsed) {
    throw new Error('Forbidden: Minimum 60% accuracy required to unlock your planned break.');
  }

  const unlockKey = `${uid}:unlock:${input.idempotencyKey ?? input.sessionId}`;
  const duplicate = processedUnlockKeys.has(unlockKey);
  processedUnlockKeys.add(unlockKey);

  const expiresAt = new Date(Date.now() + input.plannedBreakMinutes * 60_000).toISOString();
  const unlockToken = crypto
    .createHash('sha256')
    .update(`focus-unlock:${uid}:${input.sessionId}:${input.plannedBreakMinutes}:${expiresAt}`)
    .digest('hex')
    .slice(0, 32);

  if (!duplicate) {
    await upsertOwnedFirestoreDoc('examResults', `fg_checkpoint_${input.sessionId}`, uid, {
      type: 'focus_guard_checkpoint',
      sessionId: input.sessionId,
      questionsCount: input.questionsCount,
      answeredCount: input.answeredCount,
      earnedPoints: input.earnedPoints,
      maxPoints: input.maxPoints,
      accuracyPercent,
      breakUnlocked: true,
      unlockedBreakMinutes: input.plannedBreakMinutes,
      expiresAt,
    });
  }

  return {
    breakUnlocked: true,
    duplicate,
    uid,
    sessionId: input.sessionId,
    unlockedBreakMinutes: input.plannedBreakMinutes,
    accuracyPercent,
    unlockToken,
    expiresAt,
  };
}
