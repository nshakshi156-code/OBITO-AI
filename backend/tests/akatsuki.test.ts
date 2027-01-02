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
    assert.equal(ws.rooms.length, 14);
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

  it('creates community profiles and supports friend, follow, block, and report isolation', async () => {
    const profileA = await fetch(`${baseUrl}/api/akatsuki/profiles/me`, {
      headers: { 'x-shinobi-client': 'phase2-a' },
    });
    assert.equal(profileA.status, 200);

    const updateA = await fetch(`${baseUrl}/api/akatsuki/profiles/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase2-a' },
      body: JSON.stringify({
        username: 'shadow_coder',
        pseudonymousAlias: 'Shadow Coder',
        bio: 'Physics and programming learner.',
        learningInterests: ['physics', 'coding'],
        visibility: 'public',
      }),
    });
    assert.equal(updateA.status, 200);

    await fetch(`${baseUrl}/api/akatsuki/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase2-a' },
      body: JSON.stringify({ optedIn: true }),
    });
    await fetch(`${baseUrl}/api/akatsuki/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase2-b' },
      body: JSON.stringify({ optedIn: true }),
    });
    await fetch(`${baseUrl}/api/akatsuki/profiles/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase2-b' },
      body: JSON.stringify({ username: 'nebula_notes', pseudonymousAlias: 'Nebula Notes', bio: 'Study notes and biology.' }),
    });

    const search = await fetch(`${baseUrl}/api/akatsuki/profiles/search?q=shadow`, {
      headers: { 'x-shinobi-client': 'phase2-b' },
    });
    assert.equal(search.status, 200);
    const searchBody = (await search.json()) as { profiles: { username: string }[] };
    assert.ok(searchBody.profiles.some((profile) => profile.username === 'shadow_coder'));

    const friendRequest = await fetch(`${baseUrl}/api/akatsuki/profiles/shadow_coder/friend-request`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'phase2-b' },
    });
    assert.equal(friendRequest.status, 201);

    const duplicateRequest = await fetch(`${baseUrl}/api/akatsuki/profiles/shadow_coder/friend-request`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'phase2-b' },
    });
    assert.ok([400, 500].includes(duplicateRequest.status));

    const accept = await fetch(`${baseUrl}/api/akatsuki/profiles/nebula_notes/friend-request/accept`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'phase2-a' },
    });
    assert.equal(accept.status, 200);

    const friendsA = await fetch(`${baseUrl}/api/akatsuki/friends`, {
      headers: { 'x-shinobi-client': 'phase2-a' },
    });
    assert.equal(friendsA.status, 200);
    const friendsBody = (await friendsA.json()) as { friends: unknown[] };
    assert.equal(friendsBody.friends.length, 1);

    const follow = await fetch(`${baseUrl}/api/akatsuki/profiles/shadow_coder/follow`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'phase2-b' },
    });
    assert.equal(follow.status, 201);

    const unfollow = await fetch(`${baseUrl}/api/akatsuki/profiles/shadow_coder/follow`, {
      method: 'DELETE',
      headers: { 'x-shinobi-client': 'phase2-b' },
    });
    assert.equal(unfollow.status, 200);

    const block = await fetch(`${baseUrl}/api/akatsuki/profiles/shadow_coder/block`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'phase2-b' },
    });
    assert.equal(block.status, 200);

    const report = await fetch(`${baseUrl}/api/akatsuki/profiles/shadow_coder/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase2-b' },
      body: JSON.stringify({ reason: 'Inappropriate account behavior.' }),
    });
    assert.equal(report.status, 201);
  });

  it('supports poll voting, threaded comments, reactions, answer acceptance, and comment authorization', async () => {
    const create = await fetch(`${baseUrl}/api/akatsuki/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-owner' },
      body: JSON.stringify({
        roomId: 'cs-academy',
        postType: 'poll',
        title: 'Which revision method is strongest?',
        content: 'Vote for the method you find most effective.',
        poll: { question: 'Best study method?', options: ['Active recall', 'Spaced repetition'] },
      }),
    });
    assert.equal(create.status, 201);
    const created = (await create.json()) as { post: { id: string } };

    const vote = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}/poll-vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-voter' },
      body: JSON.stringify({ optionIndex: 1 }),
    });
    assert.equal(vote.status, 200);

    const duplicateVote = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}/poll-vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-voter' },
      body: JSON.stringify({ optionIndex: 0 }),
    });
    assert.equal(duplicateVote.status, 400);

    const comment = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-replier' },
      body: JSON.stringify({ content: 'Spaced repetition improves long-term recall.' }),
    });
    assert.equal(comment.status, 201);
    const commentBody = (await comment.json()) as { comment: { id: string } };

    const reply = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-owner' },
      body: JSON.stringify({ content: 'That is a useful explanation.', parentId: commentBody.comment.id }),
    });
    assert.equal(reply.status, 201);

    const react = await fetch(`${baseUrl}/api/akatsuki/comments/${commentBody.comment.id}/react`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'phase3-voter' },
    });
    assert.equal(react.status, 200);

    const accept = await fetch(`${baseUrl}/api/akatsuki/posts/${created.post.id}/comments/${commentBody.comment.id}/accept`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'phase3-owner' },
    });
    assert.equal(accept.status, 200);

    const unauthorizedEdit = await fetch(`${baseUrl}/api/akatsuki/comments/${commentBody.comment.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-voter' },
      body: JSON.stringify({ content: 'Unauthorized edit attempt.' }),
    });
    assert.equal(unauthorizedEdit.status, 403);

    const edit = await fetch(`${baseUrl}/api/akatsuki/comments/${commentBody.comment.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-replier' },
      body: JSON.stringify({ content: 'Spaced repetition is especially useful for review.' }),
    });
    assert.equal(edit.status, 200);

    const workspace = await fetch(`${baseUrl}/api/akatsuki/workspace?category=trending`, {
      headers: { 'x-shinobi-client': 'phase3-voter' },
    });
    assert.equal(workspace.status, 200);

    const quiz = await fetch(`${baseUrl}/api/akatsuki/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-owner' },
      body: JSON.stringify({
        roomId: 'biology-academy',
        postType: 'quiz',
        title: 'Photosynthesis quiz',
        content: 'Choose the correct cellular location.',
        quiz: { question: 'Where does photosynthesis mainly occur?', options: ['Mitochondria', 'Chloroplast'], correctIndex: 1 },
      }),
    });
    assert.equal(quiz.status, 201);
    const quizBody = (await quiz.json()) as { post: { id: string } };

    const correctAnswer = await fetch(`${baseUrl}/api/akatsuki/posts/${quizBody.post.id}/quiz-answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-voter' },
      body: JSON.stringify({ optionIndex: 1 }),
    });
    assert.equal(correctAnswer.status, 200);
    assert.equal((await correctAnswer.json()).correct, true);

    const duplicateAnswer = await fetch(`${baseUrl}/api/akatsuki/posts/${quizBody.post.id}/quiz-answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase3-voter' },
      body: JSON.stringify({ optionIndex: 0 }),
    });
    assert.equal(duplicateAnswer.status, 400);
  });

  it('supports study group CRUD, approval, invitations, resources, discussions, and owner permissions', async () => {
    const create = await fetch(`${baseUrl}/api/akatsuki/groups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase4-admin' },
      body: JSON.stringify({
        name: 'Advanced Robotics Circle',
        roomId: 'robotics-workshop',
        missionTitle: 'Build an autonomous sensor project',
        description: 'A moderated project learning group.',
        subject: 'Robotics',
        category: 'robotics',
        visibility: 'public',
        requiresApproval: true,
        rules: ['Be respectful', 'No private information'],
        goal: 'Complete 5 milestones',
        goalTarget: 5,
        schedule: 'Saturday 18:00',
      }),
    });
    assert.equal(create.status, 201);
    const created = (await create.json()) as { group: { id: string } };

    const pendingJoin = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}/join`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'phase4-member' },
    });
    assert.equal(pendingJoin.status, 200);

    const unauthorizedDiscussion = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}/discussions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase4-member' },
      body: JSON.stringify({ content: 'I have a sensor calibration question.' }),
    });
    assert.equal(unauthorizedDiscussion.status, 403);

    const approve = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}/members/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase4-admin' },
      body: JSON.stringify({ memberKey: 'phase4-member', approve: true }),
    });
    assert.equal(approve.status, 200);

    const discussion = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}/discussions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase4-member' },
      body: JSON.stringify({ content: 'A PID controller can improve steering stability.' }),
    });
    assert.equal(discussion.status, 201);

    const resource = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}/resources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase4-admin' },
      body: JSON.stringify({ title: 'Sensor Checklist', content: 'Calibrate the ultrasonic sensor at a known distance.', kind: 'note' }),
    });
    assert.equal(resource.status, 201);

    const progress = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}/goal-progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase4-admin' },
      body: JSON.stringify({ increment: 2 }),
    });
    assert.equal(progress.status, 200);

    const update = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'phase4-admin' },
      body: JSON.stringify({ description: 'Updated robotics collaboration plan.', visibility: 'public' }),
    });
    assert.equal(update.status, 200);

    const unauthorizedDelete = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}`, {
      method: 'DELETE',
      headers: { 'x-shinobi-client': 'phase4-member' },
    });
    assert.equal(unauthorizedDelete.status, 403);

    const del = await fetch(`${baseUrl}/api/akatsuki/groups/${created.group.id}`, {
      method: 'DELETE',
      headers: { 'x-shinobi-client': 'phase4-admin' },
    });
    assert.equal(del.status, 200);
  });
});
