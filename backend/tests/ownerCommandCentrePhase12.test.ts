import assert from 'node:assert/strict';
import express from 'express';
import http from 'http';
import { describe, it } from 'node:test';

import { createOwnerAuthMiddleware } from '../src/middleware/ownerAuthMiddleware';
import { createOwnerRouter } from '../src/routes/ownerRoutes';

async function startOwnerServer() {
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
  const addr = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 12 PRIVATE OWNER COMMAND CENTRE', () => {
  it('blocks unauthenticated (401), invalid token (401), and students (403); returns real aggregated 11-agent overview to owner', async () => {
    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/command-centre/overview`);
      assert.equal(unauth.status, 401);

      const badToken = await fetch(`${srv.baseUrl}/api/owner/command-centre/overview`, {
        headers: { Authorization: 'Bearer expired-invalid-token' },
      });
      assert.equal(badToken.status, 401);

      const student = await fetch(`${srv.baseUrl}/api/owner/command-centre/overview`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      const ownerRes = await fetch(`${srv.baseUrl}/api/owner/command-centre/overview`, {
        headers: { Authorization: 'Bearer valid-owner-token' },
      });
      assert.equal(ownerRes.status, 200);
      const body = (await ownerRes.json()) as {
        agents: Array<{ id: string; health: string }>;
        settings: { requireApprovalForSensitive: boolean; autonomyLevel: string };
        workflow: { totalAgents: number };
      };
      assert.equal(body.agents.length, 11);
      assert.equal(body.workflow.totalAgents, 8);
      assert.equal(body.settings.requireApprovalForSensitive, true);

      // Cannot disable mandatory approval for sensitive changes
      const badSettings = await fetch(`${srv.baseUrl}/api/owner/command-centre/settings`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer valid-owner-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requireApprovalForSensitive: false }),
      });
      assert.equal(badSettings.status, 400);

      // Valid autonomy level update succeeds
      const goodSettings = await fetch(`${srv.baseUrl}/api/owner/command-centre/settings`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer valid-owner-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ autonomyLevel: 'LEVEL_1_INVESTIGATE' }),
      });
      assert.equal(goodSettings.status, 200);
      const updated = (await goodSettings.json()) as {
        settings: { autonomyLevel: string; requireApprovalForSensitive: boolean };
      };
      assert.equal(updated.settings.autonomyLevel, 'LEVEL_1_INVESTIGATE');
      assert.equal(updated.settings.requireApprovalForSensitive, true);
    } finally {
      await srv.close();
    }
  });
});
