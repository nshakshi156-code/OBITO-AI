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

describe('SCHOOL CURRICULUM Phase 09 Backend Tests', () => {
  it('returns all 12 grades and all configured education boards', async () => {
    const res = await fetch(`${baseUrl}/api/curriculum/grades`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      grades: { grade: string; verificationStatus: string }[];
      boards: string[];
    };
    assert.equal(body.grades.length, 12);
    assert.equal(body.grades[0].grade, 'Grade 1');
    assert.equal(body.grades[11].grade, 'Grade 12');
    assert.ok(body.boards.includes('CBSE'));
    assert.ok(body.boards.includes('Tamil Nadu State Board'));
  });

  it('filters subjects appropriately by grade and board', async () => {
    const g3Res = await fetch(
      `${baseUrl}/api/curriculum/subjects?grade=Grade%203&board=Tamil%20Nadu%20State%20Board`
    );
    assert.equal(g3Res.status, 200);
    const g3 = (await g3Res.json()) as { subjects: { subject: string }[] };
    assert.ok(g3.subjects.some((s) => s.subject === 'Tamil'));
    assert.ok(!g3.subjects.some((s) => s.subject === 'Physics'));

    const g11Res = await fetch(
      `${baseUrl}/api/curriculum/subjects?grade=Grade%2011&board=CBSE`
    );
    const g11 = (await g11Res.json()) as { subjects: { subject: string }[] };
    assert.ok(g11.subjects.some((s) => s.subject === 'Physics'));
  });

  it('returns verified chapters/topics for Grade 10 CBSE Math and pending_verification for unimported slots', async () => {
    const verifiedRes = await fetch(
      `${baseUrl}/api/curriculum/chapters?grade=Grade%2010&board=CBSE&subject=Mathematics`
    );
    assert.equal(verifiedRes.status, 200);
    const verified = (await verifiedRes.json()) as {
      verificationStatus: string;
      chapters: { chapter: string; topics: { id: string }[] }[];
    };
    assert.equal(verified.verificationStatus, 'verified');
    assert.ok(verified.chapters.length >= 1);

    const pendingRes = await fetch(
      `${baseUrl}/api/curriculum/chapters?grade=Grade%201&board=CBSE&subject=Mathematics`
    );
    const pending = (await pendingRes.json()) as {
      verificationStatus: string;
      chapters: unknown[];
    };
    assert.equal(pending.verificationStatus, 'pending_verification');
    assert.equal(pending.chapters.length, 0);
  });

  it('persists topic completion progress', async () => {
    const toggleRes = await fetch(
      `${baseUrl}/api/curriculum/topics/cbse-g10-math-quadratics/complete`,
      { method: 'POST' }
    );
    assert.equal(toggleRes.status, 200);
    const toggled = (await toggleRes.json()) as { completed: boolean };
    assert.equal(toggled.completed, true);
  });
});
