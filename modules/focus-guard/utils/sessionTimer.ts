import type { FocusSessionStatus, StudySessionPlan } from '../types';

/**
 * Computes accurate elapsed study seconds using wall-clock timestamps
 * so pausing, resuming, and app backgrounding never lose time.
 */
export function computeElapsedSeconds(
  session: Pick<StudySessionPlan, 'status' | 'accumulatedSeconds' | 'activeSegmentStartedAtMs'>,
  nowMs: number = Date.now()
): number {
  if (session.status === 'active' && session.activeSegmentStartedAtMs !== null) {
    const deltaSec = Math.max(0, Math.floor((nowMs - session.activeSegmentStartedAtMs) / 1000));
    return session.accumulatedSeconds + deltaSec;
  }
  return session.accumulatedSeconds;
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function createStudySessionPlan(
  params: {
    id?: string;
    uid?: string | null;
    subjectId: string;
    subjectName: string;
    chapterId: string;
    chapterTitle: string;
    lessonId: string;
    lessonTitle: string;
    studyDurationMinutes: number;
    plannedBreakMinutes: number;
    selectedApps?: StudySessionPlan['selectedApps'];
  },
  nowMs: number = Date.now()
): StudySessionPlan {
  return {
    id: params.id ?? `fg_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    uid: params.uid ?? null,
    subjectId: params.subjectId,
    subjectName: params.subjectName,
    chapterId: params.chapterId,
    chapterTitle: params.chapterTitle,
    lessonId: params.lessonId,
    lessonTitle: params.lessonTitle,
    studyDurationMinutes: params.studyDurationMinutes,
    plannedBreakMinutes: params.plannedBreakMinutes,
    selectedApps: params.selectedApps ?? [],
    status: 'active',
    startedAt: new Date(nowMs).toISOString(),
    endedAt: null,
    accumulatedSeconds: 0,
    activeSegmentStartedAtMs: nowMs,
    analyticsSynced: false,
    emergencyBypassUsed: false,
  };
}

export function canStartNewSession(existing: StudySessionPlan | null): boolean {
  if (!existing) return true;
  return existing.status !== 'active' && existing.status !== 'paused';
}

export function transitionSessionStatus(
  session: StudySessionPlan,
  action: 'pause' | 'resume' | 'end' | 'complete',
  nowMs: number = Date.now()
): StudySessionPlan {
  if (action === 'pause') {
    if (session.status !== 'active') return session;
    return {
      ...session,
      status: 'paused',
      accumulatedSeconds: computeElapsedSeconds(session, nowMs),
      activeSegmentStartedAtMs: null,
    };
  }

  if (action === 'resume') {
    if (session.status !== 'paused') return session;
    return {
      ...session,
      status: 'active',
      activeSegmentStartedAtMs: nowMs,
    };
  }

  const finalElapsed = computeElapsedSeconds(session, nowMs);
  const nextStatus: FocusSessionStatus = action === 'complete' ? 'completed' : 'ended_early';
  return {
    ...session,
    status: nextStatus,
    accumulatedSeconds: finalElapsed,
    activeSegmentStartedAtMs: null,
    endedAt: new Date(nowMs).toISOString(),
    emergencyBypassUsed: action === 'end',
  };
}
