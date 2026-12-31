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

describe('NOTIFICATIONS SYSTEM Phase 22 Backend Tests', () => {
  it('triggers notifications, prevents duplicates via dedupeKey, and supports read/unread', async () => {
    const headers = {
      'Content-Type': 'application/json',
      'x-shinobi-client': 'notif-user-1',
    };

    const res1 = await fetch(`${baseUrl}/api/notifications/trigger`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        category: 'exam_alert',
        title: 'JEE Main Practice Alert',
        message: 'Mock test window opens today.',
        sourceModule: 'hokage-exam',
        dedupeKey: 'exam-alert-jee-1',
      }),
    });
    assert.equal(res1.status, 201);
    const body1 = (await res1.json()) as { created: boolean; notification: { id: string } };
    assert.equal(body1.created, true);

    // Duplicate dedupeKey should not create a second notification
    const resDup = await fetch(`${baseUrl}/api/notifications/trigger`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        category: 'exam_alert',
        title: 'JEE Main Practice Alert',
        message: 'Mock test window opens today.',
        sourceModule: 'hokage-exam',
        dedupeKey: 'exam-alert-jee-1',
      }),
    });
    assert.equal(resDup.status, 200);
    const bodyDup = (await resDup.json()) as { created: boolean };
    assert.equal(bodyDup.created, false);

    // Mark single notification read
    const readRes = await fetch(`${baseUrl}/api/notifications/${body1.notification.id}/read`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'notif-user-1' },
    });
    assert.equal(readRes.status, 200);

    const listRes = await fetch(`${baseUrl}/api/notifications`, {
      headers: { 'x-shinobi-client': 'notif-user-1' },
    });
    const listBody = (await listRes.json()) as {
      notifications: { id: string; read: boolean }[];
      unreadCount: number;
    };
    assert.equal(listBody.notifications.length, 1);
    assert.equal(listBody.unreadCount, 0);
  });

  it('respects notification preferences and emits mission completion notifications', async () => {
    const headers = {
      'Content-Type': 'application/json',
      'x-shinobi-client': 'notif-user-2',
    };

    // Disable learning_reminder
    const prefRes = await fetch(`${baseUrl}/api/notifications/preferences`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ learning_reminder: false }),
    });
    assert.equal(prefRes.status, 200);

    const suppressed = await fetch(`${baseUrl}/api/notifications/trigger`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        category: 'learning_reminder',
        title: 'Study Reminder',
        message: 'Time to review flashcards.',
      }),
    });
    assert.equal(suppressed.status, 200);
    const supBody = (await suppressed.json()) as { created: boolean };
    assert.equal(supBody.created, false);

    // Create & complete a mission -> should emit mission_update notification (uses default owner)
    const createMissionRes = await fetch(`${baseUrl}/api/missions/missions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Master Quadratic Equations',
        subject: 'Mathematics',
        dueDate: new Date().toISOString().slice(0, 10),
      }),
    });
    assert.equal(createMissionRes.status, 201);
    const createdMission = (await createMissionRes.json()) as { mission: { id: string } };

    const completeRes = await fetch(
      `${baseUrl}/api/missions/missions/${createdMission.mission.id}/complete`,
      { method: 'POST' }
    );
    assert.equal(completeRes.status, 200);

    const listRes = await fetch(`${baseUrl}/api/notifications`);
    const listBody = (await listRes.json()) as {
      notifications: { category: string; title: string }[];
      unreadCount: number;
    };
    assert.ok(listBody.unreadCount >= 1);
    assert.ok(listBody.notifications.some((n) => n.category === 'mission_update'));
  });
});
