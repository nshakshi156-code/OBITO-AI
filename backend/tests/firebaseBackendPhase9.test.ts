import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import { BackendMonitorService } from '../src/services/backendMonitorService';
import { FirebaseSpecialistService } from '../src/services/firebaseSpecialistService';
import { HokageOrchestrator } from '../src/services/hokageOrchestratorService';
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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 9 FIREBASE SPECIALIST & BACKEND MONITOR', () => {
  it('FIREBASE SPECIALIST reports unconfigured services honestly, deduplicates findings, escalates HIGH/CRITICAL to HOKAGE, and persists', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-fb-'));
    try {
      const orch = new HokageOrchestrator({ storePath: path.join(tmpDir, 'hk.json'), maxConcurrentActive: 5 });
      const fb1 = new FirebaseSpecialistService({
        storePath: path.join(tmpDir, 'fb.json'),
        repoRoot: tmpDir,
        orchestrator: orch,
      });

      const health = fb1.getHealth();
      assert.equal(health.services.backup, 'NOT CONFIGURED');
      assert.equal(health.backupReport.restoreTested, false);

      const f1 = fb1.recordFinding({
        firebaseService: 'firestore',
        affectedComponent: 'users-collection',
        errorCategory: 'PERMISSION_DENIED',
        evidence: 'permission-denied Bearer secret-token-value',
        severity: 'HIGH',
        rootCauseHypothesis: 'Missing owner UID check on write.',
        confidence: 'high',
        recommendedResolution: 'Review firestore.rules with owner approval.',
        verificationStatus: 'OPEN',
      });
      assert.equal(f1.evidence.includes('secret-token-value'), false);
      assert.ok(f1.relatedTaskId);

      // Duplicate is suppressed
      const f2 = fb1.recordFinding({
        firebaseService: 'firestore',
        affectedComponent: 'users-collection',
        errorCategory: 'PERMISSION_DENIED',
        evidence: 'permission-denied Bearer secret-token-value',
        severity: 'HIGH',
        rootCauseHypothesis: 'Missing owner UID check on write.',
        confidence: 'high',
        recommendedResolution: 'Review firestore.rules with owner approval.',
        verificationStatus: 'OPEN',
      });
      assert.equal(f1.findingId, f2.findingId);
      assert.equal(orch.listTasks().length, 1);

      const fb2 = new FirebaseSpecialistService({
        storePath: path.join(tmpDir, 'fb.json'),
        repoRoot: tmpDir,
        orchestrator: orch,
      });
      assert.equal(fb2.listFindings().length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('BACKEND MONITOR reports honest service states, deduplicates alerts, reuses BUG HUNTER scheduler, and persists', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-bm-'));
    try {
      const orch = new HokageOrchestrator({ storePath: path.join(tmpDir, 'hk.json'), maxConcurrentActive: 5 });
      const bm1 = new BackendMonitorService({
        storePath: path.join(tmpDir, 'bm.json'),
        orchestrator: orch,
      });

      const health = bm1.getHealth();
      assert.equal(health.services.database, 'NOT CONFIGURED');
      assert.equal(bm1.getStatus().reusesBugHunterScheduler, true);

      const a1 = bm1.recordAlert({
        service: 'api',
        severity: 'HIGH',
        summary: 'Elevated 500 error rate on /api/game-forge',
        state: 'DEGRADED',
      });
      const a2 = bm1.recordAlert({
        service: 'api',
        severity: 'HIGH',
        summary: 'Elevated 500 error rate on /api/game-forge',
        state: 'DEGRADED',
      });
      assert.equal(a1.alertId, a2.alertId);
      assert.equal(a2.frequency, 2);
      assert.ok(a1.relatedTaskId);

      const bm2 = new BackendMonitorService({
        storePath: path.join(tmpDir, 'bm.json'),
        orchestrator: orch,
      });
      assert.equal(bm2.listAlerts().length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces owner-only access on /api/owner/firebase/* and /api/owner/backend/*', async () => {
    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/firebase/health`);
      assert.equal(unauth.status, 401);
      const student = await fetch(`${srv.baseUrl}/api/owner/backend/health`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const route of [
        '/firebase/status',
        '/firebase/health',
        '/firebase/findings',
        '/backend/status',
        '/backend/health',
        '/backend/metrics',
        '/backend/alerts',
      ]) {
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
