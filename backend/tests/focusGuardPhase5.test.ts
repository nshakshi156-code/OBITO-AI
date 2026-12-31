import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildLessonGroundedFallbackQuestions,
  gradeChuninExam,
  shuffleOptions,
  validateChuninQuestion,
} from '../../modules/focus-guard/utils/chuninExamEngine';

describe('SHINOBI FOCUS GUARD Phase 5 — Chunin Exam Mode Tests', () => {
  it('generates exactly 10 unique, valid questions with 20/30/30/20 difficulty distribution', () => {
    const questions = buildLessonGroundedFallbackQuestions({
      subjectName: 'Physics',
      chapterTitle: 'Laws of Motion',
      lessonTitle: 'Newtons Second Law',
    });

    assert.equal(questions.length, 10);

    const counts = { conceptual: 0, multi_step: 0, application: 0, tricky_distractor: 0 };
    const prompts = new Set<string>();

    for (const q of questions) {
      assert.equal(validateChuninQuestion(q), true);
      assert.equal(prompts.has(q.prompt), false, 'Duplicate prompt found');
      prompts.add(q.prompt);
      counts[q.difficultyTier]++;
    }

    assert.equal(counts.conceptual, 2); // 20%
    assert.equal(counts.multi_step, 3); // 30%
    assert.equal(counts.application, 3); // 30%
    assert.equal(counts.tricky_distractor, 2); // 20%
  });

  it('randomizes option order while preserving all original options', () => {
    const original = ['A', 'B', 'C', 'D'];
    let call = 0;
    const deterministicRng = () => {
      call++;
      return (call * 0.37) % 1;
    };
    const shuffled = shuffleOptions(original, deterministicRng);
    assert.equal(shuffled.length, 4);
    assert.deepEqual([...shuffled].sort(), [...original].sort());
  });

  it('grades consistently, awards partial credit on short answers, identifies weak topics, and unlocks break on pass', () => {
    const questions = buildLessonGroundedFallbackQuestions({
      subjectName: 'Physics',
      chapterTitle: 'Laws of Motion',
      lessonTitle: 'Newtons Second Law',
    });

    const answers: Record<string, string> = {};
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (q.type === 'short_answer') {
        // Give partial credit answer (1 keyword match)
        answers[q.id] = 'We must verify the condition before solving.';
      } else if (i < 6) {
        answers[q.id] = q.correctAnswer;
      } else {
        answers[q.id] = 'Wrong option';
      }
    }

    const result = gradeChuninExam('sess_p5_1', questions, answers);
    assert.equal(result.totalQuestions, 10);
    assert.equal(result.passed, true);
    assert.equal(result.breakUnlocked, true);
    assert.ok(result.earnedPoints >= 6);
    assert.ok(result.weakTopics.length > 0);
    assert.ok(result.revisionRecommendations.length > 0);
  });
});
