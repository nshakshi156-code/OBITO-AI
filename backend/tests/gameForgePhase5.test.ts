import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  computeGameAnalytics,
  type GameAttemptRecord,
} from '../../services/game-forge/gameAnalyticsEngine';

describe('SHINOBI GAME FORGE — PHASE 5 ANALYTICS', () => {
  it('returns honest zeros and empty arrays when no real attempts exist', () => {
    const empty = computeGameAnalytics([]);
    assert.equal(empty.totalGamesPlayed, 0);
    assert.equal(empty.accuracyPercent, 0);
    assert.equal(empty.totalXpEarned, 0);
    assert.equal(empty.weakTopics.length, 0);
    assert.equal(empty.strongTopics.length, 0);
  });

  it('aggregates subject/chapter accuracy, improvement delta, and activity windows', () => {
    const now = Date.parse('2026-12-30T00:00:00.000Z');
    const records: GameAttemptRecord[] = [
      {
        id: 'a1',
        gameId: 'g1',
        subject: 'Physics',
        chapter: 'Chapter 1: Motion',
        correctCount: 2,
        incorrectCount: 3,
        xpEarned: 30,
        bestStreak: 1,
        completed: true,
        timestampIso: '2026-12-15T00:00:00.000Z', // 15 days ago (monthly)
      },
      {
        id: 'a2',
        gameId: 'g2',
        subject: 'Chemistry',
        chapter: 'Chapter 2: Solutions',
        correctCount: 4,
        incorrectCount: 1,
        xpEarned: 75,
        bestStreak: 4,
        completed: true,
        timestampIso: '2026-12-28T00:00:00.000Z', // 2 days ago (weekly + monthly)
      },
    ];

    const summary = computeGameAnalytics(records, now);
    assert.equal(summary.totalGamesPlayed, 2);
    assert.equal(summary.completedGames, 2);
    assert.equal(summary.totalQuestionsAnswered, 10);
    assert.equal(summary.accuracyPercent, 60);
    assert.equal(summary.totalXpEarned, 105);
    assert.equal(summary.bestStreak, 4);
    assert.equal(summary.weeklyGames, 1);
    assert.equal(summary.monthlyGames, 2);
    assert.equal(summary.improvementDelta, 40); // 80% - 40%
    assert.equal(summary.strongTopics[0].name, 'Chapter 2: Solutions');
    assert.equal(summary.weakTopics[0].name, 'Chapter 1: Motion');
    assert.equal(summary.recommendations.length, 1);
  });
});
