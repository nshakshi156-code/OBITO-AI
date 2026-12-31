import { useCallback, useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  focusGuardIntegrationPlan,
  loadFocusHistory,
  persistFocusSession,
} from '../services/focusGuardService';
import type { DistractingAppSelection, StudySessionPlan } from '../types';
import {
  canStartNewSession,
  computeElapsedSeconds,
  createStudySessionPlan,
  transitionSessionStatus,
} from '../utils/sessionTimer';

export function useFocusSession(uid: string | null) {
  const [activeSession, setActiveSession] = useState<StudySessionPlan | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [history, setHistory] = useState<StudySessionPlan[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    setErrorText(null);
    try {
      const rows = await loadFocusHistory(uid);
      setHistory(rows);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to load focus history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory]);

  // Recalculate elapsed time from wall-clock timestamps every second while active
  useEffect(() => {
    if (!activeSession) {
      setElapsedSeconds(0);
      return;
    }
    setElapsedSeconds(computeElapsedSeconds(activeSession));

    if (activeSession.status !== 'active') {
      return;
    }

    const timer = setInterval(() => {
      setElapsedSeconds(computeElapsedSeconds(activeSession));
    }, 1000);

    return () => clearInterval(timer);
  }, [activeSession]);

  // Recalculate immediately when app returns from background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active' && activeSession) {
        setElapsedSeconds(computeElapsedSeconds(activeSession));
      }
    });
    return () => sub.remove();
  }, [activeSession]);

  const startSession = useCallback(
    async (params: {
      subjectId: string;
      subjectName: string;
      chapterId: string;
      chapterTitle: string;
      lessonId: string;
      lessonTitle: string;
      studyDurationMinutes: number;
      plannedBreakMinutes: number;
      selectedApps: DistractingAppSelection[];
    }) => {
      if (!canStartNewSession(activeSession)) {
        setErrorText('A study session is already active or paused. End it before starting another.');
        return;
      }
      setErrorText(null);
      const created = createStudySessionPlan({ uid, ...params });
      setActiveSession(created);
      setElapsedSeconds(0);
      await persistFocusSession(uid, created, history);
    },
    [activeSession, history, uid]
  );

  const pauseSession = useCallback(() => {
    if (!activeSession || activeSession.status !== 'active') return;
    const paused = transitionSessionStatus(activeSession, 'pause');
    setActiveSession(paused);
    setElapsedSeconds(paused.accumulatedSeconds);
  }, [activeSession]);

  const resumeSession = useCallback(() => {
    if (!activeSession || activeSession.status !== 'paused') return;
    const resumed = transitionSessionStatus(activeSession, 'resume');
    setActiveSession(resumed);
  }, [activeSession]);

  const endSession = useCallback(
    async (action: 'end' | 'complete' = 'end') => {
      if (!activeSession) return;
      const finished = transitionSessionStatus(activeSession, action);
      const updatedHistory = [finished, ...history];
      setActiveSession(finished);
      setElapsedSeconds(finished.accumulatedSeconds);
      setHistory(updatedHistory);
      await persistFocusSession(uid, finished, updatedHistory);
      await focusGuardIntegrationPlan.reportStudyAnalytics(finished);
    },
    [activeSession, history, uid]
  );

  const unlockBreakFromCheckpoint = useCallback(() => {
    setActiveSession((prev) => {
      if (!prev) return prev;
      return { ...prev, status: 'break_unlocked' };
    });
  }, []);

  return {
    activeSession,
    elapsedSeconds,
    history,
    historyLoading,
    errorText,
    clearError: () => setErrorText(null),
    refreshHistory,
    startSession,
    pauseSession,
    resumeSession,
    endSession,
    unlockBreakFromCheckpoint,
  };
}
