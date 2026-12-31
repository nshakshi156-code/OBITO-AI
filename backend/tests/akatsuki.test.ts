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

describe('AKATSUKI COMMUNITY Phase 20 Backend Tests', () => {
  it('returns 10 discussion rooms, pseudonymous alias, and opt-in privacy by default', async () => {
    const res = await fetch(`${baseUrl}/api/akatsuki/workspace`, {
      headers: { 'x-shinobi-client': 'student-a' },
    });
    assert.equal(res.status, 200);
    const ws = (await res.json()) as {
      profile: { pseudonymousAlias: string; optedIn: boolean };
      rooms: unknown[];
      posts: unknown[];
      rules: string[];
    };
    assert.equal(ws.rooms.length, 10);
    assert.ok(ws.profile.pseudonymousAlias.startsWith('Shinobi-'));
    assert.equal(ws.profile.optedIn, false);
    assert.equal(ws.posts.length, 0);
    assert.ok(ws.rules.length >= 3);
  });

  it('creates, edits, saves, reacts, comments, and enforces author-only deletion and PII/image safety', async () => {
    // Reject PII in post
    const piiRes = await fetch(`${baseUrl}/api/akatsuki/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-a' },
      body: JSON.stringify({
        roomId: 'math-academy',
        postType: 'question',
        title: 'Call me for help',
        content: 'Reach me at test@example.com for answers.',
      }),
    });
    assert.equal(piiRes.status, 400);

    // Reject unsafe image URL
    const imgRes = await fetch(`${baseUrl}/api/akatsuki/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-a' },
      body: JSON.stringify({
        roomId: 'math-academy',
        postType: 'diagram',
        title: 'Bad image',
        content: 'Testing unsafe scheme.',
        imageUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(imgRes.status, 400);

    // Create valid post
    const createRes = await fetch(`${baseUrl}/api/akatsuki/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-a' },
      body: JSON.stringify({
        roomId: 'physics-academy',
        postType: 'explanation',
        title: 'Newton Third Law Action-Reaction Pairs',
        content: 'Action and reaction act on two different bodies simultaneously.',
        tags: ['newton', 'mechanics'],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { post: { id: string; authorAlias: string } };

    // Student B cannot edit Student A post
    const forbiddenEdit = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-b' },
      body: JSON.stringify({ title: 'Hijacked title' }),
    });
    assert.equal(forbiddenEdit.status, 403);

    // Student A edits post
    const editRes = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-a' },
      body: JSON.stringify({ title: 'Newton Third Law Explained Clearly' }),
    });
    assert.equal(editRes.status, 200);

    // Student B reacts and comments (triggers notification for Student A)
    const reactRes = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-b' },
      body: JSON.stringify({ reactionType: 'helpful' }),
    });
    assert.equal(reactRes.status, 200);

    const commentRes = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-b' },
      body: JSON.stringify({ content: 'Great distinction about different bodies!' }),
    });
    assert.equal(commentRes.status, 201);

    // Student A saves and searches
    const saveRes = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}/save`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'student-a' },
    });
    assert.equal(saveRes.status, 200);

    const searchRes = await fetch(`${baseUrl}/api/akatsuki/workspace?query=Newton`, {
      headers: { 'x-shinobi-client': 'student-a' },
    });
    const searchWs = (await searchRes.json()) as {
      posts: { id: string; isSaved: boolean; comments: unknown[] }[];
      notifications: { id: string }[];
    };
    assert.equal(searchWs.posts.length, 1);
    assert.equal(searchWs.posts[0].isSaved, true);
    assert.equal(searchWs.posts[0].comments.length, 1);
    assert.ok(searchWs.notifications.length >= 1);

    // Student A deletes own post
    const delRes = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}`, {
      method: 'DELETE',
      headers: { 'x-shinobi-client': 'student-a' },
    });
    assert.equal(delRes.status, 200);
  });

  it('supports project showcase, study groups, reporting, blocking, and moderation audit', async () => {
    // Project showcase
    const projRes = await fetch(`${baseUrl}/api/akatsuki/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-b' },
      body: JSON.stringify({
        title: 'PID Line Follower Simulation',
        description: 'Simulated a 3-sensor robot line follower in the Training Ground.',
        category: 'robotics',
        technologies: ['TypeScript', 'PID'],
        learningObjectives: 'Tune Kp and Kd gains for smooth turns.',
      }),
    });
    assert.equal(projRes.status, 201);
    const projBody = (await projRes.json()) as { project: { id: string; authorAlias: string } };

    // Study group permissions
    const grpRes = await fetch(`${baseUrl}/api/akatsuki/groups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'teacher-1' },
      body: JSON.stringify({
        name: 'Optics Mastery Circle',
        roomId: 'physics-academy',
        missionTitle: 'Solve 5 Ray Optics Derivations',
      }),
    });
    assert.equal(grpRes.status, 201);
    const grpBody = (await grpRes.json()) as { group: { id: string } };

    // Non-member cannot advance mission
    const blockedProg = await fetch(`${baseUrl}/api/akatsuki/groups/${grpBody.group.id}/progress`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'student-a' },
    });
    assert.equal(blockedProg.status, 403);

    // Join then advance
    await fetch(`${baseUrl}/api/akatsuki/groups/${grpBody.group.id}/join`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'student-a' },
    });
    const okProg = await fetch(`${baseUrl}/api/akatsuki/groups/${grpBody.group.id}/progress`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'student-a' },
    });
    assert.equal(okProg.status, 200);

    // Report and moderate project
    const repRes = await fetch(`${baseUrl}/api/akatsuki/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-a' },
      body: JSON.stringify({
        targetType: 'project',
        targetId: projBody.project.id,
        reason: 'Needs clearer sensor schematic description',
      }),
    });
    assert.equal(repRes.status, 201);
    const repBody = (await repRes.json()) as { report: { id: string } };

    const modRes = await fetch(`${baseUrl}/api/akatsuki/reports/${repBody.report.id}/moderate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'teacher-1' },
      body: JSON.stringify({ decision: 'removed', note: 'Removed pending revision' }),
    });
    assert.equal(modRes.status, 200);

    // Block user alias
    const blkRes = await fetch(`${baseUrl}/api/akatsuki/block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'student-a' },
      body: JSON.stringify({ alias: projBody.project.authorAlias, block: true }),
    });
    assert.equal(blkRes.status, 200);

    const wsAfter = (await (
      await fetch(`${baseUrl}/api/akatsuki/workspace`, {
        headers: { 'x-shinobi-client': 'student-a' },
      })
    ).json()) as { projects: unknown[]; auditLog: unknown[] };
    assert.equal(wsAfter.projects.length, 0);
    assert.ok(wsAfter.auditLog.length >= 1);
  });
});
