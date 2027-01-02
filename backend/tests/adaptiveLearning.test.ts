import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import {
  computeAdaptiveDifficulty,
  masteryToStage,
  resetAdaptiveMemoryForTests,
  STAGE_LABELS,
} from '../src/services/adaptiveLearningService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  resetAdaptiveMemoryForTests();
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

describe('SHINOBI ADAPTIVE LEARNING ENGINE Tests', () => {
  it('adapts difficulty across beginner, intermediate, and advanced levels without negative labels', () => {
    assert.equal(computeAdaptiveDifficulty(20), 'foundations');
    assert.equal(computeAdaptiveDifficulty(60), 'core');
    assert.equal(computeAdaptiveDifficulty(88), 'challenge');

    assert.equal(masteryToStage(10), 'exploring');
    assert.equal(masteryToStage(35), 'building');
    assert.equal(masteryToStage(58), 'practicing');
    assert.equal(masteryToStage(74), 'proficient');
    assert.equal(masteryToStage(92), 'mastered');

    // Verify constructive labels (no negative words like "fail", "bad", "weak", "dumb")
    for (const label of Object.values(STAGE_LABELS)) {
      assert.ok(!/fail|bad|weak|dumb|stupid|poor/i.test(label), `Unexpected negative label: ${label}`);
    }
  });

  it('runs assessment, detects prerequisites, tracks mistakes, unlocks dependent topics, and honors opt-out', async () => {
    // Student A takes initial assessment: low arithmetic & quadratic
    const assessRes = await fetch(`${baseUrl}/api/adaptive-learning/assessment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'adp-alice' },
      body: JSON.stringify({
        results: [
          { topicId: 'arithmetic_ops', scorePercent: 70 },
          { topicId: 'quadratic_equations', scorePercent: 35 },
          { topicId: 'ohms_law', scorePercent: 40 },
        ],
      }),
    });
    assert.equal(assessRes.status, 201);
    const assessData = (await assessRes.json()) as {
      dailyPlan: { lessons: { topicId: string; prerequisiteHint?: string; difficulty: string }[] };
    };
    const quadLesson = assessData.dailyPlan.lessons.find((l) => l.topicId === 'quadratic_equations');
    assert.ok(quadLesson);
    assert.equal(quadLesson.difficulty, 'foundations');
    assert.ok(quadLesson.prerequisiteHint?.includes('Linear Equations'));

    // Practice attempt unlocks dependent topic at >= 75%
    const pracRes = await fetch(`${baseUrl}/api/adaptive-learning/practice-attempt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'adp-alice' },
      body: JSON.stringify({ topicId: 'arithmetic_ops', correct: true, minutesSpent: 15 }),
    });
    assert.equal(pracRes.status, 200);
    const pracData = (await pracRes.json()) as { topic: { masteryScore: number }; newlyUnlocked: string[] };
    assert.equal(pracData.topic.masteryScore, 82);
    assert.ok(pracData.newlyUnlocked.includes('linear_equations'));

    // Mistake tracking
    const missRes = await fetch(`${baseUrl}/api/adaptive-learning/practice-attempt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'adp-alice' },
      body: JSON.stringify({
        topicId: 'ohms_law',
        correct: false,
        mistakeCategory: 'unit_error',
        minutesSpent: 10,
      }),
    });
    assert.equal(missRes.status, 200);

    // Weekly summary
    const sumRes = await fetch(`${baseUrl}/api/adaptive-learning/weekly-summary`, {
      headers: { 'x-shinobi-client': 'adp-alice' },
    });
    assert.equal(sumRes.status, 200);
    const sum = (await sumRes.json()) as { weeklyMinutes: number; mistakeBreakdown: Record<string, number> };
    assert.equal(sum.weeklyMinutes, 25);
    assert.equal(sum.mistakeBreakdown.unit_error, 1);

    // Multi-account isolation: Bob has clean profile
    const bobRes = await fetch(`${baseUrl}/api/adaptive-learning/profile`, {
      headers: { 'x-shinobi-client': 'adp-bob' },
    });
    const bob = (await bobRes.json()) as { profile: { assessmentCompleted: boolean; weeklyMinutes: number } };
    assert.equal(bob.profile.assessmentCompleted, false);
    assert.equal(bob.profile.weeklyMinutes, 0);

    // Opt-out of personalized recommendations
    const optOut = await fetch(`${baseUrl}/api/adaptive-learning/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'adp-alice' },
      body: JSON.stringify({ recommendationsEnabled: false, dailyMinutes: 45 }),
    });
    assert.equal(optOut.status, 200);

    const planRes = await fetch(`${baseUrl}/api/adaptive-learning/daily-plan`, {
      headers: { 'x-shinobi-client': 'adp-alice' },
    });
    const plan = (await planRes.json()) as { recommendationsEnabled: boolean; lessons: unknown[] };
    assert.equal(plan.recommendationsEnabled, false);
    assert.equal(plan.lessons.length, 0);
  });
});
