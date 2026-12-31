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

describe('HOKAGE EXAM HALL Phase 13 Backend Tests', () => {
  it('returns all 5 exam categories, verified exams, and open PYQ bank', async () => {
    const res = await fetch(`${baseUrl}/api/hokage/workspace`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      categories: string[];
      exams: { id: string; officialWebsite: string; lastVerifiedDate: string }[];
      pyqBank: { id: string; licence: string }[];
    };
    assert.equal(body.categories.length, 5);
    assert.ok(body.exams.length >= 10);
    assert.ok(body.exams.every((e) => e.officialWebsite.startsWith('https://') && e.lastVerifiedDate));
    assert.ok(body.pyqBank.length >= 4);
  });

  it('toggles multiple target exams, saves exam dates, and tracks syllabus progress', async () => {
    const addRes = await fetch(`${baseUrl}/api/hokage/target-exams/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ examId: 'neet-ug' }),
    });
    assert.equal(addRes.status, 200);
    const added = (await addRes.json()) as { targetExamIds: string[] };
    assert.ok(added.targetExamIds.includes('neet-ug'));

    const dateRes = await fetch(`${baseUrl}/api/hokage/target-exams/date`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ examId: 'jee-main', examDate: '2027-01-24' }),
    });
    assert.equal(dateRes.status, 200);

    const topicRes = await fetch(`${baseUrl}/api/hokage/syllabus/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topicId: 'jee-math-quad' }),
    });
    assert.equal(topicRes.status, 200);

    const ws = (await (await fetch(`${baseUrl}/api/hokage/workspace`)).json()) as {
      examTracker: { examId: string; daysRemaining: number | null }[];
      syllabusProgressByExam: Record<string, { completed: number }>;
    };
    const jee = ws.examTracker.find((t) => t.examId === 'jee-main');
    assert.ok(jee && jee.daysRemaining !== null && jee.daysRemaining > 0);
    assert.equal(ws.syllabusProgressByExam['jee-main'].completed, 1);
  });

  it('launches an Infinite Tsukuyomi mock test from Hokage Exam Hall', async () => {
    const res = await fetch(`${baseUrl}/api/hokage/mock-tests/launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examId: 'jee-main',
        testType: 'subject',
        subject: 'Mathematics',
      }),
    });
    assert.equal(res.status, 201);
    const body = (await res.json()) as {
      test: { id: string; title: string };
      questions: unknown[];
    };
    assert.ok(body.test.id);
    assert.ok(body.questions.length > 0);
  });

  it('generates a personalized AI preparation roadmap and responds as AI Exam Coach', async () => {
    const rmRes = await fetch(`${baseUrl}/api/hokage/roadmaps/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examId: 'jee-main',
        grade: 'Grade 12',
        availableHoursPerWeek: 16,
        targetDate: '2027-01-24',
      }),
    });
    assert.equal(rmRes.status, 201);
    const rmBody = (await rmRes.json()) as {
      roadmap: { id: string; tasks: { title: string }[] };
    };
    assert.ok(rmBody.roadmap.id);
    assert.ok(rmBody.roadmap.tasks.length > 0);

    const coachRes = await fetch(`${baseUrl}/api/hokage/coach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examId: 'jee-main',
        coachMode: 'weak_chapters',
        customQuestion: 'How should I revise Quadratic Equations efficiently?',
      }),
    });
    assert.equal(coachRes.status, 200);
    const coachBody = (await coachRes.json()) as { response: string };
    assert.ok(coachBody.response.length > 20);
  });
});
