import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildWeakTopics,
  calculateArenaXp,
  evaluateArenaAnswer,
  formatDurationMmSs,
} from '../../services/game-forge/arenaScoring';

describe('SHINOBI GAME FORGE — PHASE 3 GAME ARENA', () => {
  it('evaluates answers accurately across MCQ, fill-blank, and flashcards', () => {
    assert.equal(evaluateArenaAnswer('mcq', '  Force ', 'force'), true);
    assert.equal(evaluateArenaAnswer('true_false', 'false', 'True'), false);
    assert.equal(evaluateArenaAnswer('fill_blank', '', 'Inertia'), false);
    assert.equal(evaluateArenaAnswer('flashcards', 'got_it', 'Long definition...'), true);
    assert.equal(evaluateArenaAnswer('flashcards', 'review', 'Long definition...'), false);
  });

  it('awards balanced XP and denies bonus for low accuracy guessing', () => {
    const perfect = calculateArenaXp({
      correctCount: 5,
      totalCount: 5,
      difficulty: 'hard',
      bestStreak: 5,
    });
    assert.equal(perfect.accuracyPercent, 100);
    assert.equal(perfect.baseXp, 100);
    assert.equal(perfect.accuracyBonusXp, 25);
    assert.equal(perfect.badge, 'Hokage Precision');

    const guess = calculateArenaXp({
      correctCount: 1,
      totalCount: 5,
      difficulty: 'easy',
      bestStreak: 1,
    });
    assert.equal(guess.accuracyPercent, 20);
    assert.equal(guess.accuracyBonusXp, 0);
    assert.equal(guess.streakBonusXp, 0);
    assert.equal(guess.badge, 'Academy Trainee');
  });

  it('groups weak topics by sourceChapter and formats timer cleanly', () => {
    const weak = buildWeakTopics([
      { questionId: '1', sourceChapter: 'Ch 1', userAnswer: 'a', correctAnswer: 'b', isCorrect: false },
      { questionId: '2', sourceChapter: 'Ch 2', userAnswer: 'c', correctAnswer: 'd', isCorrect: false },
      { questionId: '3', sourceChapter: 'Ch 1', userAnswer: 'x', correctAnswer: 'y', isCorrect: false },
      { questionId: '4', sourceChapter: 'Ch 2', userAnswer: 'ok', correctAnswer: 'ok', isCorrect: true },
    ]);
    assert.equal(weak[0].chapter, 'Ch 1');
    assert.equal(weak[0].missedCount, 2);
    assert.equal(formatDurationMmSs(125_000), '02:05');
  });
});
