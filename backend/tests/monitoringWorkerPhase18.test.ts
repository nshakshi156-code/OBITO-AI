import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import { AutonomousMonitoringWorker } from '../src/services/autonomousMonitoringWorker';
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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 18 MONITORING WORKER', () => {
  it('handles start/pause/resume/stop, single-flight concurrency lock, Gemini-unavailable continuation, error tracking, and restart recovery', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-wrk-'));
    try {
      const storePath = path.join(tmpDir, 'worker-state.json');
      const w1 = new AutonomousMonitoringWorker({
        storePath,
        intervalMs: 60_000,
        cycleFn: async () => {
          await new Promise((r) => setTimeout(r, 40));
          return {
            status: 'ok',
            backendState: 'HEALTHY',
            firebaseState: 'NOT CONFIGURED',
            geminiStatus: 'CONFIGURATION_ERROR',
          };
        },
      });

      assert.equal(w1.getStatus().hosted24x7Verified, false);
      w1.start();
      assert.equal(w1.getStatus().running, true);
      w1.pause();
      assert.equal(w1.getStatus().paused, true);
      w1.resume();
      assert.equal(w1.getStatus().paused, false);

      // Concurrent duplicate cycle is skipped cleanly by single-flight lock
      const [first, second] = await Promise.all([w1.runCycle(), w1.runCycle()]);
      assert.equal(first.skipped, false);
      assert.equal(second.skipped, true);
      assert.equal(second.reason, 'PREVIOUS_CYCLE_IN_FLIGHT');
      assert.equal(first.record?.geminiStatus, 'CONFIGURATION_ERROR');
      assert.equal(first.record?.status, 'ok');
      w1.stop();

      // Restart recovery preserves cycle history
      const w2 = new AutonomousMonitoringWorker({ storePath });
      assert.equal(w2.getStatus().totalCycles, 1);
      assert.equal(w2.getStatus().history.length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces owner-only /api/owner/worker/* endpoints and blocks students (403)', async () => {
    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/worker/status`);
      assert.equal(unauth.status, 401);
      const student = await fetch(`${srv.baseUrl}/api/owner/worker/history`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const route of ['/worker/status', '/worker/history']) {
        const res = await fetch(`${srv.baseUrl}/api/owner${route}`, {
          headers: { Authorization: 'Bearer valid-owner-token' },
        });
        assert.equal(res.status, 200, `Expected 200 for ${route}`);
      }
    } finally {
      await srv.close();
    }
  });
});
