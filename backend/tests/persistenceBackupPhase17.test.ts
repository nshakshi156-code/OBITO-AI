import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import { AutonomousBackupService } from '../src/services/autonomousBackupService';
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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 17 PERSISTENT DB, MIGRATION & BACKUP', () => {
  it('creates checksummed backup excluding secrets, previews restore, passes isolated restore drill, detects tampering, and builds migration plan', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-bkp-'));
    try {
      fs.writeFileSync(
        path.join(tmpDir, 'hokage-tasks.json'),
        JSON.stringify([
          { id: 'hk-1', description: 'Task 1', apiKey: 'should-never-be-backed-up' },
          { id: 'hk-2', description: 'Task 2' },
          { id: 'hk-1', description: 'Duplicate ID check' },
        ]),
        'utf8'
      );

      const svc = new AutonomousBackupService({ dataDir: tmpDir, maxBackups: 5 });

      // Migration plan detects 3 records and 1 duplicate ID; livePostgresVerified is honestly false
      const plan = svc.planJsonToPostgresMigration();
      assert.equal(plan.totalFiles, 1);
      assert.equal(plan.totalRecords, 3);
      assert.equal(plan.duplicateCount, 1);
      assert.equal(plan.livePostgresVerified, false);

      // Backup excludes secret field values
      const bkp = svc.createBackup();
      assert.equal(bkp.totalRecords, 3);
      const archiveContent = fs.readFileSync(bkp.archivePath, 'utf8');
      assert.equal(archiveContent.includes('should-never-be-backed-up'), false);
      assert.equal(archiveContent.includes('[EXCLUDED_FROM_BACKUP]'), true);

      // Preview confirms integrity
      const preview = svc.previewRestore(bkp.backupId);
      assert.equal(preview.integrityValid, true);

      // Isolated restore drill verifies record count and records timestamp
      const drill = svc.runIsolatedRestoreDrill(bkp.backupId);
      assert.equal(drill.success, true);
      assert.equal(drill.restoredRecords, 3);
      assert.ok(svc.getStatus().lastVerifiedRestoreAt);

      // Tampering is detected and blocks restore drill
      fs.writeFileSync(bkp.archivePath, `${archiveContent}\n// tampered`, 'utf8');
      const badPreview = svc.previewRestore(bkp.backupId);
      assert.equal(badPreview.integrityValid, false);
      assert.throws(() => svc.runIsolatedRestoreDrill(bkp.backupId), /invalid SHA-256/);

      // Original source JSON file is NEVER deleted
      assert.equal(fs.existsSync(path.join(tmpDir, 'hokage-tasks.json')), true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces owner-only access on /api/owner/persistence/* routes and blocks students (403)', async () => {
    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/persistence/status`);
      assert.equal(unauth.status, 401);
      const student = await fetch(`${srv.baseUrl}/api/owner/persistence/backups`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const route of ['/persistence/status', '/persistence/backups', '/persistence/migration-plan']) {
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
