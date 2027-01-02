import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildGroundedQuestionsFromChapters,
  deleteSavedGame,
  listSavedGames,
  saveGeneratedGame,
  type GameType,
} from '../src/services/gameForgeGeneratorService';
import type { GameForgeChapter } from '../src/services/gameForgeService';

const SAMPLE_CHAPTERS: GameForgeChapter[] = [
  {
    id: 'ch-1',
    index: 1,
    title: 'Chapter 1: Newton Laws',
    content:
      'Force equals mass multiplied by acceleration according to Newton second law (F = m * a). Inertia is the natural tendency of objects to resist changes in velocity. Momentum equals mass multiplied by velocity in isolated systems.',
    preview: 'Force equals mass multiplied by acceleration.',
    wordCount: 34,
    topics: ['Force', 'Mass', 'Velocity', 'Inertia'],
  },
];

describe('SHINOBI GAME FORGE — PHASE 2 AI GAME GENERATOR', () => {
  it('generates grounded questions across all 8 game types', () => {
    const types: GameType[] = [
      'mcq',
      'true_false',
      'fill_blank',
      'match',
      'flashcards',
      'memory_match',
      'formula',
      'arrange_steps',
    ];
    for (const t of types) {
      const qs = buildGroundedQuestionsFromChapters(SAMPLE_CHAPTERS, t, 3);
      assert.ok(qs.length >= 1, `Expected questions for ${t}`);
      assert.equal(qs[0].type, t);
      assert.equal(qs[0].sourceChapter, 'Chapter 1: Newton Laws');
      assert.ok(qs[0].answer.length > 0);
    }
  });

  it('saves, lists, and deletes games isolated per user', async () => {
    const game = await saveGeneratedGame({
      id: 'gfg-test-1',
      userId: 'student-1',
      documentId: 'gf-1',
      title: 'Newton Quiz',
      subject: 'Physics',
      gameType: 'mcq',
      difficulty: 'medium',
      chapterIds: ['ch-1'],
      questions: buildGroundedQuestionsFromChapters(SAMPLE_CHAPTERS, 'mcq', 2),
      sourceMode: 'grounded-fallback',
      createdAt: new Date().toISOString(),
    });
    assert.equal((await listSavedGames('student-1')).length, 1);
    assert.equal((await listSavedGames('student-2')).length, 0);
    assert.equal(await deleteSavedGame('student-2', game.id), false);
    assert.equal(await deleteSavedGame('student-1', game.id), true);
  });
});
