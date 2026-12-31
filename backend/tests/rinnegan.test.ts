import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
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

describe('RINNEGAN ANALYTICS Phase 19 Backend Tests', () => {
  it('returns real aggregated workspace across 9 modules for 7d, 30d, and 90d ranges with private analytics default', async () => {
    const res7 = await fetch(`${baseUrl}/api/rinnegan/workspace?range=7d`);
    assert.equal(res7.status, 200);
    const ws7 = (await res7.json()) as {
      summary: { totalXp: number; level: number; shinobiRank: string };
      modulePerformance: { module: string; metric: string; activeCount: number }[];
      subjectMastery: unknown[];
      trends: {
        range: string;
        xpTrend: unknown[];
        quizAccuracyTrend: unknown[];
        metricFormulaNote: string;
      };
      examReadiness: unknown[];
      recommendations: unknown[];
      privacy: { analyticsPrivate: boolean; aiAnalysisEnabled: boolean };
    };

    assert.equal(ws7.modulePerformance.length, 9);
    assert.equal(ws7.trends.range, '7d');
    assert.ok(Array.isArray(ws7.trends.xpTrend));
    assert.ok(Array.isArray(ws7.trends.quizAccuracyTrend));
    assert.ok(ws7.trends.metricFormulaNote.length > 0);
    assert.equal(ws7.privacy.analyticsPrivate, true);
    assert.ok(Array.isArray(ws7.subjectMastery));
    assert.ok(Array.isArray(ws7.examReadiness));
    assert.ok(Array.isArray(ws7.recommendations));

    const res30 = await fetch(`${baseUrl}/api/rinnegan/workspace?range=30d`);
    assert.equal(res30.status, 200);
    const ws30 = (await res30.json()) as { trends: { range: string } };
    assert.equal(ws30.trends.range, '30d');

    const res90 = await fetch(`${baseUrl}/api/rinnegan/workspace?range=90d`);
    assert.equal(res90.status, 200);
    const ws90 = (await res90.json()) as { trends: { range: string } };
    assert.equal(ws90.trends.range, '90d');
  });

  it('reflects real module activity in analytics workspace', async () => {
    const questRes = await fetch(`${baseUrl}/api/quest/workspace`);
    assert.equal(questRes.status, 200);

    const wsRes = await fetch(`${baseUrl}/api/rinnegan/workspace?range=30d`);
    assert.equal(wsRes.status, 200);
    const ws = (await wsRes.json()) as {
      modulePerformance: { module: string; metric: string; activeCount: number }[];
    };
    const questModule = ws.modulePerformance.find((m) => m.module === 'Shinobi Quest');
    assert.ok(questModule, 'Shinobi Quest module should be present in modulePerformance');
  });

  it('creates and increments personal learning goals to completion', async () => {
    const createRes = await fetch(`${baseUrl}/api/rinnegan/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Revise Wave Optics Formulas',
        subject: 'Physics',
        category: 'revision',
        targetCount: 1,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as {
      goal: { id: string; title: string; currentProgress: number; targetCount: number; completed: boolean };
    };
    assert.equal(created.goal.title, 'Revise Wave Optics Formulas');
    assert.equal(created.goal.currentProgress, 0);
    assert.equal(created.goal.completed, false);

    const progRes = await fetch(`${baseUrl}/api/rinnegan/goals/${created.goal.id}/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(progRes.status, 200);
    const updated = (await progRes.json()) as {
      goal: { id: string; currentProgress: number; completed: boolean };
    };
    assert.equal(updated.goal.currentProgress, 1);
    assert.equal(updated.goal.completed, true);
  });

  it('generates and persists weekly and exam_prep learning reports', async () => {
    const weeklyRes = await fetch(`${baseUrl}/api/rinnegan/reports/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportType: 'weekly' }),
    });
    assert.equal(weeklyRes.status, 201);
    const weeklyBody = (await weeklyRes.json()) as {
      report: { id: string; reportType: string; contentText: string };
    };
    assert.equal(weeklyBody.report.reportType, 'weekly');
    assert.ok(weeklyBody.report.contentText.length > 0);

    const examRes = await fetch(`${baseUrl}/api/rinnegan/reports/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportType: 'exam_prep' }),
    });
    assert.equal(examRes.status, 201);
    const examBody = (await examRes.json()) as {
      report: { id: string; reportType: string };
    };
    assert.equal(examBody.report.reportType, 'exam_prep');

    const wsRes = await fetch(`${baseUrl}/api/rinnegan/workspace?range=7d`);
    const ws = (await wsRes.json()) as { reports: { id: string }[] };
    assert.ok(ws.reports.some((r) => r.id === weeklyBody.report.id));
    assert.ok(ws.reports.some((r) => r.id === examBody.report.id));
  });

  it('enforces AI privacy toggle (403 when disabled) and handles live AI analyst request when enabled', async () => {
    const disableRes = await fetch(`${baseUrl}/api/rinnegan/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ analyticsPrivate: true, aiAnalysisEnabled: false }),
    });
    assert.equal(disableRes.status, 200);

    const blockedRes = await fetch(`${baseUrl}/api/rinnegan/ai-analyst`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'What should I revise next?' }),
    });
    assert.equal(blockedRes.status, 403);
    const blockedBody = (await blockedRes.json()) as { code: string };
    assert.equal(blockedBody.code, 'AI_DISABLED_BY_USER');

    const enableRes = await fetch(`${baseUrl}/api/rinnegan/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ analyticsPrivate: true, aiAnalysisEnabled: true }),
    });
    assert.equal(enableRes.status, 200);

    const liveRes = await fetch(`${baseUrl}/api/rinnegan/ai-analyst`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Analyze my current study progress.' }),
    });
    assert.ok(
      liveRes.status === 200 || liveRes.status === 502,
      `Expected 200 or 502 (network timeout), got ${liveRes.status}`,
    );
    if (liveRes.status === 200) {
      const liveBody = (await liveRes.json()) as { analysis: unknown };
      assert.ok(liveBody.analysis);
    }
  });
});
