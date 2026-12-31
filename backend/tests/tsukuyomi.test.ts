import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import {
  ASSERTION_REASON_OPTIONS,
  validateQuestionBank,
  VERIFIED_QUESTION_BANK,
} from '../src/data/tsukuyomiQuestionBank';
import { pool } from '../src/database/pool';

let server: http.Server;
let baseUrl = '';

before(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

describe('INFINITE TSUKUYOMI Phase 12 Backend Tests', () => {
  let testId = '';

  it('validates question bank with zero duplicates/invalid keys and covers all 9 question types', () => {
    const check = validateQuestionBank(VERIFIED_QUESTION_BANK);
    assert.equal(check.duplicateIds.length, 0);
    assert.equal(check.invalidIds.length, 0);

    const types = new Set(check.validQuestions.map((q) => q.questionType));
    for (const expected of [
      'mcq',
      'multiple_select',
      'true_false',
      'fill_blank',
      'match',
      'assertion_reason',
      'numerical',
      'passage',
      'image_based',
    ] as const) {
      assert.ok(types.has(expected), `Missing question type: ${expected}`);
    }
  });

  it('rejects duplicate question insertion into bank', async () => {
    const dupRes = await fetch(`${baseUrl}/api/tsukuyomi/questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grade: 'Grade 10',
        board: 'CBSE',
        subject: 'Mathematics',
        chapter: 'Quadratic Equations',
        topic: 'Discriminant',
        difficulty: 'easy',
        questionType: 'mcq',
        prompt: VERIFIED_QUESTION_BANK[0].prompt,
        options: ['A', 'B'],
        correctAnswer: 'A',
        explanation: 'Duplicate prompt should be rejected.',
        source: 'Test',
      }),
    });
    assert.equal(dupRes.status, 400);
  });

  it('creates a test across all 9 types, saves interrupted progress, grades accurately, and prevents duplicate XP', async () => {
    const createRes = await fetch(`${baseUrl}/api/tsukuyomi/tests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'All 9 Types Mastery Exam',
        category: 'custom',
        mode: 'practice',
        questionCount: 12,
        timeLimitMinutes: 20,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as {
      test: { id: string };
      questions: { id: string; questionType: string }[];
    };
    testId = created.test.id;
    assert.equal(created.questions.length, 12);

    // Save partial progress with one correct answer (t1) and one wrong answer (t2) + mark for review
    const saveRes = await fetch(`${baseUrl}/api/tsukuyomi/tests/${testId}/progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: {
          'tq-math-10-mcq-1': 'b² - 4ac > 0',
          'tq-math-10-num-1': 3,
          'tq-phys-10-msq-1': [
            'It is a converging mirror for parallel rays.',
            'It can form both real and virtual images depending on object position.',
            'Its focal length is taken as negative in the New Cartesian Sign Convention.',
          ],
          'tq-chem-10-match-1': {
            Combination: 'Two or more reactants form one product',
            Decomposition: 'Single compound breaks into simpler substances',
            Displacement: 'More reactive element replaces a less reactive one',
          },
          'tq-chem-10-fib-1': '7',
          'tq-bio-10-tf-1': 'True',
          'tq-phys-11-ar-1': ASSERTION_REASON_OPTIONS[0],
          'tq-bio-10-pas-1': 'Mitochondria', // intentionally wrong for AI analyst test
        },
        markedForReview: ['tq-bio-10-pas-1'],
        elapsedSeconds: 120,
        checkQuestionId: 'tq-math-10-mcq-1',
      }),
    });
    assert.equal(saveRes.status, 200);
    const saved = (await saveRes.json()) as {
      instantFeedback: { isCorrect: boolean; explanation: string } | null;
    };
    assert.equal(saved.instantFeedback?.isCorrect, true);

    // Submit test
    const submitRes = await fetch(`${baseUrl}/api/tsukuyomi/tests/${testId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ elapsedSeconds: 145 }),
    });
    assert.equal(submitRes.status, 200);
    const submitted = (await submitRes.json()) as {
      test: { xpEarned: number };
      report: {
        totalScore: number;
        incorrectCount: number;
        unansweredCount: number;
        subjectBreakdown: unknown[];
        topicBreakdown: unknown[];
        difficultyBreakdown: unknown[];
      };
      newAchievements: string[];
    };
    assert.equal(submitted.report.totalScore, 7);
    assert.equal(submitted.report.incorrectCount, 1);
    assert.equal(submitted.report.unansweredCount, 4);
    assert.ok(submitted.test.xpEarned > 0);
    assert.ok(submitted.newAchievements.includes('First Tsukuyomi Clear'));

    // Re-submitting must NOT award duplicate XP
    const wsBefore = await (await fetch(`${baseUrl}/api/tsukuyomi/workspace`)).json() as {
      stats: { totalXp: number };
    };
    const xpBefore = wsBefore.stats.totalXp;

    const repeatRes = await fetch(`${baseUrl}/api/tsukuyomi/tests/${testId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(repeatRes.status, 200);

    const wsAfter = await (await fetch(`${baseUrl}/api/tsukuyomi/workspace`)).json() as {
      stats: { totalXp: number };
    };
    assert.equal(wsAfter.stats.totalXp, xpBefore);
  });

  it('runs Sharingan AI Performance Analyst on submitted test mistakes', async () => {
    const analyzeRes = await fetch(`${baseUrl}/api/tsukuyomi/tests/${testId}/analyze`, {
      method: 'POST',
    });
    assert.equal(analyzeRes.status, 200);
    const body = (await analyzeRes.json()) as { analysis: string; recommendedTopics: string[] };
    assert.ok(body.analysis.length > 20);
    assert.ok(body.recommendedTopics.length >= 1);
  });
});
