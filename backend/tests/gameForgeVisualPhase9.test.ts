import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  computeProjectilePoints,
  computeQuadraticPoints,
  detectVisualActivities,
  extractTimelineEvents,
} from '../../services/game-forge/visualLearningEngine';

describe('SHINOBI GAME FORGE — PHASE 9 VISUAL LEARNING ENGINE', () => {
  it('detects visualizable concepts across Physics, Biology, Math, and History', () => {
    const acts = detectVisualActivities([
      {
        id: 'ch-1',
        title: 'Chapter 1: Gravity and Motion',
        content: 'Projectile velocity depends on acceleration due to gravity and launch angle.',
      },
      {
        id: 'ch-2',
        title: 'Chapter 2: Genetics',
        content: 'DNA stores chromosome instructions inside the cell nucleus.',
      },
    ]);
    assert.ok(acts.some((a) => a.subject === 'physics' && a.visualKind === 'trajectory'));
    assert.ok(acts.some((a) => a.subject === 'biology' && a.visualKind === 'dna_helix'));
  });

  it('extracts sorted chronological timeline events directly from notes', () => {
    const events = extractTimelineEvents(
      'In 1947 independence was achieved. In 1857 the first revolt began. In 1930 the salt march started.'
    );
    assert.equal(events.length, 3);
    assert.equal(events[0].year, '1857');
    assert.equal(events[1].year, '1930');
    assert.equal(events[2].year, '1947');
  });

  it('computes physically accurate projectile and quadratic graph points', () => {
    const proj = computeProjectilePoints(20, 45);
    assert.equal(proj.length, 17);
    assert.equal(proj[0].x, 0);
    assert.equal(proj[0].y, 0);
    assert.ok(proj[8].y > 9); // Peak ~ 10.2 m

    const quad = computeQuadraticPoints(1, 0);
    assert.equal(quad.length, 17);
    assert.equal(quad[8].x, 0);
    assert.equal(quad[8].y, 0);
  });
});
