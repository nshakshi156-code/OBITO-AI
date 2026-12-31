import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import {
  AutonomousRepairWorkflowService,
  classifyIncidentRisk,
  getRoutingPlan,
} from '../src/services/autonomousRepairWorkflowService';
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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 11 AUTONOMOUS REPAIR WORKFLOW', () => {
  it('routes incidents to the right multi-agent pipeline and classifies 4 risk levels accurately', () => {
    assert.deepEqual(getRoutingPlan('UI_ISSUE'), ['bug-hunter', 'ui-inspector', 'code-fixer', 'test-engineer']);
    assert.deepEqual(getRoutingPlan('AUTHENTICATION_ISSUE'), ['bug-hunter', 'security-guard', 'firebase-spec', 'code-fixer', 'test-engineer']);
    assert.deepEqual(getRoutingPlan('BUILD_ISSUE'), ['build-master', 'code-fixer', 'test-engineer', 'build-master']);
    assert.deepEqual(getRoutingPlan('SECURITY_ISSUE'), ['security-guard', 'code-fixer', 'test-engineer', 'security-guard']);

    assert.equal(classifyIncidentRisk('UI_ISSUE', 'Typo in button label', ['app/index.tsx']).riskLevel, 'LEVEL_1_LOW_RISK');
    assert.equal(classifyIncidentRisk('PERFORMANCE_ISSUE', 'Slow endpoint', ['backend/src/routes/a.ts']).riskLevel, 'LEVEL_2_MEDIUM_RISK');
    assert.equal(classifyIncidentRisk('AUTHENTICATION_ISSUE', 'Token check bug', ['backend/src/middleware/authMiddleware.ts']).riskLevel, 'LEVEL_3_HIGH_RISK');
    assert.equal(classifyIncidentRisk('SECURITY_ISSUE', 'Credential exposure in config', []).riskLevel, 'LEVEL_4_CRITICAL');
  });

  it('handles full workflow: duplicate grouping, PASS verification, FAIL rejection, rollback, approval enforcement, and restart recovery', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-wf-'));
    try {
      const orch = new HokageOrchestrator({ storePath: path.join(tmpDir, 'hk.json'), maxConcurrentActive: 20 });
      const wf1 = new AutonomousRepairWorkflowService({
        storePath: path.join(tmpDir, 'wf.json'),
        orchestrator: orch,
        maxRetries: 2,
      });

      // Scenario 1: Frontend LOW RISK incident -> ASSIGNED -> VERIFIED
      const s1 = wf1.submitIncident({
        source: 'bug-hunter',
        category: 'UI_ISSUE',
        affectedModule: 'DASHBOARD',
        affectedService: 'frontend',
        summary: 'Button text clipped on small screen',
        affectedFiles: ['app/dashboard/index.tsx'],
      });
      assert.equal(s1.incident.state, 'ASSIGNED');
      assert.equal(s1.deduplicated, false);

      const verified = wf1.linkPatchAndTestResult({
        incidentId: s1.incident.incidentId,
        patchId: 'patch-sim-1',
        testRunId: 'te-sim-1',
        testStatus: 'PASS',
      });
      assert.equal(verified.state, 'VERIFIED');

      // Scenario 7: Duplicate incident grouped
      const s2 = wf1.submitIncident({
        source: 'backend-monitor',
        category: 'BACKEND_ISSUE',
        affectedModule: 'api',
        affectedService: 'backend',
        summary: 'Unhandled 500 in missions endpoint',
      });
      const dup = wf1.submitIncident({
        source: 'backend-monitor',
        category: 'BACKEND_ISSUE',
        affectedModule: 'api',
        affectedService: 'backend',
        summary: 'Unhandled 500 in missions endpoint',
      });
      assert.equal(dup.deduplicated, true);
      assert.equal(dup.incident.occurrenceCount, 2);

      // Scenario 5: Patch fails testing -> FAILED
      const failed = wf1.linkPatchAndTestResult({
        incidentId: s2.incident.incidentId,
        patchId: 'patch-sim-2',
        testRunId: 'te-sim-2',
        testStatus: 'FAIL',
      });
      assert.equal(failed.state, 'FAILED');

      // Scenario 6: Rollback transitions safely -> ROLLED_BACK
      const rolled = wf1.triggerRollback(verified.incidentId, 'Post-repair regression detected');
      assert.equal(rolled.state, 'ROLLED_BACK');

      // Scenario 3 & 4: Security / Auth issues require owner approval
      const sec = wf1.submitIncident({
        source: 'security-guard',
        category: 'SECURITY_ISSUE',
        affectedModule: 'auth',
        affectedService: 'backend',
        summary: 'Weak token validation check',
      });
      assert.equal(sec.incident.state, 'WAITING_FOR_APPROVAL');
      assert.ok(sec.incident.approvalId);

      const approved = wf1.decideApproval(
        sec.incident.approvalId!,
        { decision: 'APPROVE', note: 'Approved for isolated branch repair.' },
        'owner-uid-999'
      );
      assert.equal(approved.approval.status, 'APPROVED');
      assert.equal(approved.incident?.state, 'APPROVED');

      // Scenario 9: Backend restart recovery
      const wf2 = new AutonomousRepairWorkflowService({
        storePath: path.join(tmpDir, 'wf.json'),
        orchestrator: orch,
      });
      assert.equal(wf2.listIncidents().length, 3);
      assert.equal(wf2.getIncident(rolled.incidentId)?.state, 'ROLLED_BACK');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('Scenario 8 & 10: blocks when required specialist is unavailable and denies students (403)', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-wf-blk-'));
    try {
      const orch = new HokageOrchestrator({ storePath: path.join(tmpDir, 'hk.json'), maxConcurrentActive: 5 });
      const original = orch.getAgent('build-master')!;
      const prev = original.operational;
      original.operational = false;
      try {
        const wf = new AutonomousRepairWorkflowService({
          storePath: path.join(tmpDir, 'wf.json'),
          orchestrator: orch,
        });
        const inc = wf.submitIncident({
          source: 'build-master',
          category: 'BUILD_ISSUE',
          affectedModule: 'android',
          affectedService: 'build',
          summary: 'Gradle compile failed',
        });
        assert.equal(inc.incident.state, 'BLOCKED');
      } finally {
        original.operational = prev;
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/repairs/workflow`);
      assert.equal(unauth.status, 401);
      const student = await fetch(`${srv.baseUrl}/api/owner/repairs/incidents`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const route of ['/repairs/workflow', '/repairs/incidents', '/repairs/approvals']) {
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
