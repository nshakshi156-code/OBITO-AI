import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import { CodeFixerService } from '../src/services/codeFixerService';
import { HokageOrchestrator } from '../src/services/hokageOrchestratorService';
import {
  TEST_CAPABILITY_REGISTRY,
  TestEngineerService,
  calculateVerificationStatus,
  reviewPatchForTesting,
  selectTestsForChanges,
} from '../src/services/testEngineerService';
import { createOwnerAuthMiddleware } from '../src/middleware/ownerAuthMiddleware';
import { createOwnerRouter } from '../src/routes/ownerRoutes';

function initFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-te-'));
  const git = (args: string[]) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git(['init']);
  git(['config', 'user.email', 'test@shinobi.local']);
  git(['config', 'user.name', 'Shinobi Test']);
  fs.mkdirSync(path.join(dir, 'backend', 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'backend', 'src', 'demo.ts'), 'export const val = 1;\n', 'utf8');
  git(['add', 'backend/src/demo.ts']);
  git(['commit', '-m', 'init']);

  return {
    dir,
    tasksPath: path.join(dir, '.tasks.json'),
    cfPath: path.join(dir, '.cf.json'),
    tePath: path.join(dir, '.te.json'),
    cleanup() {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        // Ignore temp cleanup race on Windows
      }
    },
  };
}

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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 7 TEST ENGINEER', () => {
  it('discovers real registry entries and honestly marks unavailable environments', () => {
    assert.ok(TEST_CAPABILITY_REGISTRY.some((c) => c.id === 'backend-typecheck' && c.available));
    assert.ok(TEST_CAPABILITY_REGISTRY.some((c) => c.id === 'frontend-typecheck' && c.available));
    assert.ok(TEST_CAPABILITY_REGISTRY.some((c) => c.id === 'android-device-e2e' && !c.available));
    assert.ok(TEST_CAPABILITY_REGISTRY.some((c) => c.id === 'firebase-emulator' && !c.available));
  });

  it('selects relevant tests based on changed files and never turns BLOCKED/NOT_TESTED into PASS', () => {
    const sel = selectTestsForChanges(['backend/src/services/firebaseAdminService.ts', 'app/modules/missions.tsx']);
    assert.ok(sel.selectedIds.includes('backend-typecheck'));
    assert.ok(sel.selectedIds.includes('frontend-typecheck'));
    assert.ok(sel.unavailableIds.includes('firebase-emulator'));
    assert.ok(sel.affectedModules.includes('SHINOBI MISSIONS'));

    assert.equal(calculateVerificationStatus([], ['firebase-emulator'], 'PASS'), 'BLOCKED');
    assert.equal(calculateVerificationStatus([], [], 'PASS'), 'NOT_TESTED');
    assert.equal(
      calculateVerificationStatus(
        [{ capabilityId: 'backend-typecheck', command: 'npm run typecheck', exitCode: 0, timedOut: false, cancelled: false, durationMs: 10, status: 'PASS', stdoutExcerpt: '', stderrExcerpt: '' }],
        ['firebase-emulator'],
        'PASS'
      ),
      'PARTIAL'
    );
  });

  it('independently reviews patches, executes mocked runner, detects regressions, enforces retry limit, persists history, and notifies HOKAGE', async () => {
    const fx = initFixture();
    try {
      const orch = new HokageOrchestrator({ storePath: fx.tasksPath, maxConcurrentActive: 5 });
      const { task: hk } = orch.createTask({
        source: 'bug-hunter:backend:demo',
        description: 'Minor value bug in backend/src/demo.ts',
        relatedFiles: ['backend/src/demo.ts'],
      });
      const cf = new CodeFixerService({ repoRoot: fx.dir, storePath: fx.cfPath, orchestrator: orch });
      const cfTask = cf.createTask({
        hokageTaskId: hk.id,
        problemSummary: 'Minor value bug',
        affectedFiles: ['backend/src/demo.ts'],
      });
      const { patch } = cf.prepareIsolatedPatch(cfTask.repairTaskId, {
        diagnosis: {
          problemSummary: 'Wrong constant',
          rootCause: 'val should be 2',
          confidenceLevel: 'CONFIRMED',
          confidenceScore: 0.99,
          affectedFiles: ['backend/src/demo.ts'],
          proposedSolution: 'Change 1 to 2',
        },
        edits: [{ relativePath: 'backend/src/demo.ts', target: 'val = 1', replacement: 'val = 2', reason: 'fix' }],
        patchSummary: 'Update val to 2',
      });

      // Review catches unrelated files
      const badReview = reviewPatchForTesting(
        { ...patch, filesChanged: ['backend/src/other.ts'] },
        ['backend/src/demo.ts']
      );
      assert.equal(badReview.approvedForTesting, false);
      assert.equal(badReview.status, 'FAIL');

      // PASS run
      let shouldFail = false;
      const te = new TestEngineerService({
        repoRoot: fx.dir,
        storePath: fx.tePath,
        maxRetriesPerPatch: 2,
        orchestrator: orch,
        codeFixer: cf,
        runner: async ({ capability }) => ({
          capabilityId: capability.id,
          command: `${capability.command} ${capability.args.join(' ')}`,
          exitCode: shouldFail ? 1 : 0,
          timedOut: false,
          cancelled: false,
          durationMs: 12,
          status: shouldFail ? 'FAIL' : 'PASS',
          stdoutExcerpt: 'ok',
          stderrExcerpt: shouldFail ? 'assertion failed' : '',
        }),
      });

      const passRun = await te.verifyPatch(patch.patchId);
      assert.equal(passRun.verificationStatus, 'PASS');
      assert.equal(passRun.failureClassification, 'NONE');
      assert.ok(orch.getTask(hk.id)?.messages.some((m) => m.summary.includes('TEST ENGINEER PASS')));

      // FAIL run classified as NEW_REGRESSION
      shouldFail = true;
      const failRun = await te.verifyPatch(patch.patchId);
      assert.equal(failRun.verificationStatus, 'FAIL');
      assert.equal(failRun.failureClassification, 'NEW_REGRESSION');

      // Attempt 3 exceeds maxRetriesPerPatch (2) -> NEEDS_OWNER_APPROVAL
      const escalated = await te.verifyPatch(patch.patchId);
      assert.equal(escalated.verificationStatus, 'NEEDS_OWNER_APPROVAL');

      // Restart recovery
      const te2 = new TestEngineerService({
        repoRoot: fx.dir,
        storePath: fx.tePath,
        orchestrator: orch,
        codeFixer: cf,
      });
      assert.equal(te2.listRuns().length, 3);
      assert.ok(te2.getRun(passRun.runId));
    } finally {
      fx.cleanup();
    }
  });

  it('enforces owner-only /api/owner/test-engineer/* routes and blocks students (403)', async () => {
    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/test-engineer/status`);
      assert.equal(unauth.status, 401);

      const student = await fetch(`${srv.baseUrl}/api/owner/test-engineer/coverage`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const route of ['/test-engineer/status', '/test-engineer/coverage', '/test-engineer/runs']) {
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
