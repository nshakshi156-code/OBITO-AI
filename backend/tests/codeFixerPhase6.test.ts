import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import {
  CodeFixerService,
  classifyRepairPermission,
  isExcludedSensitivePath,
  validatePatchSafety,
} from '../src/services/codeFixerService';
import { HokageOrchestrator } from '../src/services/hokageOrchestratorService';
import { createOwnerAuthMiddleware } from '../src/middleware/ownerAuthMiddleware';
import { createOwnerRouter } from '../src/routes/ownerRoutes';

function initIsolatedRepo() {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-cf-repo-'));
  const tasksPath = path.join(repoDir, '.tmp-hokage.json');
  const storePath = path.join(repoDir, '.tmp-cf-store.json');

  const git = (args: string[]) =>
    execFileSync('git', args, { cwd: repoDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

  git(['init']);
  git(['config', 'user.email', 'test@shinobi.local']);
  git(['config', 'user.name', 'Shinobi Test']);

  fs.mkdirSync(path.join(repoDir, 'src'), { recursive: true });
  fs.writeFileSync(
    path.join(repoDir, 'src', 'upload.ts'),
    'export function readName(file: { name: string }) {\n  return file.name;\n}\n',
    'utf8'
  );
  fs.writeFileSync(path.join(repoDir, 'firestore.rules'), 'rules_version = "2";\n', 'utf8');
  fs.writeFileSync(path.join(repoDir, '.env'), 'SECRET_TOKEN=do-not-read-me\n', 'utf8');

  git(['add', 'src/upload.ts', 'firestore.rules']);
  git(['commit', '-m', 'init fixture']);

  return {
    repoDir,
    tasksPath,
    storePath,
    cleanup() {
      try {
        fs.rmSync(repoDir, { recursive: true, force: true });
      } catch {
        // Ignore temp cleanup races on Windows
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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 6 CODE FIXER (ISOLATED FIXTURE REPO)', () => {
  it('excludes sensitive paths and rejects path traversal', () => {
    assert.equal(isExcludedSensitivePath('.env'), true);
    assert.equal(isExcludedSensitivePath('backend/.env.production'), true);
    assert.equal(isExcludedSensitivePath('../outside.ts'), true);
    assert.equal(isExcludedSensitivePath('google-services.json'), true);
    assert.equal(isExcludedSensitivePath('keys/release.keystore'), true);
    assert.equal(isExcludedSensitivePath('src/upload.ts'), false);
  });

  it('classifies LEVEL_1, LEVEL_2, and LEVEL_3 permissions and validates patch safety', () => {
    assert.equal(classifyRepairPermission(['src/upload.ts'], 'Add null guard'), 'LEVEL_1_LOW_RISK');
    assert.equal(classifyRepairPermission(['firestore.rules'], 'Tighten rule'), 'LEVEL_2_OWNER_APPROVAL');
    assert.equal(classifyRepairPermission(['backend/.env'], 'Update key'), 'LEVEL_3_RESTRICTED');

    const secretPatch = validatePatchSafety(
      [{ relativePath: 'src/upload.ts', target: 'a', replacement: 'const k = "xai-1234567890abcdef";', reason: 'bad' }],
      ['src/upload.ts']
    );
    assert.equal(secretPatch.blocked, true);
    assert.equal(secretPatch.permissionLevel, 'LEVEL_3_RESTRICTED');

    const execPatch = validatePatchSafety(
      [{ relativePath: 'src/upload.ts', target: 'a', replacement: 'eval("1+1");', reason: 'bad' }],
      ['src/upload.ts']
    );
    assert.equal(execPatch.blocked, true);

    const authPatch = validatePatchSafety(
      [{ relativePath: 'firestore.rules', target: 'a', replacement: 'allow read: if request.auth != null;', reason: 'rule' }],
      ['firestore.rules']
    );
    assert.equal(authPatch.blocked, false);
    assert.equal(authPatch.requiresOwnerApproval, true);
    assert.equal(authPatch.permissionLevel, 'LEVEL_2_OWNER_APPROVAL');
  });

  it('inspects allowed files, excludes .env, refuses unverified hypotheses, prepares isolated Git branch patch, detects conflicts, and rolls back safely', () => {
    const fx = initIsolatedRepo();
    try {
      const orch = new HokageOrchestrator({ storePath: fx.tasksPath, maxConcurrentActive: 5 });
      const { task: hkTask } = orch.createTask({
        source: 'bug-hunter:backend:upload',
        description: 'Null pointer when file is undefined in src/upload.ts',
        relatedFiles: ['src/upload.ts'],
      });
      const cf1 = new CodeFixerService({
        repoRoot: fx.repoDir,
        storePath: fx.storePath,
        orchestrator: orch,
      });

      // Controlled inspection excludes .env and path traversal
      const inspected = cf1.inspectSourceFiles(['src/upload.ts', '.env', '../escape.ts']);
      assert.equal(inspected[0].included, true);
      assert.equal(inspected[1].included, false);
      assert.equal(inspected[2].included, false);

      // Receive task from HOKAGE
      const task = cf1.createTask({
        hokageTaskId: hkTask.id,
        relatedIssueId: 'bh-test-1',
        problemSummary: 'Null pointer when file is undefined',
        affectedFiles: ['src/upload.ts'],
      });
      assert.equal(task.permissionLevel, 'LEVEL_1_LOW_RISK');

      // Overlapping task flags conflict
      const conflictTask = cf1.createTask({
        problemSummary: 'Concurrent edit on upload',
        affectedFiles: ['src/upload.ts'],
      });
      assert.equal(conflictTask.hasConflict, true);

      // Refuses unverified hypothesis
      assert.throws(
        () =>
          cf1.prepareIsolatedPatch(task.repairTaskId, {
            diagnosis: {
              problemSummary: 'Guess only',
              rootCause: 'Maybe something in upload',
              confidenceLevel: 'UNVERIFIED_HYPOTHESIS',
              confidenceScore: 0.2,
              affectedFiles: ['src/upload.ts'],
              proposedSolution: 'Try changing return',
            },
            edits: [{ relativePath: 'src/upload.ts', target: 'return file.name;', replacement: 'return file?.name ?? "";', reason: 'guard' }],
            patchSummary: 'Speculative fix',
          }),
        /unverified hypothesis/i
      );

      // Fails cleanly when target snippet does not match
      const badTask = cf1.createTask({
        problemSummary: 'Snippet mismatch test',
        affectedFiles: ['src/upload.ts'],
      });
      assert.throws(
        () =>
          cf1.prepareIsolatedPatch(badTask.repairTaskId, {
            diagnosis: {
              problemSummary: 'Confirmed mismatch',
              rootCause: 'Wrong target line',
              confidenceLevel: 'CONFIRMED',
              confidenceScore: 0.9,
              affectedFiles: ['src/upload.ts'],
              proposedSolution: 'Replace nonexistent text',
            },
            edits: [{ relativePath: 'src/upload.ts', target: 'DOES_NOT_EXIST', replacement: 'x', reason: 'test' }],
            patchSummary: 'Invalid target patch',
          }),
        /not found/i
      );
      assert.equal(cf1.getTask(badTask.repairTaskId)?.status, 'FAILED');

      // Prepare real isolated Git branch patch for LEVEL_1 confirmed bug
      const ready = cf1.prepareIsolatedPatch(task.repairTaskId, {
        diagnosis: {
          problemSummary: 'Missing null guard on file.name',
          rootCause: 'file parameter can be undefined when upload is empty',
          confidenceLevel: 'CONFIRMED',
          confidenceScore: 0.95,
          evidence: ['TypeError at src/upload.ts:2'],
          affectedFiles: ['src/upload.ts'],
          affectedFunctionality: ['file upload naming'],
          proposedSolution: 'Use optional chaining with empty string fallback.',
          potentialSideEffects: ['Empty string returned when file absent'],
          requiredTests: ['upload.test.ts'],
          aiAssisted: false,
        },
        edits: [
          {
            relativePath: 'src/upload.ts',
            target: 'return file.name;',
            replacement: 'return file?.name ?? "";',
            reason: 'Prevent TypeError when file is missing',
          },
        ],
        patchSummary: 'Add null guard in readName',
      });

      assert.equal(ready.task.status, 'READY_FOR_TESTING');
      assert.ok(ready.patch.repairBranch?.startsWith('shinobi-fix/'));
      assert.ok(ready.patch.diff.includes('file?.name ?? ""'));

      // Original working tree MUST remain completely untouched!
      const originalFile = fs.readFileSync(path.join(fx.repoDir, 'src', 'upload.ts'), 'utf8');
      assert.equal(originalFile.includes('return file.name;'), true);

      // Restart recovery loads task + patch history from disk
      const cf2 = new CodeFixerService({
        repoRoot: fx.repoDir,
        storePath: fx.storePath,
        orchestrator: orch,
      });
      assert.ok(cf2.getPatch(ready.patch.patchId));

      // Rollback deletes isolated repair branch cleanly
      const rolled = cf2.rollbackPatch(ready.patch.patchId, 'Test rollback');
      assert.ok(rolled.rolledBackAt);
      assert.equal(cf2.getTask(task.repairTaskId)?.status, 'ROLLED_BACK');

      // Cancel task cleanly
      const cancelled = cf2.cancelTask(conflictTask.repairTaskId, 'No longer needed');
      assert.equal(cancelled.status, 'CANCELLED');
    } finally {
      fx.cleanup();
    }
  });

  it('enforces owner-only /api/owner/code-fixer/* routes and blocks students (403)', async () => {
    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/code-fixer/status`);
      assert.equal(unauth.status, 401);

      const student = await fetch(`${srv.baseUrl}/api/owner/code-fixer/patches`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const route of ['/code-fixer/status', '/code-fixer/tasks', '/code-fixer/patches']) {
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
