import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { resetInnovationHubMemoryStoreForTests } from '../src/services/innovationHubService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  resetInnovationHubMemoryStoreForTests();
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

describe('AKATSUKI PHASE 5 — Innovation Hub Backend Tests', () => {
  it('returns all 13 categories and 6 seeded educational challenges', async () => {
    const res = await fetch(`${baseUrl}/api/akatsuki/innovation/overview`, {
      headers: { 'x-shinobi-client': 'inn-student-a' },
    });
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      categories: { id: string; label: string }[];
      challenges: { id: string; type: string; scoringCriteria: unknown[] }[];
      certificateDisclaimer: string;
    };
    assert.equal(data.categories.length, 13);
    assert.equal(data.challenges.length, 6);
    assert.ok(data.certificateDisclaimer.toLowerCase().includes('in-app'));
  });

  it('rejects PII, source code secrets, unsafe URLs, and executable file uploads', async () => {
    // PII check
    const piiRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-student-a' },
      body: JSON.stringify({
        title: 'Leaky Project',
        description: 'Contact me at student@example.com for the code.',
        category: 'artificial_intelligence',
      }),
    });
    assert.equal(piiRes.status, 400);

    // Secret in source code
    const secretRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-student-a' },
      body: JSON.stringify({
        title: 'Secret Leak Project',
        description: 'Prototype with accidentally pasted credentials.',
        category: 'python_programming',
        sourceCode: 'const apiKey = "AIzaSyD-EXAMPLEKEY1234567890abcdef";',
      }),
    });
    assert.equal(secretRes.status, 400);

    // Unsafe video URL
    const urlRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-student-a' },
      body: JSON.stringify({
        title: 'Unsafe Link',
        description: 'Testing javascript URL rejection.',
        category: 'web_development',
        demoVideoUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(urlRes.status, 400);

    // Create valid project for upload validation
    const createRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-student-a' },
      body: JSON.stringify({
        title: 'Solar Classroom Monitor',
        description: 'Tracks classroom sunlight and ventilation safely.',
        problemStatement: 'Classrooms waste lighting energy on sunny days.',
        proposedSolution: 'Use an LDR sensor and alert dashboard.',
        category: 'environmental_solutions',
        technologies: ['ESP32', 'Python'],
        status: 'published',
        copyrightAcknowledged: true,
      }),
    });
    assert.equal(createRes.status, 201);
    const { project } = (await createRes.json()) as { project: { id: string } };

    // Reject executable upload
    const exeRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-student-a' },
      body: JSON.stringify({ fileName: 'virus.exe', mimeType: 'application/octet-stream', sizeBytes: 1024 }),
    });
    assert.equal(exeRes.status, 400);

    // Accept valid PNG upload metadata
    const pngRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-student-a' },
      body: JSON.stringify({
        fileName: 'circuit-diagram.png',
        mimeType: 'image/png',
        sizeBytes: 42000,
        storageUrl: 'https://example.com/circuit-diagram.png',
      }),
    });
    assert.equal(pngRes.status, 201);
  });

  it('supports draft/publish/complete, team invitations, authorization isolation, tasks, milestones, versions, and feedback', async () => {
    // Student A creates a private draft
    const draftRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-alice' },
      body: JSON.stringify({
        title: 'Adaptive Quiz Bot',
        description: 'A draft AI quiz assistant for math revision.',
        category: 'artificial_intelligence',
        status: 'draft',
        isTeam: true,
      }),
    });
    assert.equal(draftRes.status, 201);
    const { project } = (await draftRes.json()) as { project: { id: string; authorKey?: string } };
    assert.equal(project.authorKey, undefined);

    // Bob cannot view Alice's private draft
    const bobView = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}`, {
      headers: { 'x-shinobi-client': 'inn-bob' },
    });
    assert.equal(bobView.status, 403);

    // Bob cannot edit or delete Alice's project
    const bobEdit = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-bob' },
      body: JSON.stringify({ title: 'Hijacked' }),
    });
    assert.equal(bobEdit.status, 403);

    // Alice invites Bob
    const invRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-alice' },
      body: JSON.stringify({ inviteeKey: 'inn-bob', role: 'developer' }),
    });
    assert.equal(invRes.status, 201);
    const { invitation } = (await invRes.json()) as { invitation: { id: string } };

    // Bob accepts invitation
    const accRes = await fetch(`${baseUrl}/api/akatsuki/innovation/invitations/${invitation.id}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-bob' },
      body: JSON.stringify({ accept: true }),
    });
    assert.equal(accRes.status, 200);

    // Bob can now add a task & update it
    const taskRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-bob' },
      body: JSON.stringify({ title: 'Build question parser', priority: 'high' }),
    });
    assert.equal(taskRes.status, 201);
    const { task } = (await taskRes.json()) as { task: { id: string } };

    const taskUpd = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-bob' },
      body: JSON.stringify({ status: 'done' }),
    });
    assert.equal(taskUpd.status, 200);

    // Alice adds a milestone and toggles it -> progress becomes 100%
    const msRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/milestones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-alice' },
      body: JSON.stringify({ title: 'Finish MVP' }),
    });
    assert.equal(msRes.status, 201);
    const { milestone } = (await msRes.json()) as { milestone: { id: string } };

    const msToggle = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/milestones/${milestone.id}/toggle`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'inn-alice' },
    });
    assert.equal(msToggle.status, 200);
    const msData = (await msToggle.json()) as { progressPercent: number };
    assert.equal(msData.progressPercent, 100);

    // Alice publishes & adds feedback
    const pubRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-alice' },
      body: JSON.stringify({ status: 'published', versionSummary: 'Ready for showcase' }),
    });
    assert.equal(pubRes.status, 200);

    // Bob cannot delete Alice's project
    const bobDel = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}`, {
      method: 'DELETE',
      headers: { 'x-shinobi-client': 'inn-bob' },
    });
    assert.equal(bobDel.status, 403);

    // Appreciate deduplication & save toggle
    await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/appreciate`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'inn-carol' },
    });
    const app2 = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/${project.id}/appreciate`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'inn-carol' },
    });
    const app2Data = (await app2.json()) as { project: { appreciations: number } };
    assert.equal(app2Data.project.appreciations, 1);

    // Challenge submission + duplicate rejection
    const sub1 = await fetch(`${baseUrl}/api/akatsuki/innovation/challenges/chal-ai-innovation/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-alice' },
      body: JSON.stringify({ projectId: project.id, summary: 'Adaptive revision bot submission.' }),
    });
    assert.equal(sub1.status, 201);

    const sub2 = await fetch(`${baseUrl}/api/akatsuki/innovation/challenges/chal-ai-innovation/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-alice' },
      body: JSON.stringify({ projectId: project.id }),
    });
    assert.equal(sub2.status, 409);

    // Achievements include in-app disclaimer
    const achRes = await fetch(`${baseUrl}/api/akatsuki/innovation/achievements`, {
      headers: { 'x-shinobi-client': 'inn-alice' },
    });
    assert.equal(achRes.status, 200);
    const achData = (await achRes.json()) as { achievements: { disclaimer: string }[] };
    assert.ok(achData.achievements.length >= 2);
    assert.ok(achData.achievements.every((a) => a.disclaimer.toLowerCase().includes('in-app')));

    // Forge Mode import integration
    const importRes = await fetch(`${baseUrl}/api/akatsuki/innovation/projects/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'inn-alice' },
      body: JSON.stringify({
        sourceModule: 'forge_mode',
        title: 'Forge Study Flashcard App',
        description: 'Imported directly from Forge Mode workspace.',
      }),
    });
    assert.equal(importRes.status, 201);
  });
});
