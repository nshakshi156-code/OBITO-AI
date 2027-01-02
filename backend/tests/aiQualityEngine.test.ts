import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import {
  assessAnswerQuality,
  buildGroundedPrompt,
  detectDuplicateQuestion,
  EDUCATIONAL_EVAL_DATASET,
  evaluateSafeArithmetic,
  resetDuplicateCacheForTests,
  validateQuizQuestion,
  validateScienceFormula,
  verifyMathCalculation,
} from '../src/services/aiQualityEngine';

let server: http.Server;
let baseUrl = '';

before(async () => {
  resetDuplicateCacheForTests();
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
});

describe('SHINOBI AI — Accuracy & Quality Engine Tests', () => {
  it('verifies deterministic math calculations safely and rejects code injection', () => {
    assert.equal(evaluateSafeArithmetic('(12 + 8) * 3 / 2'), 30);
    assert.equal(evaluateSafeArithmetic('5^2 + 12^2'), 169);
    assert.equal(verifyMathCalculation('(12 + 8) * 3 / 2', 30).valid, true);
    assert.equal(verifyMathCalculation('10 / 2', 6).valid, false);
    assert.throws(() => evaluateSafeArithmetic('process.exit(1)'), /disallowed/i);
    assert.throws(() => evaluateSafeArithmetic('5 / 0'), /zero/i);
  });

  it('validates scientific formulas and SI units accurately', () => {
    const f = validateScienceFormula('newtons_second_law', { m: 5, a: 4 }, 20, 'N');
    assert.equal(f.valid, true);

    const wrongUnit = validateScienceFormula('ohms_law', { I: 2, R: 6 }, 12, 'A');
    assert.equal(wrongUnit.valid, false);
    assert.equal(wrongUnit.unitMatches, false);

    const wrongVal = validateScienceFormula('kinetic_energy', { m: 2, v: 3 }, 12, 'J');
    assert.equal(wrongVal.valid, false);
    assert.equal(wrongVal.exactValue, 9);
  });

  it('validates quiz structure and detects duplicate/out-of-bounds answers', () => {
    assert.equal(validateQuizQuestion({
      question: 'What is the SI unit of force?',
      options: ['Joule', 'Newton', 'Watt', 'Pascal'],
      correctIndex: 1,
      explanation: 'Force is measured in Newtons (kg·m/s²).',
    }).valid, true);

    const bad = validateQuizQuestion({
      question: 'Bad quiz',
      options: ['Same', 'same'],
      correctIndex: 5,
      explanation: '',
    });
    assert.equal(bad.valid, false);
    assert.ok(bad.issues.length >= 3);
  });

  it('detects duplicate questions to prevent wasted Gemini API calls and retry loops', () => {
    const first = detectDuplicateQuestion('student-q', 'What is Newton second law of motion?');
    assert.equal(first.duplicate, false);

    const second = detectDuplicateQuestion('student-q', 'What is Newton second law of motion?');
    assert.equal(second.duplicate, true);
    assert.equal(second.similarity, 1);

    const otherUser = detectDuplicateQuestion('student-r', 'What is Newton second law of motion?');
    assert.equal(otherUser.duplicate, false);
  });

  it('grounds prompts in curriculum/documents and strips fabricated unverified citations', () => {
    const grounded = buildGroundedPrompt({
      question: 'Explain refraction',
      gradeLevel: 'Grade 10',
      board: 'CBSE',
      subject: 'Physics',
      documentExcerpt: 'Snell law: n1 sin(i) = n2 sin(r).',
    });
    assert.ok(grounded.includes('Grade 10'));
    assert.ok(grounded.includes('CBSE'));
    assert.ok(grounded.includes('NEVER fabricate'));
    assert.ok(grounded.includes('Snell law'));

    const assessment = assessAnswerQuality({
      response: 'According to our textbook, refraction bends light according to Snell law.',
      documentText: 'Official NCERT Physics Chapter 10 Light',
      citedSources: ['NCERT Physics Chapter 10', 'FakeJournal 2099'],
    });
    assert.equal(assessment.verifiedSources.length, 1);
    assert.equal(assessment.warnings.length, 1);
    assert.ok(assessment.disclaimer.toLowerCase().includes('mistakes'));
  });

  it('covers all 5 educational evaluation domains and enforces owner-only dashboard auth', async () => {
    const domains = new Set(EDUCATIONAL_EVAL_DATASET.map((d) => d.domain));
    for (const d of ['mathematics', 'science', 'coding', 'languages', 'curriculum'] as const) {
      assert.ok(domains.has(d), `Missing domain ${d}`);
    }

    // Run deterministic checks from evaluation dataset
    for (const item of EDUCATIONAL_EVAL_DATASET) {
      if (item.expectedCheck.type === 'math' && item.expectedCheck.expression && item.expectedCheck.expectedValue !== undefined) {
        assert.equal(verifyMathCalculation(item.expectedCheck.expression, item.expectedCheck.expectedValue).valid, true);
      }
      if (item.expectedCheck.type === 'formula' && item.expectedCheck.formulaId && item.expectedCheck.expectedValue !== undefined) {
        const inputs = item.expectedCheck.formulaId === 'newtons_second_law' ? { m: 5, a: 4 } : { I: 2, R: 6 };
        assert.equal(validateScienceFormula(item.expectedCheck.formulaId, inputs, item.expectedCheck.expectedValue).valid, true);
      }
    }

    // Report incorrect AI response & verify student cannot access owner dashboard
    const rep = await fetch(`${baseUrl}/api/ai-quality/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-1' },
      body: JSON.stringify({
        moduleKey: 'sharingan-ai',
        prompt: 'What is 12 * 12?',
        aiResponse: '140',
        studentCorrection: '144',
        category: 'math_error',
      }),
    });
    assert.equal(rep.status, 201);

    const ownerRes = await fetch(`${baseUrl}/api/owner/ai-quality/dashboard`, {
      headers: { 'x-shinobi-client': 'student-1' },
    });
    assert.ok([401, 403, 503].includes(ownerRes.status));
  });
});
