import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { GameAttemptRecord } from '../../services/game-forge/gameAnalyticsEngine';
import {
  buildPersonalizationPlan,
  recommendDifficulty,
} from '../../services/game-forge/personalizationEngine';

describe('SHINOBI GAME FORGE — PHASE 7 PERSONALIZATION', () => {
  it('adapts difficulty constructively based on performance and path', () => {
    assert.equal(recommendDifficulty(90, 'intermediate', 3), 'hard');
    assert.equal(recommendDifficulty(45, 'intermediate', 3), 'easy');
    assert.equal(recommendDifficulty(80, 'revision', 4), 'easy');
    assert.equal(recommendDifficulty(0, 'advanced', 0), 'medium');
  });

  it('gives welcoming empty plan with zero negative labeling', () => {
    const plan = buildPersonalizationPlan([], 'beginner', 'flashcards');
    assert.equal(plan.recommendedMode, 'flashcards');
    assert.equal(plan.adaptiveDifficulty, 'easy');
    assert.equal(plan.focusTopics.length, 0);
  });

  it('recommends flashcards for <50% focus topics with grounded reason', () => {
    const records: GameAttemptRecord[] = [
      {
        id: 'r1',
        gameId: 'g1',
        subject: 'Physics',
        chapter: 'Chapter 1: Vectors',
        correctCount: 1,
        incorrectCount: 4,
        xpEarned: 15,
        bestStreak: 1,
        completed: true,
        timestampIso: '2026-12-29T10:00:00.000Z',
      },
    ];
    const plan = buildPersonalizationPlan(records, 'intermediate', 'practice');
    assert.equal(plan.focusTopics.length, 1);
    assert.equal(plan.focusTopics[0].chapter, 'Chapter 1: Vectors');
    assert.equal(plan.focusTopics[0].recommendedGameType, 'flashcards');
    assert.ok(plan.focusTopics[0].reason.includes('1/5'));
  });
});
