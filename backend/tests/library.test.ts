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

describe('KAMUI LIBRARY Phase 08 Backend Tests', () => {
  it('searches and filters verified resources by grade, board, and subject', async () => {
    const res = await fetch(
      `${baseUrl}/api/library/resources?grade=Grade%2011&board=CBSE&subject=Physics`
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      resources: { id: string; subject: string }[];
      total: number;
    };
    assert.ok(body.total >= 1);
    assert.equal(body.resources[0].subject, 'Physics');
  });

  it('blocks download (403) for portal-only resource and permits download (200) for CC-BY OER resource', async () => {
    const forbidden = await fetch(
      `${baseUrl}/api/library/resources/portal-ncert-official-g1-12/download`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ downloaded: true }) }
    );
    assert.equal(forbidden.status, 403);

    const allowed = await fetch(
      `${baseUrl}/api/library/resources/oer-physics-mechanics-g11/download`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ downloaded: true }) }
    );
    assert.equal(allowed.status, 200);
  });

  it('tracks reading progress, bookmarks, annotations, and My Library state', async () => {
    const progRes = await fetch(
      `${baseUrl}/api/library/resources/oer-physics-mechanics-g11/progress`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageNumber: 2 }),
      }
    );
    assert.equal(progRes.status, 200);

    const bmRes = await fetch(
      `${baseUrl}/api/library/resources/oer-physics-mechanics-g11/bookmarks`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageNumber: 2, label: 'Kinematics Equations' }),
      }
    );
    assert.equal(bmRes.status, 201);

    const noteRes = await fetch(
      `${baseUrl}/api/library/resources/oer-physics-mechanics-g11/annotations`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageNumber: 2,
          highlightText: 'v = v0 + a*t',
          noteText: 'Key formula for constant acceleration',
        }),
      }
    );
    assert.equal(noteRes.status, 201);

    const myLibRes = await fetch(`${baseUrl}/api/library/my-library`);
    assert.equal(myLibRes.status, 200);
    const lib = (await myLibRes.json()) as {
      recentlyRead: unknown[];
      bookmarks: unknown[];
      annotations: unknown[];
    };
    assert.ok(lib.recentlyRead.length >= 1);
    assert.ok(lib.bookmarks.length >= 1);
    assert.ok(lib.annotations.length >= 1);
  });

  it('runs AI Library Assistant grounded in resource page content', async () => {
    const statusRes = await fetch(`${baseUrl}/api/ai/status`);
    const status = (await statusRes.json()) as { configured: boolean };
    if (!status.configured) return;

    const aiRes = await fetch(
      `${baseUrl}/api/library/resources/oer-physics-mechanics-g11/ai`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'formulas',
          pageNumber: 3,
          language: 'English',
        }),
      }
    );
    assert.equal(aiRes.status, 200);
    const aiBody = (await aiRes.json()) as { reply: string; pageReferenced: number };
    assert.equal(aiBody.pageReferenced, 3);
    assert.ok(aiBody.reply.length > 20);
  });
});
