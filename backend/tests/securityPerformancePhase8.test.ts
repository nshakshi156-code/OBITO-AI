import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import {
  SecurityGuardService,
  scanFirebaseRules,
  scanLogSampleForPrivacyLeaks,
  scanTextForSecrets,
} from '../src/services/securityGuardService';
import { PerformanceMasterService } from '../src/services/performanceMasterService';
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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 8 SECURITY GUARD & PERFORMANCE MASTER', () => {
  it('SECURITY GUARD detects secrets without leaking values, flags permissive Firebase rules, and catches privacy log leaks', () => {
    const secretFixture = 'const apiKey = "xai-9999999999999999";\nconst password = "superSecretValue";';
    const secretFindings = scanTextForSecrets(secretFixture, 'fixture/app.ts');
    assert.equal(secretFindings.length, 2);
    assert.equal(JSON.stringify(secretFindings).includes('xai-9999999999999999'), false);
    assert.equal(JSON.stringify(secretFindings).includes('superSecretValue'), false);

    const ruleFindings = scanFirebaseRules('match /users/{uid} {\n  allow read, write: if true;\n}');
    assert.equal(ruleFindings.length, 1);
    assert.equal(ruleFindings[0].severity, 'CRITICAL');
    assert.equal(ruleFindings[0].requiresOwnerApproval, true);

    const privacyFindings = scanLogSampleForPrivacyLeaks('User login email=student@example.com');
    assert.equal(privacyFindings.length, 1);
    assert.equal(privacyFindings[0].category, 'privacy');
  });

  it('SECURITY GUARD persists findings, deduplicates, and reports CRITICAL/HIGH findings to HOKAGE', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-sg-'));
    try {
      const orch = new HokageOrchestrator({ storePath: path.join(tmpDir, 'hk.json'), maxConcurrentActive: 5 });
      const sg1 = new SecurityGuardService({
        storePath: path.join(tmpDir, 'sg.json'),
        repoRoot: tmpDir,
        orchestrator: orch,
      });
      const f1 = sg1.recordFinding({
        severity: 'CRITICAL',
        category: 'secret',
        affectedComponent: 'fixture/key.ts',
        evidence: 'Rule XAI_API_KEY matched at line 1 [VALUE REDACTED]',
        riskExplanation: 'Exposed API key.',
        recommendedMitigation: 'Rotate key.',
        confidence: 'high',
        requiresOwnerApproval: true,
        verificationStatus: 'OPEN',
      });
      const f2 = sg1.recordFinding({
        severity: 'CRITICAL',
        category: 'secret',
        affectedComponent: 'fixture/key.ts',
        evidence: 'Rule XAI_API_KEY matched at line 1 [VALUE REDACTED]',
        riskExplanation: 'Exposed API key.',
        recommendedMitigation: 'Rotate key.',
        confidence: 'high',
        requiresOwnerApproval: true,
        verificationStatus: 'OPEN',
      });
      assert.equal(f1.findingId, f2.findingId);
      assert.ok(f1.relatedTaskId);
      assert.equal(orch.listTasks().length, 1);

      const sg2 = new SecurityGuardService({
        storePath: path.join(tmpDir, 'sg.json'),
        repoRoot: tmpDir,
        orchestrator: orch,
      });
      assert.equal(sg2.listFindings().length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('PERFORMANCE MASTER records metrics, ignores isolated fluctuations, detects repeated slow endpoints & high memory, deduplicates, and persists', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-pm-'));
    try {
      const orch = new HokageOrchestrator({ storePath: path.join(tmpDir, 'hk.json'), maxConcurrentActive: 5 });
      const pm1 = new PerformanceMasterService({
        storePath: path.join(tmpDir, 'pm.json'),
        thresholds: { slowRequestMs: 1000, repeatedSlowCount: 3, highMemoryRssMb: 800, highErrorRatePercent: 50, minRequestsForErrorRate: 10 },
        orchestrator: orch,
      });

      // Two slow hits should NOT trigger anomaly yet
      assert.equal(pm1.recordRequestMetric({ method: 'GET', route: '/api/library', statusCode: 200, durationMs: 1200 }), null);
      assert.equal(pm1.recordRequestMetric({ method: 'GET', route: '/api/library', statusCode: 200, durationMs: 1300 }), null);

      // Third slow hit triggers SLOW_ENDPOINT anomaly
      const slowAnomaly = pm1.recordRequestMetric({ method: 'GET', route: '/api/library', statusCode: 200, durationMs: 1400 });
      assert.ok(slowAnomaly);
      assert.equal(slowAnomaly?.type, 'SLOW_ENDPOINT');

      // High memory snapshot triggers HIGH_MEMORY anomaly
      const memRes = pm1.sampleProcessMemory(950);
      assert.ok(memRes.anomaly);
      assert.equal(memRes.anomaly?.type, 'HIGH_MEMORY');

      // Restart recovery
      const pm2 = new PerformanceMasterService({
        storePath: path.join(tmpDir, 'pm.json'),
        orchestrator: orch,
      });
      assert.equal(pm2.listAnomalies().length, 2);
      assert.equal(pm2.getMetricsSummary().totalRecordedRequests, 3);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces owner-only access on /api/owner/security/* and /api/owner/performance/*', async () => {
    const srv = await startOwnerServer();
    try {
      const unauthSec = await fetch(`${srv.baseUrl}/api/owner/security/status`);
      assert.equal(unauthSec.status, 401);
      const studentPerf = await fetch(`${srv.baseUrl}/api/owner/performance/metrics`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(studentPerf.status, 403);

      for (const route of [
        '/security/status',
        '/security/findings',
        '/performance/status',
        '/performance/metrics',
        '/performance/anomalies',
        '/performance/history',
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
