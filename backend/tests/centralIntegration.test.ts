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

describe('CENTRAL BACKEND INTEGRATION Phase 21 Tests', () => {
  it('returns live audit report for all 15 modules and dashboard summary', async () => {
    const auditRes = await fetch(`${baseUrl}/api/central/audit`);
    assert.equal(auditRes.status, 200);
    const audit = (await auditRes.json()) as {
      infrastructure: { databaseConnected: boolean; aiProviderConfigured: boolean };
      modules: { module: string; status: string }[];
    };
    assert.equal(audit.modules.length, 15);
    assert.equal(typeof audit.infrastructure.databaseConnected, 'boolean');

    const sumRes = await fetch(`${baseUrl}/api/central/dashboard-summary`, {
      headers: { 'x-shinobi-client': 'central-user-1' },
    });
    assert.equal(sumRes.status, 200);
    const sum = (await sumRes.json()) as {
      rank: { level: number };
      missions: { total: number };
      quest: { totalNodes: number };
    };
    assert.ok(sum.rank.level >= 1);
    assert.ok(sum.quest.totalNodes > 0);
  });

  it('converts Rinnegan recommendation into a Shinobi Mission and emits a Central Notification', async () => {
    const recRes = await fetch(`${baseUrl}/api/central/recommendations-to-mission`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-shinobi-client': 'central-user-1',
      },
      body: JSON.stringify({
        title: 'Revise Electromagnetic Induction',
        subject: 'Physics',
        topic: 'Faraday Law',
      }),
    });
    assert.equal(recRes.status, 201);
    const recBody = (await recRes.json()) as { mission: { id: string; title: string } };
    assert.equal(recBody.mission.title, 'Revise Electromagnetic Induction');

    const notifRes = await fetch(`${baseUrl}/api/notifications`, {
      headers: { 'x-shinobi-client': 'central-user-1' },
    });
    assert.equal(notifRes.status, 200);
    const notifBody = (await notifRes.json()) as {
      notifications: { id: string; category: string; read: boolean }[];
      unreadCount: number;
    };
    assert.ok(notifBody.unreadCount >= 1);
    assert.equal(notifBody.notifications[0].category, 'mission_update');

    const readAllRes = await fetch(`${baseUrl}/api/notifications/read-all`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'central-user-1' },
    });
    assert.equal(readAllRes.status, 200);
  });

  it('validates file uploads, enforces private owner-only access, and supports download/delete', async () => {
    // Reject disallowed MIME type
    const badRes = await fetch(`${baseUrl}/api/storage/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-shinobi-client': 'storage-owner',
      },
      body: JSON.stringify({
        category: 'document',
        originalName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        contentBase64: Buffer.from('test').toString('base64'),
      }),
    });
    assert.equal(badRes.status, 400);

    // Upload valid text study note
    const okRes = await fetch(`${baseUrl}/api/storage/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-shinobi-client': 'storage-owner',
      },
      body: JSON.stringify({
        category: 'document',
        originalName: '../optics-notes.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('Snell Law: n1 * sin(theta1) = n2 * sin(theta2)').toString('base64'),
        isPrivate: true,
      }),
    });
    assert.equal(okRes.status, 201);
    const uploaded = (await okRes.json()) as { file: { id: string; safeName: string } };
    assert.ok(!uploaded.file.safeName.includes('..'));

    // Another user cannot download private file
    const forbiddenDownload = await fetch(`${baseUrl}/api/storage/${uploaded.file.id}/download`, {
      headers: { 'x-shinobi-client': 'other-user' },
    });
    assert.equal(forbiddenDownload.status, 403);

    // Owner can download and delete
    const ownerDownload = await fetch(`${baseUrl}/api/storage/${uploaded.file.id}/download`, {
      headers: { 'x-shinobi-client': 'storage-owner' },
    });
    assert.equal(ownerDownload.status, 200);
    const text = await ownerDownload.text();
    assert.ok(text.includes('Snell Law'));

    const delRes = await fetch(`${baseUrl}/api/storage/${uploaded.file.id}`, {
      method: 'DELETE',
      headers: { 'x-shinobi-client': 'storage-owner' },
    });
    assert.equal(delRes.status, 200);
  });
});
