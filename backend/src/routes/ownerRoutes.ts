import { Router, type Request, type Response } from 'express';
import { z } from 'zod';

import {
  appendOwnerAudit,
  getOwnerAuditLog,
  requireOwnerAuth,
  type OwnerAuthenticatedRequest,
} from '../middleware/ownerAuthMiddleware';
import { SESSION_COOKIE_NAME } from '../middleware/authMiddleware';
import { getFirebaseAdminStatus } from '../services/firebaseAdminService';
import {
  hokageOrchestrator,
  type TaskStatus,
} from '../services/hokageOrchestratorService';
import { grokIntelligenceService } from '../services/grokIntelligenceService';
import { geminiIntelligenceService } from '../services/geminiIntelligenceService';
import { bugHunterService } from '../services/bugHunterService';
import { codeFixerService } from '../services/codeFixerService';
import { testEngineerService } from '../services/testEngineerService';
import { securityGuardService } from '../services/securityGuardService';
import { performanceMasterService } from '../services/performanceMasterService';
import { firebaseSpecialistService } from '../services/firebaseSpecialistService';
import { backendMonitorService } from '../services/backendMonitorService';
import { uiInspectorService } from '../services/uiInspectorService';
import { buildMasterService } from '../services/buildMasterService';
import { autonomousRepairWorkflowService } from '../services/autonomousRepairWorkflowService';
import { releaseManagerService } from '../services/releaseManagerService';
import { autonomousBackupService } from '../services/autonomousBackupService';
import { autonomousMonitoringWorker } from '../services/autonomousMonitoringWorker';
import {
  ownerDashboardHandler,
  ownerDecideHandler,
  ownerResolveAppealHandler,
} from '../controllers/akatsukiSafetyController';
import { getOwnerQualityDashboard } from '../services/aiQualityEngine';
import {
  getOwnerContinuousImprovementDashboard,
  updateFeedbackStatus,
} from '../services/feedbackImprovementService';
import {
  getOwnerQuotaDashboard,
  updateQuotaConfig,
} from '../services/geminiApiLimitEngine';
import {
  getSentinelDashboard,
  restrictAccount,
  revokeSession,
  setMaintenanceMode,
} from '../services/shinobiSentinelService';
import { getScalabilityDashboard } from '../services/scalabilityEngine';

const AGENT_ROSTER = [
  { id: 'hokage', name: 'HOKAGE', role: 'Orchestrator & Policy Gate', mode: 'dry-run' },
  { id: 'bug-hunter', name: 'BUG HUNTER', role: 'Error & Crash Detection', mode: 'standby' },
  { id: 'code-fixer', name: 'CODE FIXER', role: 'Patch Proposal (Branch Only)', mode: 'standby' },
  { id: 'test-engineer', name: 'TEST ENGINEER', role: 'Test & Type Verification', mode: 'standby' },
  { id: 'security-guard', name: 'SECURITY GUARD', role: 'Security Review & Veto', mode: 'standby' },
  { id: 'perf-master', name: 'PERFORMANCE MASTER', role: 'Bundle & Latency Monitor', mode: 'standby' },
  { id: 'firebase-spec', name: 'FIREBASE SPECIALIST', role: 'Firebase & Rules Audit', mode: 'standby' },
  { id: 'ui-inspector', name: 'UI INSPECTOR', role: 'Mobile & Touch Target Audit', mode: 'standby' },
  { id: 'build-master', name: 'BUILD MASTER', role: 'Expo & APK Build Monitor', mode: 'standby' },
];

export function createOwnerRouter(authMiddleware = requireOwnerAuth) {
  const router = Router();

  // Every single owner endpoint requires verified owner authorization.
  // No public owner registration endpoint exists by design.
  router.use(authMiddleware);

  router.get('/session', (req: Request, res: Response) => {
    const owner = (req as OwnerAuthenticatedRequest).owner;
    res.json({
      role: 'owner',
      ownerUid: owner?.uid ?? null,
      verifiedAt: owner?.verifiedAt ?? null,
      autonomyMode: 'dry-run',
    });
  });

  router.get('/agents', (_req: Request, res: Response) => {
    res.json({
      agents: AGENT_ROSTER,
      autonomyLevel: 'LEVEL_2_OWNER_APPROVAL',
    });
  });

  router.get('/monitoring', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      firebase: getFirebaseAdminStatus(),
      uptimeSeconds: Math.round(process.uptime()),
      timestampIso: new Date().toISOString(),
    });
  });

  router.get('/reports', (_req: Request, res: Response) => {
    res.json({
      auditLog: getOwnerAuditLog(),
    });
  });

  router.get('/approvals', (_req: Request, res: Response) => {
    res.json({
      pending: [],
    });
  });

  router.post('/logout', (req: Request, res: Response) => {
    appendOwnerAudit({
      action: 'logout',
      route: req.originalUrl || req.path,
      method: req.method,
    });
    res.clearCookie(SESSION_COOKIE_NAME);
    res.json({ loggedOut: true });
  });

  // --- Phase 3: HOKAGE Orchestrator (Owner-Only) ---
  router.get('/orchestrator/status', (_req: Request, res: Response) => {
    res.json(hokageOrchestrator.getStatus());
  });

  router.get('/orchestrator/agents', (_req: Request, res: Response) => {
    res.json({ agents: hokageOrchestrator.listAgents() });
  });

  router.get('/orchestrator/agents/:id', (req: Request, res: Response) => {
    const agent = hokageOrchestrator.getAgent(req.params.id);
    if (!agent) {
      res.status(404).json({ error: 'Agent not found.' });
      return;
    }
    res.json({ agent });
  });

  router.get('/orchestrator/tasks', (_req: Request, res: Response) => {
    res.json({ tasks: hokageOrchestrator.listTasks() });
  });

  router.post('/orchestrator/tasks', (req: Request, res: Response) => {
    const { source, description, relatedFiles } = req.body as {
      source?: string;
      description?: string;
      relatedFiles?: string[];
    };
    try {
      const result = hokageOrchestrator.createTask({
        source: String(source ?? ''),
        description: String(description ?? ''),
        relatedFiles: Array.isArray(relatedFiles) ? relatedFiles.map(String) : undefined,
      });
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create task.' });
    }
  });

  router.get('/orchestrator/tasks/:id', (req: Request, res: Response) => {
    const task = hokageOrchestrator.getTask(req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.json({ task });
  });

  router.post('/orchestrator/tasks/:id/transition', (req: Request, res: Response) => {
    const { nextStatus, note } = req.body as { nextStatus?: TaskStatus; note?: string };
    try {
      const task = hokageOrchestrator.transitionTask(req.params.id, nextStatus as TaskStatus, note);
      res.json({ task });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid transition.' });
    }
  });

  router.post('/orchestrator/tasks/:id/message', (req: Request, res: Response) => {
    try {
      const task = hokageOrchestrator.addAgentMessage(req.params.id, req.body);
      res.json({ task });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid message.' });
    }
  });

  router.post('/orchestrator/tasks/:id/cancel', (req: Request, res: Response) => {
    const { reason } = (req.body ?? {}) as { reason?: string };
    try {
      const task = hokageOrchestrator.cancelTask(req.params.id, reason);
      res.json({ task });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to cancel task.' });
    }
  });

  // --- Phase 16: Primary Gemini Intelligence Service (Owner-Only) ---
  router.get('/gemini/status', (_req: Request, res: Response) => {
    res.json(geminiIntelligenceService.getStatus());
  });

  router.get('/gemini/models', (_req: Request, res: Response) => {
    res.json(geminiIntelligenceService.getModelsInfo());
  });

  router.get('/gemini/usage', (_req: Request, res: Response) => {
    res.json(geminiIntelligenceService.getUsageSummary());
  });

  router.get('/gemini/history', (_req: Request, res: Response) => {
    res.json({ history: geminiIntelligenceService.getRequestLog() });
  });

  router.get('/gemini/profiles', (_req: Request, res: Response) => {
    res.json({ profiles: geminiIntelligenceService.listProfiles() });
  });

  router.put('/gemini/config', (req: Request, res: Response) => {
    try {
      const status = geminiIntelligenceService.updateConfig(req.body);
      appendOwnerAudit({
        action: 'grok_config_updated',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: 'gemini_config_updated',
      });
      res.json(status);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid Gemini configuration.',
      });
    }
  });

  router.post('/gemini/analyze/:taskId', async (req: Request, res: Response) => {
    const task = hokageOrchestrator.getTask(req.params.taskId);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    try {
      const result = await geminiIntelligenceService.analyzeTask({
        taskId: task.id,
        agentId: task.assignedAgent,
        problemDescription: task.description,
        codeExcerpts: Array.isArray(req.body?.codeExcerpts) ? req.body.codeExcerpts.map(String) : undefined,
        errorMessages: Array.isArray(req.body?.errorMessages) ? req.body.errorMessages.map(String) : undefined,
      });
      hokageOrchestrator.addAgentMessage(task.id, {
        fromAgent: task.assignedAgent,
        summary: `Gemini Diagnosis (${result.diagnosis.confidence}): ${result.diagnosis.problemSummary}`,
      });
      res.json(result);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Gemini analysis failed.',
      });
    }
  });

  // --- Phase 4 (Legacy): Grok / xAI Intelligence (Retained for Rollback Compatibility) ---
  router.get('/ai/status', (_req: Request, res: Response) => {
    res.json(geminiIntelligenceService.getStatus());
  });

  router.get('/ai/profiles', (_req: Request, res: Response) => {
    res.json({ profiles: geminiIntelligenceService.listProfiles() });
  });

  router.get('/ai/logs', (_req: Request, res: Response) => {
    res.json({ logs: geminiIntelligenceService.getRequestLog() });
  });

  router.get('/grok/status', (_req: Request, res: Response) => {
    res.json(grokIntelligenceService.getStatus());
  });

  router.get('/grok/models', (_req: Request, res: Response) => {
    res.json(grokIntelligenceService.getModelsInfo());
  });

  router.get('/grok/usage', (_req: Request, res: Response) => {
    res.json(grokIntelligenceService.getUsageSummary());
  });

  router.get('/grok/history', (_req: Request, res: Response) => {
    res.json({ history: grokIntelligenceService.getRequestLog() });
  });

  router.put('/grok/config', (req: Request, res: Response) => {
    try {
      const status = grokIntelligenceService.updateConfig(req.body);
      appendOwnerAudit({
        action: 'grok_config_updated',
        route: req.originalUrl || req.path,
        method: req.method,
      });
      res.json(status);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid Grok configuration.',
      });
    }
  });

  router.post('/ai/analyze/:taskId', async (req: Request, res: Response) => {
    const task = hokageOrchestrator.getTask(req.params.taskId);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    try {
      const result = await grokIntelligenceService.analyzeTask({
        taskId: task.id,
        agentId: task.assignedAgent,
        problemDescription: task.description,
        codeExcerpts: Array.isArray(req.body?.codeExcerpts) ? req.body.codeExcerpts.map(String) : undefined,
        errorMessages: Array.isArray(req.body?.errorMessages) ? req.body.errorMessages.map(String) : undefined,
      });
      hokageOrchestrator.addAgentMessage(task.id, {
        fromAgent: task.assignedAgent,
        summary: `Diagnosis (${result.diagnosis.confidence}): ${result.diagnosis.problemSummary}`,
      });
      res.json(result);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Grok analysis failed.',
      });
    }
  });

  // --- Phase 5: BUG HUNTER Error Detection Agent (Owner-Only) ---
  router.get('/bug-hunter/status', (_req: Request, res: Response) => {
    res.json(bugHunterService.getStatus());
  });

  router.get('/bug-hunter/report', (_req: Request, res: Response) => {
    res.json(bugHunterService.getReport());
  });

  router.get('/bug-hunter/issues', (_req: Request, res: Response) => {
    res.json({ issues: bugHunterService.listIssues() });
  });

  router.get('/bug-hunter/issues/:id', (req: Request, res: Response) => {
    const issue = bugHunterService.getIssue(req.params.id);
    if (!issue) {
      res.status(404).json({ error: 'Issue not found.' });
      return;
    }
    res.json({ issue });
  });

  router.post('/bug-hunter/report', (req: Request, res: Response) => {
    try {
      const result = bugHunterService.ingestError(req.body);
      appendOwnerAudit({
        action: 'bug_hunter_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `ingest:${result.issue.issueId}`,
      });
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid bug report.' });
    }
  });

  router.post('/bug-hunter/issues/:id/investigate', async (req: Request, res: Response) => {
    try {
      const issue = await bugHunterService.investigateIssue(req.params.id);
      appendOwnerAudit({
        action: 'bug_hunter_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `investigate:${issue.issueId}`,
      });
      res.json({ issue });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to investigate issue.' });
    }
  });

  router.post('/bug-hunter/issues/:id/resolve', (req: Request, res: Response) => {
    const { note } = (req.body ?? {}) as { note?: string };
    try {
      const issue = bugHunterService.resolveIssue(req.params.id, note);
      appendOwnerAudit({
        action: 'bug_hunter_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `resolve:${issue.issueId}`,
      });
      res.json({ issue });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to resolve issue.' });
    }
  });

  router.post('/bug-hunter/scheduler/pause', (req: Request, res: Response) => {
    appendOwnerAudit({
      action: 'bug_hunter_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: 'scheduler_pause',
    });
    res.json(bugHunterService.pauseScheduler());
  });

  router.post('/bug-hunter/scheduler/resume', (req: Request, res: Response) => {
    appendOwnerAudit({
      action: 'bug_hunter_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: 'scheduler_resume',
    });
    res.json(bugHunterService.resumeScheduler());
  });

  router.post('/bug-hunter/scheduler/run', async (req: Request, res: Response) => {
    const result = await bugHunterService.runMonitoringCycle();
    appendOwnerAudit({
      action: 'bug_hunter_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: `scheduler_run:${result.status}`,
    });
    res.json({ result, scheduler: bugHunterService.getSchedulerStatus() });
  });

  // --- Phase 6: CODE FIXER Autonomous Repair Agent (Owner-Only) ---
  router.get('/code-fixer/status', (_req: Request, res: Response) => {
    res.json(codeFixerService.getStatus());
  });

  router.get('/code-fixer/tasks', (_req: Request, res: Response) => {
    res.json({ tasks: codeFixerService.listTasks() });
  });

  router.get('/code-fixer/tasks/:id', (req: Request, res: Response) => {
    const task = codeFixerService.getTask(req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Repair task not found.' });
      return;
    }
    res.json({ task });
  });

  router.post('/code-fixer/tasks', (req: Request, res: Response) => {
    try {
      const task = codeFixerService.createTask(req.body);
      appendOwnerAudit({
        action: 'code_fixer_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `create_task:${task.repairTaskId}`,
      });
      res.status(201).json({ task });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid repair task.' });
    }
  });

  router.post('/code-fixer/tasks/:id/prepare-patch', (req: Request, res: Response) => {
    try {
      const result = codeFixerService.prepareIsolatedPatch(req.params.id, req.body);
      appendOwnerAudit({
        action: 'code_fixer_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `prepare_patch:${result.patch.patchId}`,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to prepare patch.' });
    }
  });

  router.post('/code-fixer/tasks/:id/cancel', (req: Request, res: Response) => {
    const { reason } = (req.body ?? {}) as { reason?: string };
    try {
      const task = codeFixerService.cancelTask(req.params.id, reason);
      appendOwnerAudit({
        action: 'code_fixer_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `cancel:${task.repairTaskId}`,
      });
      res.json({ task });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to cancel task.' });
    }
  });

  router.get('/code-fixer/patches', (_req: Request, res: Response) => {
    res.json({ patches: codeFixerService.listPatches() });
  });

  router.get('/code-fixer/patches/:id', (req: Request, res: Response) => {
    const patch = codeFixerService.getPatch(req.params.id);
    if (!patch) {
      res.status(404).json({ error: 'Patch not found.' });
      return;
    }
    res.json({ patch });
  });

  router.post('/code-fixer/patches/:id/rollback', (req: Request, res: Response) => {
    const { reason } = (req.body ?? {}) as { reason?: string };
    try {
      const patch = codeFixerService.rollbackPatch(req.params.id, reason);
      appendOwnerAudit({
        action: 'code_fixer_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `rollback:${patch.patchId}`,
      });
      res.json({ patch });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to roll back patch.' });
    }
  });

  // --- Phase 7: TEST ENGINEER Verification Agent (Owner-Only) ---
  router.get('/test-engineer/status', (_req: Request, res: Response) => {
    res.json(testEngineerService.getStatus());
  });

  router.get('/test-engineer/coverage', (_req: Request, res: Response) => {
    res.json(testEngineerService.getCoverageSummary());
  });

  router.get('/test-engineer/runs', (_req: Request, res: Response) => {
    res.json({ runs: testEngineerService.listRuns() });
  });

  router.get('/test-engineer/runs/:id', (req: Request, res: Response) => {
    const run = testEngineerService.getRun(req.params.id);
    if (!run) {
      res.status(404).json({ error: 'Test run not found.' });
      return;
    }
    res.json({ run });
  });

  router.post('/test-engineer/verify/:patchId', async (req: Request, res: Response) => {
    try {
      const record = await testEngineerService.verifyPatch(req.params.patchId, {
        baselineFailureIds: Array.isArray(req.body?.baselineFailureIds)
          ? req.body.baselineFailureIds.map(String)
          : undefined,
      });
      appendOwnerAudit({
        action: 'test_engineer_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `verify:${req.params.patchId}:${record.verificationStatus}`,
      });
      res.json({ run: record });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to verify patch.' });
    }
  });

  router.post('/test-engineer/runs/:id/cancel', (req: Request, res: Response) => {
    const cancelled = testEngineerService.cancelRun(req.params.id);
    if (!cancelled) {
      res.status(404).json({ error: 'Active test run not found.' });
      return;
    }
    appendOwnerAudit({
      action: 'test_engineer_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: `cancel:${req.params.id}`,
    });
    res.json({ cancelled: true });
  });

  // --- Phase 8A: SECURITY GUARD (Owner-Only) ---
  router.get('/security/status', (_req: Request, res: Response) => {
    res.json(securityGuardService.getStatus());
  });

  router.get('/security/findings', (_req: Request, res: Response) => {
    res.json({ findings: securityGuardService.listFindings() });
  });

  router.get('/security/findings/:id', (req: Request, res: Response) => {
    const finding = securityGuardService.getFinding(req.params.id);
    if (!finding) {
      res.status(404).json({ error: 'Security finding not found.' });
      return;
    }
    res.json({ finding });
  });

  router.post('/security/scan', (req: Request, res: Response) => {
    const findings = securityGuardService.auditAuthAndApiConfig();
    appendOwnerAudit({
      action: 'security_guard_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: `scan:${findings.length}`,
    });
    res.json({ findings, status: securityGuardService.getStatus() });
  });

  // --- Phase 8B: PERFORMANCE MASTER (Owner-Only) ---
  router.get('/performance/status', (_req: Request, res: Response) => {
    res.json(performanceMasterService.getStatus());
  });

  router.get('/performance/metrics', (_req: Request, res: Response) => {
    res.json(performanceMasterService.getMetricsSummary());
  });

  router.get('/performance/anomalies', (_req: Request, res: Response) => {
    res.json({ anomalies: performanceMasterService.listAnomalies() });
  });

  router.get('/performance/history', (_req: Request, res: Response) => {
    res.json(performanceMasterService.getHistory());
  });

  router.post('/performance/sample', (req: Request, res: Response) => {
    const result = performanceMasterService.sampleProcessMemory();
    appendOwnerAudit({
      action: 'perf_master_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: 'sample_memory',
    });
    res.json(result);
  });

  // --- Phase 9A: FIREBASE SPECIALIST (Owner-Only) ---
  router.get('/firebase/status', (_req: Request, res: Response) => {
    res.json(firebaseSpecialistService.getStatus());
  });

  router.get('/firebase/health', (_req: Request, res: Response) => {
    res.json(firebaseSpecialistService.getHealth());
  });

  router.get('/firebase/findings', (_req: Request, res: Response) => {
    res.json({ findings: firebaseSpecialistService.listFindings() });
  });

  router.post('/firebase/audit', (req: Request, res: Response) => {
    const findings = firebaseSpecialistService.runConfigurationAudit();
    appendOwnerAudit({
      action: 'firebase_spec_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: `audit:${findings.length}`,
    });
    res.json({ findings, status: firebaseSpecialistService.getStatus() });
  });

  // --- Phase 9B: BACKEND MONITOR (Owner-Only) ---
  router.get('/backend/status', (_req: Request, res: Response) => {
    res.json(backendMonitorService.getStatus());
  });

  router.get('/backend/health', (_req: Request, res: Response) => {
    res.json(backendMonitorService.getHealth());
  });

  router.get('/backend/metrics', (_req: Request, res: Response) => {
    res.json(backendMonitorService.getMetrics());
  });

  router.get('/backend/alerts', (_req: Request, res: Response) => {
    res.json({ alerts: backendMonitorService.listAlerts() });
  });

  router.post('/backend/check', (req: Request, res: Response) => {
    const health = backendMonitorService.getHealth();
    appendOwnerAudit({
      action: 'backend_monitor_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: 'health_check',
    });
    res.json(health);
  });

  // --- Phase 10A: UI INSPECTOR (Owner-Only) ---
  router.get('/ui/status', (_req: Request, res: Response) => {
    res.json(uiInspectorService.getStatus());
  });

  router.get('/ui/findings', (_req: Request, res: Response) => {
    res.json({ findings: uiInspectorService.listFindings() });
  });

  router.get('/ui/inspection-history', (_req: Request, res: Response) => {
    res.json({ history: uiInspectorService.getHistory() });
  });

  router.post('/ui/inspect', (req: Request, res: Response) => {
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    const record = uiInspectorService.inspectFiles(
      entries.map((e: Record<string, unknown>) => ({
        file: String(e?.file ?? 'unknown'),
        module: String(e?.module ?? 'unknown'),
        source: String(e?.source ?? ''),
      }))
    );
    appendOwnerAudit({
      action: 'ui_inspector_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: `inspect:${record.filesScanned}`,
    });
    res.json(record);
  });

  // --- Phase 10B: BUILD MASTER (Owner-Only) ---
  router.get('/build/status', (_req: Request, res: Response) => {
    res.json(buildMasterService.getStatus());
  });

  router.get('/build/history', (_req: Request, res: Response) => {
    res.json({ history: buildMasterService.getHistory() });
  });

  router.get('/build/failures', (_req: Request, res: Response) => {
    res.json({ failures: buildMasterService.listFailures() });
  });

  router.post('/build/inspect', (req: Request, res: Response) => {
    const snapshot = buildMasterService.inspectBuildConfig();
    appendOwnerAudit({
      action: 'build_master_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: `inspect:${snapshot.issuesFound.length}`,
    });
    res.json(snapshot);
  });

  // --- Phase 11: Unified Autonomous Repair Workflow (Owner-Only) ---
  router.get('/repairs/workflow', (_req: Request, res: Response) => {
    res.json(autonomousRepairWorkflowService.getWorkflowSummary());
  });

  router.get('/repairs/incidents', (_req: Request, res: Response) => {
    res.json({ incidents: autonomousRepairWorkflowService.listIncidents() });
  });

  router.get('/repairs/incidents/:id', (req: Request, res: Response) => {
    const incident = autonomousRepairWorkflowService.getIncident(req.params.id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }
    res.json({ incident });
  });

  router.post('/repairs/incidents', (req: Request, res: Response) => {
    try {
      const result = autonomousRepairWorkflowService.submitIncident(req.body);
      appendOwnerAudit({
        action: 'repair_workflow_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `submit:${result.incident.incidentId}`,
      });
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid incident.' });
    }
  });

  router.get('/repairs/approvals', (_req: Request, res: Response) => {
    res.json({ approvals: autonomousRepairWorkflowService.listApprovals() });
  });

  router.post('/repairs/approvals/:id', (req: Request, res: Response) => {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'unknown-owner';
    try {
      const result = autonomousRepairWorkflowService.decideApproval(req.params.id, req.body, ownerUid);
      appendOwnerAudit({
        action: 'repair_workflow_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `approval:${req.params.id}:${result.approval.status}`,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to process approval.' });
    }
  });

  router.post('/repairs/incidents/:id/retry', (req: Request, res: Response) => {
    try {
      const incident = autonomousRepairWorkflowService.retryIncident(req.params.id, req.body?.note);
      appendOwnerAudit({
        action: 'repair_workflow_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `retry:${incident.incidentId}`,
      });
      res.json({ incident });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to retry incident.' });
    }
  });

  router.post('/repairs/incidents/:id/rollback', (req: Request, res: Response) => {
    try {
      const incident = autonomousRepairWorkflowService.triggerRollback(req.params.id, req.body?.reason);
      appendOwnerAudit({
        action: 'repair_workflow_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `rollback:${incident.incidentId}`,
      });
      res.json({ incident });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to roll back incident.' });
    }
  });

  router.post('/repairs/incidents/:id/cancel', (req: Request, res: Response) => {
    try {
      const incident = autonomousRepairWorkflowService.cancelIncident(req.params.id, req.body?.reason);
      appendOwnerAudit({
        action: 'repair_workflow_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `cancel:${incident.incidentId}`,
      });
      res.json({ incident });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to cancel incident.' });
    }
  });

  // --- Phase 12: Private Owner Command Centre Aggregated API ---
  const ownerSettingsSchema = z
    .object({
      autonomyLevel: z
        .enum([
          'LEVEL_0_MONITOR_ONLY',
          'LEVEL_1_INVESTIGATE',
          'LEVEL_2_PREPARE_REPAIRS',
          'LEVEL_3_VERIFIED_MAINTENANCE',
          'LEVEL_4_OWNER_CONTROLLED_DEPLOY',
        ])
        .optional(),
      monitoringIntervalMs: z.number().int().min(10_000).max(3_600_000).optional(),
      alertsEnabled: z.boolean().optional(),
      requireApprovalForSensitive: z.literal(true).optional(), // Cannot be disabled
    })
    .strict();

  let commandSettings = {
    autonomyLevel: 'LEVEL_2_PREPARE_REPAIRS' as const,
    monitoringIntervalMs: 60_000,
    alertsEnabled: true,
    requireApprovalForSensitive: true as const,
  };

  router.get('/command-centre/overview', (_req: Request, res: Response) => {
    const hokage = hokageOrchestrator.getStatus();
    const grok = geminiIntelligenceService.getStatus();
    const bugHunter = bugHunterService.getStatus();
    const codeFixer = codeFixerService.getStatus();
    const testEngineer = testEngineerService.getStatus();
    const security = securityGuardService.getStatus();
    const performance = performanceMasterService.getStatus();
    const firebase = firebaseSpecialistService.getHealth();
    const backend = backendMonitorService.getHealth();
    const ui = uiInspectorService.getStatus();
    const build = buildMasterService.getStatus();
    const workflow = autonomousRepairWorkflowService.getWorkflowSummary();

    const agents = [
      { id: 'hokage', name: 'HOKAGE', description: 'Central orchestrator & policy gate', implemented: true, operational: true, health: 'HEALTHY', activity: `${hokage.activeTasks} active task(s)` },
      { id: 'gemini-ai', name: 'GEMINI AI SERVICE', description: 'Primary Google Gemini reasoning provider', implemented: true, operational: grok.configured && grok.modelConfigured, health: grok.healthStatus, activity: `${grok.totalRequests} request(s)` },
      { id: 'bug-hunter', name: 'BUG HUNTER', description: 'Error detection & fingerprinting', implemented: true, operational: bugHunter.operational, health: 'HEALTHY', activity: `${bugHunter.openIssues} open issue(s)` },
      { id: 'code-fixer', name: 'CODE FIXER', description: 'Isolated Git branch patch repair', implemented: true, operational: codeFixer.operational, health: 'HEALTHY', activity: `${codeFixer.totalPatches} patch(es)` },
      { id: 'test-engineer', name: 'TEST ENGINEER', description: 'Independent verification runner', implemented: true, operational: testEngineer.operational, health: 'HEALTHY', activity: `${testEngineer.totalRuns} run(s)` },
      { id: 'security-guard', name: 'SECURITY GUARD', description: 'Secret, rules & privacy auditor', implemented: true, operational: security.operational, health: security.criticalCount > 0 ? 'DEGRADED' : 'HEALTHY', activity: `${security.totalFindings} finding(s)` },
      { id: 'perf-master', name: 'PERFORMANCE MASTER', description: 'Latency & memory anomaly monitor', implemented: true, operational: performance.operational, health: 'HEALTHY', activity: `${performance.totalAnomalies} anomaly(ies)` },
      { id: 'firebase-spec', name: 'FIREBASE SPECIALIST', description: 'Auth, Firestore & Storage diagnostics', implemented: true, operational: true, health: firebase.overallStatus, activity: `Admin SDK: ${firebase.overallStatus}` },
      { id: 'backend-monitor', name: 'BACKEND MONITOR', description: 'API, DB & worker health monitor', implemented: true, operational: true, health: backend.services.backend, activity: `DB: ${backend.services.database}` },
      { id: 'ui-inspector', name: 'UI INSPECTOR', description: '18-module static UI & a11y audit', implemented: true, operational: ui.operational, health: 'HEALTHY', activity: `${ui.totalFindings} finding(s)` },
      { id: 'build-master', name: 'BUILD MASTER', description: 'Expo, Gradle & artifact inspector', implemented: true, operational: build.operational, health: build.localAndroidSdkAvailable ? 'HEALTHY' : 'NOT CONFIGURED', activity: `${build.totalFailures} failure(s)` },
    ];

    res.json({
      generatedAt: new Date().toISOString(),
      agents,
      hokage,
      grok,
      workflow,
      security,
      performance: performanceMasterService.getMetricsSummary(),
      firebase,
      backend,
      ui,
      build,
      incidents: autonomousRepairWorkflowService.listIncidents().slice(0, 50),
      approvals: autonomousRepairWorkflowService.listApprovals().slice(0, 50),
      securityFindings: securityGuardService.listFindings().slice(0, 50),
      performanceAnomalies: performanceMasterService.listAnomalies().slice(0, 50),
      uiFindings: uiInspectorService.listFindings().slice(0, 50),
      buildFailures: buildMasterService.listFailures().slice(0, 50),
      auditLog: getOwnerAuditLog().slice(0, 50),
      settings: commandSettings,
    });
  });

  router.put('/command-centre/settings', (req: Request, res: Response) => {
    const parsed = ownerSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid settings update.' });
      return;
    }
    commandSettings = {
      ...commandSettings,
      ...parsed.data,
      requireApprovalForSensitive: true,
    } as typeof commandSettings;
    appendOwnerAudit({
      action: 'command_centre_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: `settings_update:${commandSettings.autonomyLevel}`,
    });
    res.json({ settings: commandSettings });
  });

  // --- Phase 13: Deployment & User Delivery (Owner-Only, Dry-Run Simulation Mode) ---
  router.get('/releases', (_req: Request, res: Response) => {
    res.json({
      readiness: releaseManagerService.getReadiness(),
      releases: releaseManagerService.listReleases(),
    });
  });

  router.get('/releases/:id', (req: Request, res: Response) => {
    const release = releaseManagerService.getRelease(req.params.id);
    if (!release) {
      res.status(404).json({ error: 'Release not found.' });
      return;
    }
    res.json({ release });
  });

  router.get('/releases/:id/health', (req: Request, res: Response) => {
    const release = releaseManagerService.getRelease(req.params.id);
    if (!release) {
      res.status(404).json({ error: 'Release not found.' });
      return;
    }
    res.json({
      releaseId: release.releaseId,
      state: release.state,
      healthStatus: release.healthStatus,
      deploymentMode: release.deploymentMode,
    });
  });

  router.get('/releases/:id/history', (req: Request, res: Response) => {
    const release = releaseManagerService.getRelease(req.params.id);
    if (!release) {
      res.status(404).json({ error: 'Release not found.' });
      return;
    }
    res.json({ history: release.history });
  });

  router.post('/releases/prepare', (req: Request, res: Response) => {
    try {
      const release = releaseManagerService.prepareRelease(req.body);
      appendOwnerAudit({
        action: 'release_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `prepare:${release.releaseId}:${release.state}`,
      });
      res.status(201).json({ release });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to prepare release.' });
    }
  });

  router.post('/releases/:id/approve', (req: Request, res: Response) => {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'unknown-owner';
    try {
      const release = releaseManagerService.approveRelease(req.params.id, ownerUid, req.body?.note);
      appendOwnerAudit({
        action: 'release_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `approve:${release.releaseId}`,
      });
      res.json({ release });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to approve release.' });
    }
  });

  router.post('/releases/:id/reject', (req: Request, res: Response) => {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'unknown-owner';
    try {
      const release = releaseManagerService.rejectRelease(req.params.id, ownerUid, req.body?.note);
      appendOwnerAudit({
        action: 'release_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `reject:${release.releaseId}`,
      });
      res.json({ release });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to reject release.' });
    }
  });

  router.post('/releases/:id/deploy', (req: Request, res: Response) => {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'unknown-owner';
    try {
      const release = releaseManagerService.deploySimulated(req.params.id, ownerUid);
      appendOwnerAudit({
        action: 'release_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `deploy_sim:${release.releaseId}`,
      });
      res.json({ release });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to deploy release.' });
    }
  });

  // --- Phase 17: Persistent Database, Migration Plan & Backup System (Owner-Only) ---
  router.get('/persistence/status', (_req: Request, res: Response) => {
    res.json(autonomousBackupService.getStatus());
  });

  router.get('/persistence/backups', (_req: Request, res: Response) => {
    res.json({ backups: autonomousBackupService.listBackups() });
  });

  router.post('/persistence/backups', (req: Request, res: Response) => {
    const manifest = autonomousBackupService.createBackup();
    appendOwnerAudit({
      action: 'persistence_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: `backup_created:${manifest.backupId}`,
    });
    res.status(201).json({ backup: manifest });
  });

  router.get('/persistence/backups/:id/preview', (req: Request, res: Response) => {
    try {
      res.json(autonomousBackupService.previewRestore(req.params.id));
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Backup not found.' });
    }
  });

  router.post('/persistence/backups/:id/drill', (req: Request, res: Response) => {
    try {
      const result = autonomousBackupService.runIsolatedRestoreDrill(req.params.id);
      appendOwnerAudit({
        action: 'persistence_action',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: `restore_drill:${result.backupId}:${result.success}`,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Restore drill failed.' });
    }
  });

  router.get('/persistence/migration-plan', (_req: Request, res: Response) => {
    res.json(autonomousBackupService.planJsonToPostgresMigration());
  });

  // --- Phase 18: Hosted Autonomous Monitoring Worker (Owner-Only) ---
  router.get('/worker/status', (_req: Request, res: Response) => {
    res.json(autonomousMonitoringWorker.getStatus());
  });

  router.get('/worker/history', (_req: Request, res: Response) => {
    res.json({ history: autonomousMonitoringWorker.getStatus().history });
  });

  router.post('/worker/run', async (req: Request, res: Response) => {
    const result = await autonomousMonitoringWorker.runCycle();
    appendOwnerAudit({
      action: 'worker_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: result.skipped ? `skipped:${result.reason}` : `cycle:${result.record?.status}`,
    });
    res.json(result);
  });

  router.post('/worker/pause', (req: Request, res: Response) => {
    appendOwnerAudit({
      action: 'worker_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: 'worker_pause',
    });
    res.json(autonomousMonitoringWorker.pause());
  });

  router.post('/worker/resume', (req: Request, res: Response) => {
    appendOwnerAudit({
      action: 'worker_action',
      route: req.originalUrl || req.path,
      method: req.method,
      reason: 'worker_resume',
    });
    res.json(autonomousMonitoringWorker.resume());
  });

  // Private Owner Akatsuki Community Moderation Dashboard (Phase 7)
  router.get('/akatsuki-moderation/dashboard', ownerDashboardHandler);
  router.post('/akatsuki-moderation/queue/:id/decide', ownerDecideHandler);
  router.post('/akatsuki-moderation/appeals/:id/resolve', ownerResolveAppealHandler);

  // Private Owner AI Quality Monitoring Dashboard
  router.get('/ai-quality/dashboard', async (_req: Request, res: Response) => {
    try {
      res.json(await getOwnerQualityDashboard());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load AI quality dashboard.' });
    }
  });

  // Private Owner Continuous Improvement & Feedback Dashboard
  router.get('/continuous-improvement/dashboard', async (_req: Request, res: Response) => {
    try {
      res.json(await getOwnerContinuousImprovementDashboard());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load continuous improvement dashboard.' });
    }
  });

  router.post('/continuous-improvement/:id/status', async (req: Request, res: Response) => {
    try {
      const updated = await updateFeedbackStatus(String(req.params.id), req.body?.status);
      res.json({ item: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update feedback status.' });
    }
  });

  // Private Owner Security Command Centre (Phase 19)
  router.get('/security-command/dashboard', (_req: Request, res: Response) => {
    res.json({
      sentinel: getSentinelDashboard(),
      quotas: getOwnerQuotaDashboard(),
      firebase: getFirebaseAdminStatus(),
    });
  });

  router.put('/security-command/quota-config', (req: Request, res: Response) => {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'owner';
    appendOwnerAudit({ action: 'worker_action', route: req.originalUrl, method: req.method, reason: `quota_config_update by ${ownerUid}` });
    res.json({ config: updateQuotaConfig(req.body ?? {}) });
  });

  router.post('/security-command/kill-switch', (req: Request, res: Response) => {
    const enabled = Boolean(req.body?.enabled);
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'owner';
    appendOwnerAudit({ action: 'worker_action', route: req.originalUrl, method: req.method, reason: `ai_kill_switch enabled=${enabled} by ${ownerUid}` });
    res.json({ config: updateQuotaConfig({ emergencyKillSwitch: enabled }) });
  });

  router.post('/security-command/maintenance', (req: Request, res: Response) => {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'owner';
    res.json({ maintenanceMode: setMaintenanceMode(Boolean(req.body?.enabled), ownerUid) });
  });

  router.post('/security-command/restrict-account', (req: Request, res: Response) => {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'owner';
    const targetUid = String(req.body?.uid ?? '').trim();
    if (!targetUid) { res.status(400).json({ error: 'Target uid is required.' }); return; }
    restrictAccount(targetUid, Boolean(req.body?.restrict), ownerUid);
    res.json({ ok: true });
  });

  router.post('/security-command/revoke-session', (req: Request, res: Response) => {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'owner';
    const sessionId = String(req.body?.sessionId ?? '').trim();
    if (!sessionId) { res.status(400).json({ error: 'sessionId is required.' }); return; }
    revokeSession(sessionId, ownerUid);
    res.json({ ok: true });
  });

  // Private Owner Scalability Dashboard (Phase 23)
  router.get('/scalability/dashboard', (_req: Request, res: Response) => {
    res.json({
      scalability: getScalabilityDashboard(),
      quotas: getOwnerQuotaDashboard(),
    });
  });

  return router;
}

export default createOwnerRouter();
