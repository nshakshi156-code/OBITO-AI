import assert from 'node:assert/strict';
import express from 'express';
import http from 'http';
import { describe, it } from 'node:test';

import {
  createOwnerAuthMiddleware,
  getOwnerAuditLog,
  isOwnerUid,
} from '../src/middleware/ownerAuthMiddleware';
import { createOwnerRouter } from '../src/routes/ownerRoutes';

async function startTestServer() {
  const middleware = createOwnerAuthMiddleware({
    allowlist: () => ['owner-uid-999'],
    verifyToken: async (token: string) => {
      if (token === 'valid-owner-token') return { uid: 'owner-uid-999' };
      if (token === 'valid-student-token') return { uid: 'student-uid-123' };
      return null;
    },
  });

  const app = express();
  app.use(express.json());
  app.use('/api/owner', createOwnerRouter(middleware));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 2 OWNER AUTH', () => {
  it('fails closed when allowlist is empty and rejects non-owner UIDs', () => {
    assert.equal(isOwnerUid('owner-uid-999', []), false);
    assert.equal(isOwnerUid('', ['owner-uid-999']), false);
    assert.equal(isOwnerUid('student-uid-123', ['owner-uid-999']), false);
    assert.equal(isOwnerUid('owner-uid-999', ['owner-uid-999']), true);
  });

  it('allows verified owner, blocks students (403), unauthenticated (401), invalid token (401), and spoofed roles (403)', async () => {
    const srv = await startTestServer();
    try {
      // 1. Unauthenticated -> 401
      const unauth = await fetch(`${srv.baseUrl}/api/owner/session`);
      assert.equal(unauth.status, 401);

      // 2. Invalid/expired token -> 401
      const badTok = await fetch(`${srv.baseUrl}/api/owner/agents`, {
        headers: { Authorization: 'Bearer expired-token' },
      });
      assert.equal(badTok.status, 401);

      // 3. Student with spoofed owner header -> STILL 403
      const spoofed = await fetch(`${srv.baseUrl}/api/owner/agents`, {
        headers: {
          Authorization: 'Bearer valid-student-token',
          'x-role': 'owner',
          'x-user-role': 'owner',
        },
      });
      assert.equal(spoofed.status, 403);

      // 4. Verified owner -> 200 across all protected endpoints
      const ownerSession = await fetch(`${srv.baseUrl}/api/owner/session`, {
        headers: { Authorization: 'Bearer valid-owner-token' },
      });
      assert.equal(ownerSession.status, 200);
      const sessionBody = (await ownerSession.json()) as { role: string; ownerUid: string };
      assert.equal(sessionBody.role, 'owner');
      assert.equal(sessionBody.ownerUid, 'owner-uid-999');

      const agents = await fetch(`${srv.baseUrl}/api/owner/agents`, {
        headers: { Authorization: 'Bearer valid-owner-token' },
      });
      assert.equal(agents.status, 200);
      const agentsBody = (await agents.json()) as { agents: unknown[] };
      assert.equal(agentsBody.agents.length, 9);

      // 5. Logout succeeds
      const logout = await fetch(`${srv.baseUrl}/api/owner/logout`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-owner-token' },
      });
      assert.equal(logout.status, 200);

      // 6. No public owner registration endpoint exists
      const reg = await fetch(`${srv.baseUrl}/api/owner/register`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-owner-token' },
      });
      assert.equal(reg.status, 404);

      // 7. Audit log never leaks tokens
      const serialized = JSON.stringify(getOwnerAuditLog());
      assert.equal(serialized.includes('valid-owner-token'), false);
      assert.equal(serialized.includes('valid-student-token'), false);
      assert.equal(serialized.includes('expired-token'), false);
    } finally {
      await srv.close();
    }
  });
});
