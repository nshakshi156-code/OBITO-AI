import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildChapterWorld,
  buildDailyMissions,
  computeIslandCompletion,
  resolveStageStates,
} from '../../services/game-forge/gameWorldEngine';

describe('SHINOBI GAME FORGE — PHASE 4 GAME WORLD', () => {
  it('builds a 5-stage island with a Boss Challenge for each chapter', () => {
    const world = buildChapterWorld([
      { id: 'ch-1', title: 'Chapter 1: Kinematics', wordCount: 250 },
      { id: 'ch-2', title: 'Chapter 2: Optics', wordCount: 180 },
    ]);
    assert.equal(world.length, 2);
    assert.equal(world[0].stages.length, 5);
    assert.equal(world[0].stages[4].isBoss, true);
  });

  it('enforces sequential stage unlocking and preserves completed replayability', () => {
    const [island] = buildChapterWorld([{ id: 'ch-1', title: 'Motion', wordCount: 120 }]);
    const initial = resolveStageStates(island.stages, new Set());
    assert.equal(initial[0].state, 'unlocked');
    assert.equal(initial[1].state, 'locked');
    assert.equal(initial[4].state, 'locked');

    const afterS1 = resolveStageStates(island.stages, new Set(['ch-1-s1']));
    assert.equal(afterS1[0].state, 'completed');
    assert.equal(afterS1[1].state, 'unlocked');
    assert.equal(afterS1[2].state, 'locked');

    const comp = computeIslandCompletion(island.stages, new Set(['ch-1-s1']));
    assert.equal(comp.done, 1);
    assert.equal(comp.percent, 20);
  });

  it('tracks daily missions completion accurately', () => {
    const missions = buildDailyMissions({
      stagesCompletedToday: 1,
      flashcardsCompletedToday: 0,
      bossesDefeatedToday: 1,
    });
    assert.equal(missions[0].completed, true);
    assert.equal(missions[1].completed, false);
    assert.equal(missions[2].completed, true);
  });
});
