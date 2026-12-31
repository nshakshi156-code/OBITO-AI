import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canStartNewSession,
  computeElapsedSeconds,
  createStudySessionPlan,
  formatDurationClock,
  transitionSessionStatus,
} from '../../modules/focus-guard/utils/sessionTimer';

describe('SHINOBI FOCUS GUARD Phase 3 — Study Session Management Tests', () => {
  it('creates a study session, tracks wall-clock elapsed time across backgrounding, and formats clock', () => {
    const t0 = 1_700_000_000_000;
    const session = createStudySessionPlan(
      {
        subjectId: 'physics',
        subjectName: 'Physics',
        chapterId: 'ch1',
        chapterTitle: 'Mechanics',
        lessonId: 'l1',
        lessonTitle: 'Newtons Laws',
        studyDurationMinutes: 25,
        plannedBreakMinutes: 5,
      },
      t0
    );

    assert.equal(session.status, 'active');
    assert.equal(canStartNewSession(session), false); // Duplicate active session prevented

    // Simulate 90 seconds passing (even if app was backgrounded)
    const elapsed90 = computeElapsedSeconds(session, t0 + 90_000);
    assert.equal(elapsed90, 90);
    assert.equal(formatDurationClock(elapsed90), '01:30');
  });

  it('preserves elapsed time on pause, resumes accurately, and ends session cleanly', () => {
    const t0 = 1_700_000_000_000;
    const started = createStudySessionPlan(
      {
        subjectId: 'math',
        subjectName: 'Mathematics',
        chapterId: 'ch2',
        chapterTitle: 'Algebra',
        lessonId: 'l2',
        lessonTitle: 'Quadratics',
        studyDurationMinutes: 25,
        plannedBreakMinutes: 5,
      },
      t0
    );

    // Pause after 60s
    const paused = transitionSessionStatus(started, 'pause', t0 + 60_000);
    assert.equal(paused.status, 'paused');
    assert.equal(paused.accumulatedSeconds, 60);
    assert.equal(canStartNewSession(paused), false); // Still paused -> prevent duplicate

    // 120s pass while paused: elapsed must remain 60s
    assert.equal(computeElapsedSeconds(paused, t0 + 180_000), 60);

    // Resume at t0 + 180s, then end at t0 + 210s (+30s) => total 90s
    const resumed = transitionSessionStatus(paused, 'resume', t0 + 180_000);
    assert.equal(resumed.status, 'active');

    const completed = transitionSessionStatus(resumed, 'complete', t0 + 210_000);
    assert.equal(completed.status, 'completed');
    assert.equal(completed.accumulatedSeconds, 90);
    assert.equal(completed.emergencyBypassUsed, false);
    assert.ok(completed.endedAt !== null);
    assert.equal(canStartNewSession(completed), true);
  });
});
