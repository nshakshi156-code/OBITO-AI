import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ADVANCED_VISUAL_LESSONS,
  generateVisualLessonFromNotes,
  validatePhotosynthesisStoichiometry,
  validateQuadraticPoints,
} from '../../components/sharingan/advancedVisualLessons';
import { REFERENCE_VISUAL_LESSONS } from '../../components/sharingan/referenceVisualLessons';

describe('SHARINGAN AI — Advanced Visual Learning Accuracy Tests', () => {
  it('validates all 12 reference lessons + 5 advanced domain lessons exist with quizzes', () => {
    assert.ok(REFERENCE_VISUAL_LESSONS.length >= 12, 'Expected at least 12 reference visual lessons');
    assert.equal(ADVANCED_VISUAL_LESSONS.length, 5);
    const kinds = new Set(ADVANCED_VISUAL_LESSONS.map((l) => l.kind));
    assert.ok(kinds.has('timeline'));
    assert.ok(kinds.has('geography'));
    assert.ok(kinds.has('programming'));
    assert.ok(kinds.has('concept_map'));
    assert.ok(kinds.has('chart'));
    for (const lesson of ADVANCED_VISUAL_LESSONS) {
      assert.ok(lesson.quiz.options.length >= 3);
      assert.ok(lesson.quiz.correctIndex >= 0 && lesson.quiz.correctIndex < lesson.quiz.options.length);
      assert.ok(lesson.steps.length >= 1);
    }
  });

  it('verifies quadratic chart values match f(x) = x² accurately', () => {
    const quad = ADVANCED_VISUAL_LESSONS.find((l) => l.id === 'math-quad-chart');
    assert.ok(quad?.chartPoints);
    assert.equal(validateQuadraticPoints(quad.chartPoints), true);
  });

  it('verifies photosynthesis stoichiometry conservation of atoms', () => {
    const result = validatePhotosynthesisStoichiometry(6, 6, 1, 6);
    assert.equal(result.balanced, true);
    assert.deepEqual(result.atomsIn, { C: 6, H: 12, O: 18 });
    assert.deepEqual(result.atomsOut, { C: 6, H: 12, O: 18 });

    const unbalanced = validatePhotosynthesisStoichiometry(6, 6, 1, 4);
    assert.equal(unbalanced.balanced, false);
  });

  it('verifies programming execution trace ends sorted and timeline years strictly ascend', () => {
    const prog = ADVANCED_VISUAL_LESSONS.find((l) => l.id === 'cs-bubble-sort-trace');
    assert.ok(prog?.traceFrames && prog.traceFrames.length >= 4);
    const last = prog.traceFrames[prog.traceFrames.length - 1];
    assert.deepEqual(last.arrayState, [1, 2, 4, 5]);

    const hist = ADVANCED_VISUAL_LESSONS.find((l) => l.id === 'hist-computing-timeline');
    assert.ok(hist?.timelineEvents && hist.timelineEvents.length >= 4);
    for (let i = 1; i < hist.timelineEvents.length; i += 1) {
      assert.ok(Number(hist.timelineEvents[i].year) > Number(hist.timelineEvents[i - 1].year));
    }
  });

  it('generates structured interactive concept maps from student notes', () => {
    const generated = generateVisualLessonFromNotes(
      'Newton Second Law states force equals mass times acceleration. More mass requires more force. Acceleration points in the same direction as net force. SI unit of force is the Newton.'
    );
    assert.equal(generated.kind, 'concept_map');
    assert.ok(generated.conceptNodes && generated.conceptNodes.length >= 3);
    assert.ok(generated.conceptEdges && generated.conceptEdges.length >= 2);
    assert.ok(generated.quiz.options.length >= 2);
  });
});
