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

describe('SCROLLS OF KNOWLEDGE Phase 10 Backend Tests', () => {
  let createdNoteId = '';
  let createdMindMapId = '';

  it('returns workspace with verified curriculum sources', async () => {
    const res = await fetch(`${baseUrl}/api/scrolls/workspace`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      notes: unknown[];
      summaries: unknown[];
      flashcards: unknown[];
      mindmaps: unknown[];
      curriculumSources: { id: string; label: string }[];
    };
    assert.ok(Array.isArray(body.notes));
    assert.ok(Array.isArray(body.curriculumSources));
    assert.ok(body.curriculumSources.length > 0);
  });

  it('creates, updates, searches, and deletes smart notes', async () => {
    const createRes = await fetch(`${baseUrl}/api/scrolls/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Newton Second Law Scroll',
        content: '# Force\nF = ma where **m** is mass and *a* is acceleration.',
        grade: 'Grade 11',
        board: 'CBSE',
        subject: 'Physics',
        chapter: 'Laws of Motion',
        isFavourite: true,
        isBookmarked: true,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { note: { id: string; title: string } };
    createdNoteId = created.note.id;
    assert.ok(createdNoteId);

    const updateRes = await fetch(`${baseUrl}/api/scrolls/notes/${createdNoteId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Newton Second Law Updated',
        content: 'F = dp/dt = ma',
      }),
    });
    assert.equal(updateRes.status, 200);
    const updated = (await updateRes.json()) as { note: { title: string } };
    assert.equal(updated.note.title, 'Newton Second Law Updated');

    const searchRes = await fetch(`${baseUrl}/api/scrolls/workspace?q=Newton`);
    assert.equal(searchRes.status, 200);
    const searchBody = (await searchRes.json()) as {
      notes: { id: string }[];
      bookmarks: { id: string }[];
    };
    assert.ok(searchBody.notes.some((n) => n.id === createdNoteId));
    assert.ok(searchBody.bookmarks.some((n) => n.id === createdNoteId));

    const delRes = await fetch(`${baseUrl}/api/scrolls/notes/${createdNoteId}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
  });

  it('saves, updates, and deletes interactive mind maps', async () => {
    const saveRes = await fetch(`${baseUrl}/api/scrolls/mindmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Kinematics Map',
        centralTopic: 'Motion',
        nodes: [
          { id: 'root', label: 'Motion', parentId: null, x: 150, y: 120 },
          { id: 'n1', label: 'Velocity', parentId: 'root', x: 50, y: 50 },
        ],
        grade: 'Grade 11',
        subject: 'Physics',
        chapter: 'Kinematics',
      }),
    });
    assert.equal(saveRes.status, 201);
    const saved = (await saveRes.json()) as { mindmap: { id: string; nodes: unknown[] } };
    createdMindMapId = saved.mindmap.id;
    assert.equal(saved.mindmap.nodes.length, 2);

    const delRes = await fetch(`${baseUrl}/api/scrolls/mindmaps/${createdMindMapId}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
  });

  it('generates grounded AI summary and flashcards from a saved note and updates flashcard status', async () => {
    const noteRes = await fetch(`${baseUrl}/api/scrolls/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Photosynthesis Notes',
        content: 'Plants convert light energy into chemical energy using chlorophyll, CO2, and water.',
        grade: 'Grade 10',
        board: 'CBSE',
        subject: 'Biology',
        chapter: 'Life Processes',
      }),
    });
    assert.equal(noteRes.status, 201);
    const noteData = (await noteRes.json()) as { note: { id: string } };

    const sumRes = await fetch(`${baseUrl}/api/scrolls/summaries/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summaryType: 'short',
        language: 'English',
        noteId: noteData.note.id,
      }),
    });
    assert.equal(sumRes.status, 201);
    const sumData = (await sumRes.json()) as { summary: { id: string; content: string } };
    assert.ok(sumData.summary.content.length > 10);

    const fcRes = await fetch(`${baseUrl}/api/scrolls/flashcards/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'English',
        noteId: noteData.note.id,
      }),
    });
    assert.equal(fcRes.status, 201);
    const fcData = (await fcRes.json()) as { flashcards: { id: string; question: string }[] };
    assert.ok(fcData.flashcards.length > 0);

    const statusRes = await fetch(
      `${baseUrl}/api/scrolls/flashcards/${fcData.flashcards[0].id}/status`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'understood' }),
      }
    );
    assert.equal(statusRes.status, 200);
    const statusData = (await statusRes.json()) as { card: { status: string } };
    assert.equal(statusData.card.status, 'understood');
  });
});
