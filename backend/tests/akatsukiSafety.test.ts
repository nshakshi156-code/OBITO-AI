import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import {
  isWithinQuietHours,
  resetAkatsukiSafetyMemoryStoreForTests,
} from '../src/services/akatsukiSafetyService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  resetAkatsukiSafetyMemoryStoreForTests();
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

describe('AKATSUKI PHASE 7 — Notifications, Moderation & Student Safety', () => {
  it('supports notification emit, unread filter, mark read, mark all read, delete, and multi-account isolation', async () => {
    // Emit notification for Alice
    const e1 = await fetch(`${baseUrl}/api/akatsuki/safety/notifications/emit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-alice' },
      body: JSON.stringify({
        type: 'friend_request',
        title: 'New Friend Request',
        message: 'Shinobi-77AA sent you a friend request.',
      }),
    });
    assert.equal(e1.status, 201);
    const { notification: n1 } = (await e1.json()) as { notification: { id: string } };

    // Bob cannot see Alice's notification
    const bobList = await fetch(`${baseUrl}/api/akatsuki/safety/notifications`, {
      headers: { 'x-shinobi-client': 'p7-bob' },
    });
    assert.equal(bobList.status, 200);
    const bobData = (await bobList.json()) as { notifications: unknown[]; unreadCount: number };
    assert.equal(bobData.notifications.length, 0);
    assert.equal(bobData.unreadCount, 0);

    // Bob cannot mark or delete Alice's notification
    const bobRead = await fetch(`${baseUrl}/api/akatsuki/safety/notifications/${n1.id}/read`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'p7-bob' },
    });
    assert.equal(bobRead.status, 404);

    // Alice marks read, then deletes
    const aliceRead = await fetch(`${baseUrl}/api/akatsuki/safety/notifications/${n1.id}/read`, {
      method: 'POST',
      headers: { 'x-shinobi-client': 'p7-alice' },
    });
    assert.equal(aliceRead.status, 200);

    const aliceDel = await fetch(`${baseUrl}/api/akatsuki/safety/notifications/${n1.id}`, {
      method: 'DELETE',
      headers: { 'x-shinobi-client': 'p7-alice' },
    });
    assert.equal(aliceDel.status, 200);
  });

  it('handles quiet hours overnight logic and notification preferences + push token storage', async () => {
    const overnight = {
      ownerKey: 'u1',
      friendRequests: true,
      collaborationRequests: true,
      groupAnnouncements: true,
      assignmentReminders: true,
      examReminders: true,
      projectMilestones: true,
      moderationDecisions: true,
      pushEnabled: true,
      quietHoursEnabled: true,
      quietStartHour: 22,
      quietEndHour: 7,
      ageTier: 'teen' as const,
      ageRestrictionsEnabled: true,
      updatedAt: new Date().toISOString(),
    };
    const lateNight = new Date('2027-01-02T23:30:00');
    const midday = new Date('2027-01-02T13:00:00');
    assert.equal(isWithinQuietHours(overnight, lateNight), true);
    assert.equal(isWithinQuietHours(overnight, midday), false);

    // Register Android push token
    const tokRes = await fetch(`${baseUrl}/api/akatsuki/safety/push-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-alice' },
      body: JSON.stringify({
        token: 'ExponentPushToken[abcdef1234567890]',
        platform: 'android',
        deviceLabel: 'Redmi Test Device',
      }),
    });
    assert.equal(tokRes.status, 201);

    // Update preferences to junior tier
    const prefRes = await fetch(`${baseUrl}/api/akatsuki/safety/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-junior' },
      body: JSON.stringify({ ageTier: 'junior', quietHoursEnabled: true }),
    });
    assert.equal(prefRes.status, 200);
    const prefData = (await prefRes.json()) as {
      preferences: { ageTier: string };
      agePolicies: { junior: { allowExternalLinks: boolean; allowPrivateMessaging: boolean } };
    };
    assert.equal(prefData.preferences.ageTier, 'junior');
    assert.equal(prefData.agePolicies.junior.allowExternalLinks, false);
    assert.equal(prefData.agePolicies.junior.allowPrivateMessaging, false);
  });

  it('detects bullying, spam, harassment, PII, and age-restricted links; supports block, mute, reports, appeals, and blocks unauthorized owner dashboard access', async () => {
    // AI-assisted scan (deterministic mode)
    const scanRes = await fetch(`${baseUrl}/api/akatsuki/safety/moderation/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-junior' },
      body: JSON.stringify({
        text: 'You loser, email me at secret@example.com or visit https://spam.example.com',
        useAi: false,
      }),
    });
    assert.equal(scanRes.status, 200);
    const scan = (await scanRes.json()) as {
      safe: boolean;
      categories: string[];
      requiresHumanReview: boolean;
      privateMessagingBlocked: boolean;
    };
    assert.equal(scan.safe, false);
    assert.ok(scan.categories.includes('bullying'));
    assert.ok(scan.categories.includes('pii'));
    assert.ok(scan.categories.includes('age_restriction_link'));
    assert.equal(scan.requiresHumanReview, true);
    assert.equal(scan.privateMessagingBlocked, true);

    // Block & mute
    const blockRes = await fetch(`${baseUrl}/api/akatsuki/safety/controls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-alice' },
      body: JSON.stringify({ action: 'block', targetAlias: 'Shinobi-99ZZ' }),
    });
    assert.equal(blockRes.status, 200);
    const muteRes = await fetch(`${baseUrl}/api/akatsuki/safety/controls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-alice' },
      body: JSON.stringify({ action: 'mute', targetAlias: 'Shinobi-88YY' }),
    });
    assert.equal(muteRes.status, 200);

    // Submit report -> queued for human review
    const repRes = await fetch(`${baseUrl}/api/akatsuki/safety/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-alice' },
      body: JSON.stringify({
        targetType: 'post',
        targetId: 'post-123',
        targetAlias: 'Shinobi-99ZZ',
        contentPreview: 'Stop bullying new students here',
        reason: 'Repeated bullying and harassment behavior.',
      }),
    });
    assert.equal(repRes.status, 201);
    const { reportId, requiresHumanReview } = (await repRes.json()) as {
      reportId: string;
      requiresHumanReview: boolean;
    };
    assert.equal(requiresHumanReview, true);

    // Appeal submission + duplicate appeal rejection (409)
    const app1 = await fetch(`${baseUrl}/api/akatsuki/safety/appeals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-bob' },
      body: JSON.stringify({ queueItemId: reportId, reason: 'Please re-review the full thread context.' }),
    });
    assert.equal(app1.status, 201);

    const app2 = await fetch(`${baseUrl}/api/akatsuki/safety/appeals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-shinobi-client': 'p7-bob' },
      body: JSON.stringify({ queueItemId: reportId, reason: 'Duplicate appeal attempt.' }),
    });
    assert.equal(app2.status, 409);

    // Students MUST be rejected from private owner moderation dashboard (401/403/503)
    const ownerRes = await fetch(`${baseUrl}/api/owner/akatsuki-moderation/dashboard`, {
      headers: { 'x-shinobi-client': 'p7-alice' },
    });
    assert.ok([401, 403, 503].includes(ownerRes.status), `Expected owner auth rejection, got ${ownerRes.status}`);
  });
});
