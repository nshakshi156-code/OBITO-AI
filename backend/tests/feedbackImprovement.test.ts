import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import {
  classifyFeedbackSeverity,
  resetFeedbackMemoryForTests,
} from '../src/services/feedbackImprovementService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  resetFeedbackMemoryForTests();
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

describe('STUDENT FEEDBACK & CONTINUOUS IMPROVEMENT Tests', () => {
  it('classifies bug/security/AI severity and enforces owner approval gates', () => {
    const sec = classifyFeedbackSeverity('bug', 'Possible login token leak in storage');
    assert.equal(sec.severity, 'critical');
    assert.equal(sec.requiresOwnerApproval, true);

    const crash = classifyFeedbackSeverity('bug', 'App shows blank screen on open');
    assert.equal(crash.severity, 'high');
    assert.equal(crash.requiresOwnerApproval, true);

    const aiErr = classifyFeedbackSeverity('incorrect_ai_answer', 'Wrong physics answer');
    assert.equal(aiErr.severity, 'high');
    assert.equal(aiErr.requiresOwnerApproval, true);

    const feat = classifyFeedbackSeverity('feature_request', 'Add dark emerald accent');
    assert.equal(feat.severity, 'low');
    assert.equal(feat.requiresOwnerApproval, false);
  });

  it('redacts student PII, isolates feedback per account, and blocks students from owner dashboard', async () => {
    // Submit feedback containing email & phone -> must be redacted
    const s1 = await fetch(`${baseUrl}/api/feedback/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'fb-alice' },
      body: JSON.stringify({
        category: 'bug',
        moduleKey: 'sharingan-ai',
        title: 'Blank screen crash',
        description: 'App freezes when opening. Reach me at alice@example.com or 9876543210.',
      }),
    });
    assert.equal(s1.status, 201);
    const s1Data = (await s1.json()) as { feedback: { severity: string } };
    assert.equal(s1Data.feedback.severity, 'high');

    // Alice's feedback list contains redacted description and NO raw reporter hash
    const mine = await fetch(`${baseUrl}/api/feedback/mine`, {
      headers: { 'x-shinobi-client': 'fb-alice' },
    });
    assert.equal(mine.status, 200);
    const mineData = (await mine.json()) as { items: { description: string; anonReporterHash?: string }[] };
    assert.equal(mineData.items.length, 1);
    assert.ok(!mineData.items[0].description.includes('alice@example.com'));
    assert.ok(!mineData.items[0].description.includes('9876543210'));
    assert.ok(mineData.items[0].description.includes('[redacted-email]'));
    assert.equal(mineData.items[0].anonReporterHash, undefined);

    // Bob cannot see Alice's feedback
    const bobMine = await fetch(`${baseUrl}/api/feedback/mine`, {
      headers: { 'x-shinobi-client': 'fb-bob' },
    });
    const bobData = (await bobMine.json()) as { items: unknown[] };
    assert.equal(bobData.items.length, 0);

    // Explanation rating + feature request
    const r1 = await fetch(`${baseUrl}/api/feedback/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'fb-bob' },
      body: JSON.stringify({
        category: 'explanation_rating',
        moduleKey: 'kamui-library',
        title: 'Helpful optics explanation',
        description: 'Very clear diagram and steps.',
        rating: 5,
      }),
    });
    assert.equal(r1.status, 201);

    // Students MUST be blocked from private owner dashboard (401/403/503)
    const ownerRes = await fetch(`${baseUrl}/api/owner/continuous-improvement/dashboard`, {
      headers: { 'x-shinobi-client': 'fb-alice' },
    });
    assert.ok([401, 403, 503].includes(ownerRes.status));
  });
});
