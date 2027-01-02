import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import {
  computeNextSm2Review,
  daysUntilExam,
  resetSmartRevisionMemoryForTests,
} from '../src/services/smartRevisionService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  resetSmartRevisionMemoryForTests();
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

describe('SHINOBI SMART REVISION & EXAM ENGINE Tests', () => {
  it('computes SM-2 spaced repetition intervals and exam countdowns accurately', () => {
    const now = new Date('2027-01-02T00:00:00Z');
    const r1 = computeNextSm2Review({ repetitions: 0, intervalDays: 1, easeFactor: 2.5 }, 4, now);
    assert.equal(r1.repetitions, 1);
    assert.equal(r1.intervalDays, 1);

    const r2 = computeNextSm2Review(r1, 5, now);
    assert.equal(r2.repetitions, 2);
    assert.equal(r2.intervalDays, 6);

    const lapse = computeNextSm2Review(r2, 2, now);
    assert.equal(lapse.repetitions, 0);
    assert.equal(lapse.intervalDays, 1);

    assert.equal(daysUntilExam('2027-01-12T00:00:00Z', now), 10);
  });

  it('supports exam plans, syllabus tracking, flashcards, mistake notebook, duplicate prevention, non-fabricated PYQ labels, and mock scoring', async () => {
    const examDate = new Date(Date.now() + 14 * 86_400_000).toISOString();
    const planRes = await fetch(`${baseUrl}/api/smart-revision/exams`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'rev-alice' },
      body: JSON.stringify({
        title: 'Class 10 Board Physics',
        category: 'board',
        examDateIso: examDate,
        targetSubjects: ['Physics'],
        chapters: [
          { subject: 'Physics', title: 'Light: Reflection & Refraction' },
          { subject: 'Physics', title: 'Electricity' },
        ],
      }),
    });
    assert.equal(planRes.status, 201);
    const { plan, daysRemaining } = (await planRes.json()) as {
      plan: { id: string; chapters: { id: string }[] };
      daysRemaining: number;
    };
    assert.ok(daysRemaining >= 13 && daysRemaining <= 15);

    // Update chapter completion -> 50%
    const chRes = await fetch(`${baseUrl}/api/smart-revision/exams/${plan.id}/chapters/${plan.chapters[0].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'rev-alice' },
      body: JSON.stringify({ completed: true, confidencePercent: 85 }),
    });
    assert.equal(chRes.status, 200);
    const chData = (await chRes.json()) as { completionPercent: number };
    assert.equal(chData.completionPercent, 50);

    // Flashcard create & SM-2 review
    const fcRes = await fetch(`${baseUrl}/api/smart-revision/flashcards`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'rev-alice' },
      body: JSON.stringify({
        subject: 'Physics',
        chapter: 'Electricity',
        front: 'State Ohm’s Law',
        back: 'V = I × R at constant temperature.',
      }),
    });
    assert.equal(fcRes.status, 201);
    const { card } = (await fcRes.json()) as { card: { id: string } };
    const revRes = await fetch(`${baseUrl}/api/smart-revision/flashcards/${card.id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'rev-alice' },
      body: JSON.stringify({ quality: 5 }),
    });
    assert.equal(revRes.status, 200);

    // Mistake notebook
    const mRes = await fetch(`${baseUrl}/api/smart-revision/mistakes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'rev-alice' },
      body: JSON.stringify({
        subject: 'Physics',
        chapter: 'Electricity',
        question: 'Unit of electrical resistance?',
        studentAnswer: 'Watt',
        correctAnswer: 'Ohm',
        explanation: 'Resistance is measured in Ohms (Ω).',
      }),
    });
    assert.equal(mRes.status, 201);

    // Validate practice questions: reject duplicate & label non-PYQ honestly
    const qRes = await fetch(`${baseUrl}/api/smart-revision/practice/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'rev-alice' },
      body: JSON.stringify({
        questions: [
          {
            subject: 'Physics',
            chapter: 'Electricity',
            difficulty: 'easy',
            question: 'What is the SI unit of resistance?',
            options: ['Ohm', 'Volt', 'Ampere', 'Joule'],
            correctIndex: 0,
            explanation: 'Resistance is measured in Ohms.',
          },
          {
            subject: 'Physics',
            chapter: 'Electricity',
            difficulty: 'easy',
            question: 'What is the SI unit of resistance?',
            options: ['Ohm', 'Volt', 'Ampere', 'Joule'],
            correctIndex: 0,
            explanation: 'Duplicate should be skipped.',
          },
        ],
      }),
    });
    assert.equal(qRes.status, 200);
    const qData = (await qRes.json()) as {
      accepted: { isLicensedPyq: boolean; sourceLabel: string }[];
      rejected: unknown[];
    };
    assert.equal(qData.accepted.length, 1);
    assert.equal(qData.rejected.length, 1);
    assert.equal(qData.accepted[0].isLicensedPyq, false);
    assert.ok(qData.accepted[0].sourceLabel.includes('not an official exam paper'));

    // Timed mock attempt + timetable summary
    const mockRes = await fetch(`${baseUrl}/api/smart-revision/mock-attempt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'rev-alice' },
      body: JSON.stringify({
        examTitle: 'Class 10 Board Physics Mock 1',
        totalQuestions: 20,
        correctCount: 16,
        durationSeconds: 1800,
      }),
    });
    assert.equal(mockRes.status, 201);

    const ttRes = await fetch(`${baseUrl}/api/smart-revision/timetable`, {
      headers: { 'x-shinobi-client': 'rev-alice' },
    });
    assert.equal(ttRes.status, 200);
    const tt = (await ttRes.json()) as {
      averageMockScore: number;
      mistakeNotebookCount: number;
      priorityChapters: unknown[];
    };
    assert.equal(tt.averageMockScore, 80);
    assert.equal(tt.mistakeNotebookCount, 1);
    assert.equal(tt.priorityChapters.length, 1);
  });
});
