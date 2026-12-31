import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import {
  ReleaseManagerService,
  classifyUpdateChannel,
  sanitizePublicReleaseNotes,
} from '../src/services/releaseManagerService';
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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 13 DEPLOYMENT & USER DELIVERY', () => {
  it('classifies update channels honestly and strips internal agent names from public release notes', () => {
    assert.equal(classifyUpdateChannel(['backend/src/routes/missions.ts']), 'BACKEND_RELEASE');
    assert.equal(classifyUpdateChannel(['app/index.tsx'], false), 'NATIVE_BUILD_REQUIRED');
    assert.equal(classifyUpdateChannel(['app/index.tsx'], true), 'EXPO_OTA');
    assert.equal(classifyUpdateChannel(['package.json'], true), 'NATIVE_BUILD_REQUIRED');
    assert.equal(classifyUpdateChannel(['firebase/firestore.rules'], true), 'FIREBASE_RULES_REVIEW');

    const clean = sanitizePublicReleaseNotes('HOKAGE and BUG HUNTER used Grok to fix login bug.');
    assert.equal(clean.includes('HOKAGE'), false);
    assert.equal(clean.includes('BUG HUNTER'), false);
    assert.equal(clean.includes('Grok'), false);
  });

  it('blocks failed tests/security, prevents duplicate versions, enforces owner approval, runs dry-run deploy & rollback, and persists', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-rel-'));
    try {
      const storePath = path.join(tmpDir, 'rel.json');
      const rm1 = new ReleaseManagerService({ storePath });

      // Failed test -> VALIDATION_FAILED, cannot approve
      const bad = rm1.prepareRelease({
        version: '1.0.1',
        androidVersionCode: 2,
        gitCommit: 'abc1234',
        changedFiles: ['backend/src/app.ts'],
        publicReleaseNotes: 'Minor fix.',
        internalSummary: 'Failed test candidate',
        testStatus: 'FAIL',
        securityApproved: true,
      });
      assert.equal(bad.state, 'VALIDATION_FAILED');
      assert.throws(() => rm1.approveRelease(bad.releaseId, 'owner-uid-999'), /failed mandatory validation/);

      // Valid candidate -> WAITING_FOR_APPROVAL -> APPROVED -> dry-run deploy -> VERIFIED -> ROLLED_BACK
      const good = rm1.prepareRelease({
        version: '1.0.2',
        androidVersionCode: 3,
        gitCommit: 'def5678',
        changedFiles: ['backend/src/app.ts'],
        publicReleaseNotes: 'Improved loading stability.',
        internalSummary: 'Verified backend fix',
        testStatus: 'PASS',
        securityApproved: true,
      });
      assert.equal(good.state, 'WAITING_FOR_APPROVAL');
      assert.equal(good.deploymentMode, 'dry-run-simulation');

      // Duplicate version rejected
      assert.throws(
        () =>
          rm1.prepareRelease({
            version: '1.0.2',
            androidVersionCode: 3,
            gitCommit: 'def9999',
            changedFiles: ['backend/src/app.ts'],
            publicReleaseNotes: 'Dup.',
            internalSummary: 'Dup',
            testStatus: 'PASS',
            securityApproved: true,
          }),
        /already exists/
      );

      // Cannot deploy before approval
      assert.throws(() => rm1.deploySimulated(good.releaseId, 'owner-uid-999'), /must be APPROVED/);

      rm1.approveRelease(good.releaseId, 'owner-uid-999');
      const deployed = rm1.deploySimulated(good.releaseId, 'owner-uid-999');
      assert.equal(deployed.state, 'VERIFIED');
      assert.equal(deployed.healthStatus, 'HEALTHY');

      const rolled = rm1.rollbackRelease(good.releaseId, 'owner-uid-999', 'Post-check rollback test');
      assert.equal(rolled.state, 'ROLLED_BACK');

      // Restart recovery
      const rm2 = new ReleaseManagerService({ storePath });
      assert.equal(rm2.listReleases().length, 2);
      assert.equal(rm2.getRelease(good.releaseId)?.state, 'ROLLED_BACK');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces owner-only /api/owner/releases* endpoints and blocks students (403)', async () => {
    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/releases`);
      assert.equal(unauth.status, 401);
      const student = await fetch(`${srv.baseUrl}/api/owner/releases`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);
      const owner = await fetch(`${srv.baseUrl}/api/owner/releases`, {
        headers: { Authorization: 'Bearer valid-owner-token' },
      });
      assert.equal(owner.status, 200);
      const body = (await owner.json()) as { readiness: { productionDeployEnabled: boolean; expoUpdatesInstalled: boolean } };
      assert.equal(body.readiness.productionDeployEnabled, false);
      assert.equal(body.readiness.expoUpdatesInstalled, false);
    } finally {
      await srv.close();
    }
  });
});
