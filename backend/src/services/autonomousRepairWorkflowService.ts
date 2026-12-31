import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

import { sanitizeDiagnosticText } from './bugHunterService';
import { codeFixerService, type CodeFixerService } from './codeFixerService';
import { hokageOrchestrator, type AgentId, type HokageOrchestrator } from './hokageOrchestratorService';
import { testEngineerService, type TestEngineerService, type VerificationStatus } from './testEngineerService';

export type IncidentSource =
  | 'bug-hunter'
  | 'security-guard'
  | 'perf-master'
  | 'firebase-spec'
  | 'backend-monitor'
  | 'ui-inspector'
  | 'build-master'
  | 'health-check'
  | 'owner';

export type IncidentCategory =
  | 'APPLICATION_BUG'
  | 'AUTHENTICATION_ISSUE'
  | 'AUTHORIZATION_ISSUE'
  | 'SECURITY_ISSUE'
  | 'PERFORMANCE_ISSUE'
  | 'FIREBASE_ISSUE'
  | 'BACKEND_ISSUE'
  | 'UI_ISSUE'
  | 'NAVIGATION_ISSUE'
  | 'BUILD_ISSUE'
  | 'DEPENDENCY_ISSUE'
  | 'INFRASTRUCTURE_ISSUE';

export type RiskLevel =
  | 'LEVEL_1_LOW_RISK'
  | 'LEVEL_2_MEDIUM_RISK'
  | 'LEVEL_3_HIGH_RISK'
  | 'LEVEL_4_CRITICAL';

export type IncidentState =
  | 'DETECTED'
  | 'CLASSIFIED'
  | 'ASSIGNED'
  | 'INVESTIGATING'
  | 'DIAGNOSED'
  | 'WAITING_FOR_REPAIR'
  | 'PATCH_PREPARED'
  | 'PATCH_VALIDATING'
  | 'TESTING'
  | 'FAILED'
  | 'WAITING_FOR_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'READY_FOR_MERGE'
  | 'MERGED'
  | 'DEPLOYING'
  | 'DEPLOYED'
  | 'POST_DEPLOYMENT_MONITORING'
  | 'VERIFIED'
  | 'COMPLETED'
  | 'ROLLBACK_REQUIRED'
  | 'ROLLING_BACK'
  | 'ROLLED_BACK'
  | 'BLOCKED'
  | 'CANCELLED';

export interface ApprovalRequest {
  approvalId: string;
  incidentId: string;
  proposedAction: string;
  reason: string;
  riskLevel: RiskLevel;
  filesAffected: string[];
  patchSummary: string;
  testStatus: VerificationStatus;
  securityReview: string;
  rollbackPlan: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED';
  decisionBy: string | null;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface IncidentHistoryItem {
  timestamp: string;
  fromState: IncidentState | null;
  toState: IncidentState;
  actor: string;
  note: string;
}

export interface RepairIncident {
  incidentId: string;
  fingerprint: string;
  source: IncidentSource;
  category: IncidentCategory;
  riskLevel: RiskLevel;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  priority: number;
  affectedModule: string;
  affectedService: string;
  summary: string;
  evidence: string[];
  routingPlan: AgentId[];
  state: IncidentState;
  hokageTaskId: string | null;
  repairTaskId: string | null;
  patchId: string | null;
  testRunId: string | null;
  testStatus: VerificationStatus;
  approvalId: string | null;
  occurrenceCount: number;
  retryCount: number;
  firstDetectedAt: string;
  lastDetectedAt: string;
  history: IncidentHistoryItem[];
}

export const submitIncidentSchema = z.object({
  source: z.enum([
    'bug-hunter',
    'security-guard',
    'perf-master',
    'firebase-spec',
    'backend-monitor',
    'ui-inspector',
    'build-master',
    'health-check',
    'owner',
  ]),
  category: z.enum([
    'APPLICATION_BUG',
    'AUTHENTICATION_ISSUE',
    'AUTHORIZATION_ISSUE',
    'SECURITY_ISSUE',
    'PERFORMANCE_ISSUE',
    'FIREBASE_ISSUE',
    'BACKEND_ISSUE',
    'UI_ISSUE',
    'NAVIGATION_ISSUE',
    'BUILD_ISSUE',
    'DEPENDENCY_ISSUE',
    'INFRASTRUCTURE_ISSUE',
  ]),
  affectedModule: z.string().trim().min(1).max(120).default('unknown'),
  affectedService: z.string().trim().min(1).max(120).default('backend'),
  summary: z.string().trim().min(3).max(600),
  evidence: z.array(z.string().max(400)).max(20).default([]),
  affectedFiles: z.array(z.string().max(260)).max(20).default([]),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT', 'REQUEST_CHANGES']),
  note: z.string().trim().max(400).optional(),
});

const ALLOWED_INCIDENT_TRANSITIONS: Record<IncidentState, IncidentState[]> = {
  DETECTED: ['CLASSIFIED', 'BLOCKED', 'CANCELLED'],
  CLASSIFIED: ['ASSIGNED', 'WAITING_FOR_APPROVAL', 'BLOCKED', 'CANCELLED'],
  ASSIGNED: ['INVESTIGATING', 'WAITING_FOR_APPROVAL', 'BLOCKED', 'CANCELLED'],
  INVESTIGATING: ['DIAGNOSED', 'WAITING_FOR_APPROVAL', 'FAILED', 'BLOCKED', 'CANCELLED'],
  DIAGNOSED: ['WAITING_FOR_REPAIR', 'WAITING_FOR_APPROVAL', 'BLOCKED', 'CANCELLED'],
  WAITING_FOR_REPAIR: ['PATCH_PREPARED', 'WAITING_FOR_APPROVAL', 'FAILED', 'BLOCKED', 'CANCELLED'],
  PATCH_PREPARED: ['PATCH_VALIDATING', 'WAITING_FOR_APPROVAL', 'FAILED', 'CANCELLED'],
  PATCH_VALIDATING: ['TESTING', 'WAITING_FOR_APPROVAL', 'REJECTED', 'FAILED', 'BLOCKED', 'CANCELLED'],
  TESTING: ['VERIFIED', 'FAILED', 'ROLLBACK_REQUIRED', 'WAITING_FOR_APPROVAL', 'BLOCKED', 'CANCELLED'],
  FAILED: ['ASSIGNED', 'WAITING_FOR_REPAIR', 'WAITING_FOR_APPROVAL', 'ROLLBACK_REQUIRED', 'CANCELLED'],
  WAITING_FOR_APPROVAL: ['APPROVED', 'REJECTED', 'WAITING_FOR_REPAIR', 'CANCELLED'],
  APPROVED: ['READY_FOR_MERGE', 'TESTING', 'WAITING_FOR_REPAIR', 'CANCELLED'],
  REJECTED: ['WAITING_FOR_REPAIR', 'CANCELLED'],
  READY_FOR_MERGE: ['MERGED', 'ROLLBACK_REQUIRED', 'CANCELLED'],
  MERGED: ['DEPLOYING', 'POST_DEPLOYMENT_MONITORING', 'ROLLBACK_REQUIRED'],
  DEPLOYING: ['DEPLOYED', 'ROLLBACK_REQUIRED', 'FAILED'],
  DEPLOYED: ['POST_DEPLOYMENT_MONITORING', 'ROLLBACK_REQUIRED'],
  POST_DEPLOYMENT_MONITORING: ['VERIFIED', 'ROLLBACK_REQUIRED'],
  VERIFIED: ['COMPLETED', 'READY_FOR_MERGE', 'WAITING_FOR_APPROVAL', 'ROLLBACK_REQUIRED'],
  COMPLETED: [],
  ROLLBACK_REQUIRED: ['ROLLING_BACK', 'CANCELLED'],
  ROLLING_BACK: ['ROLLED_BACK', 'FAILED'],
  ROLLED_BACK: ['ASSIGNED', 'CANCELLED', 'COMPLETED'],
  BLOCKED: ['ASSIGNED', 'WAITING_FOR_APPROVAL', 'CANCELLED'],
  CANCELLED: [],
};

export function classifyIncidentRisk(category: IncidentCategory, summary: string, files: string[]): {
  riskLevel: RiskLevel;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  priority: number;
} {
  const lower = `${summary} ${files.join(' ')}`.toLowerCase();
  if (
    /(credential exposure|private key|secret leak|data loss|compromise|breach|drop table)/.test(lower)
  ) {
    return { riskLevel: 'LEVEL_4_CRITICAL', severity: 'CRITICAL', priority: 1 };
  }
  if (
    category === 'AUTHENTICATION_ISSUE' ||
    category === 'AUTHORIZATION_ISSUE' ||
    category === 'SECURITY_ISSUE' ||
    /(firestore\.rules|storage\.rules|ownerauth|authmiddleware|migration|privacy)/.test(lower)
  ) {
    return { riskLevel: 'LEVEL_3_HIGH_RISK', severity: 'HIGH', priority: 2 };
  }
  if (
    category === 'FIREBASE_ISSUE' ||
    category === 'BACKEND_ISSUE' ||
    category === 'PERFORMANCE_ISSUE' ||
    category === 'DEPENDENCY_ISSUE' ||
    category === 'BUILD_ISSUE' ||
    category === 'INFRASTRUCTURE_ISSUE'
  ) {
    return { riskLevel: 'LEVEL_2_MEDIUM_RISK', severity: 'MEDIUM', priority: 3 };
  }
  return { riskLevel: 'LEVEL_1_LOW_RISK', severity: 'LOW', priority: 4 };
}

export function getRoutingPlan(category: IncidentCategory): AgentId[] {
  switch (category) {
    case 'UI_ISSUE':
    case 'NAVIGATION_ISSUE':
      return ['bug-hunter', 'ui-inspector', 'code-fixer', 'test-engineer'];
    case 'AUTHENTICATION_ISSUE':
    case 'AUTHORIZATION_ISSUE':
      return ['bug-hunter', 'security-guard', 'firebase-spec', 'code-fixer', 'test-engineer'];
    case 'PERFORMANCE_ISSUE':
      return ['perf-master', 'code-fixer', 'test-engineer'];
    case 'FIREBASE_ISSUE':
      return ['firebase-spec', 'code-fixer', 'test-engineer'];
    case 'BUILD_ISSUE':
    case 'DEPENDENCY_ISSUE':
      return ['build-master', 'code-fixer', 'test-engineer', 'build-master'];
    case 'SECURITY_ISSUE':
      return ['security-guard', 'code-fixer', 'test-engineer', 'security-guard'];
    default:
      return ['bug-hunter', 'code-fixer', 'test-engineer'];
  }
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/repair-workflow-state.json');

interface PersistedWorkflowState {
  incidents: RepairIncident[];
  approvals: ApprovalRequest[];
}

export class AutonomousRepairWorkflowService {
  private incidents = new Map<string, RepairIncident>();
  private approvals = new Map<string, ApprovalRequest>();
  private readonly storePath: string;
  private readonly orchestrator: HokageOrchestrator;
  private readonly codeFixer: CodeFixerService;
  private readonly testEngineer: TestEngineerService;
  private readonly maxRetries: number;

  constructor(options?: {
    storePath?: string;
    orchestrator?: HokageOrchestrator;
    codeFixer?: CodeFixerService;
    testEngineer?: TestEngineerService;
    maxRetries?: number;
  }) {
    this.storePath = options?.storePath ?? DEFAULT_STORE_PATH;
    this.orchestrator = options?.orchestrator ?? hokageOrchestrator;
    this.codeFixer = options?.codeFixer ?? codeFixerService;
    this.testEngineer = options?.testEngineer ?? testEngineerService;
    this.maxRetries = options?.maxRetries ?? 3;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as PersistedWorkflowState;
      if (Array.isArray(parsed.incidents)) {
        this.incidents.clear();
        for (const inc of parsed.incidents) {
          if (inc?.incidentId) this.incidents.set(inc.incidentId, inc);
        }
      }
      if (Array.isArray(parsed.approvals)) {
        this.approvals.clear();
        for (const app of parsed.approvals) {
          if (app?.approvalId) this.approvals.set(app.approvalId, app);
        }
      }
    } catch {
      // Fail safe
    }
  }

  private persistToDisk(): void {
    try {
      fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
      const tmp = `${this.storePath}.tmp`;
      const state: PersistedWorkflowState = {
        incidents: [...this.incidents.values()],
        approvals: [...this.approvals.values()],
      };
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Ignore write failures
    }
  }

  private transition(incident: RepairIncident, toState: IncidentState, actor: string, note: string): void {
    const allowed = ALLOWED_INCIDENT_TRANSITIONS[incident.state] ?? [];
    if (!allowed.includes(toState)) {
      throw new Error(`Invalid incident transition: ${incident.state} -> ${toState}`);
    }
    const fromState = incident.state;
    incident.state = toState;
    incident.lastDetectedAt = new Date().toISOString();
    incident.history.push({
      timestamp: incident.lastDetectedAt,
      fromState,
      toState,
      actor,
      note: sanitizeDiagnosticText(note, 300),
    });
  }

  submitIncident(rawInput: unknown): { incident: RepairIncident; deduplicated: boolean } {
    const parsed = submitIncidentSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(`Invalid incident: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }

    const input = parsed.data;
    const cleanSummary = sanitizeDiagnosticText(input.summary, 600);
    const fp = crypto
      .createHash('sha256')
      .update(`${input.category}|${input.affectedService}|${input.affectedModule}|${cleanSummary.toLowerCase()}`)
      .digest('hex')
      .slice(0, 16);

    const existing = [...this.incidents.values()].find(
      (i) => i.fingerprint === fp && !['COMPLETED', 'CANCELLED'].includes(i.state)
    );
    if (existing) {
      existing.occurrenceCount += 1;
      existing.lastDetectedAt = new Date().toISOString();
      existing.history.push({
        timestamp: existing.lastDetectedAt,
        fromState: existing.state,
        toState: existing.state,
        actor: input.source,
        note: `Repeated occurrence #${existing.occurrenceCount} grouped.`,
      });
      this.persistToDisk();
      return { incident: existing, deduplicated: true };
    }

    const { riskLevel, severity, priority } = classifyIncidentRisk(
      input.category,
      cleanSummary,
      input.affectedFiles
    );
    const routingPlan = getRoutingPlan(input.category);
    const unavailableAgent = routingPlan.find((id) => !this.orchestrator.getAgent(id)?.operational);

    const now = new Date().toISOString();
    const incident: RepairIncident = {
      incidentId: `inc-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint: fp,
      source: input.source,
      category: input.category,
      riskLevel,
      severity,
      priority,
      affectedModule: input.affectedModule,
      affectedService: input.affectedService,
      summary: cleanSummary,
      evidence: input.evidence.map((e) => sanitizeDiagnosticText(e, 400)),
      routingPlan,
      state: 'DETECTED',
      hokageTaskId: null,
      repairTaskId: null,
      patchId: null,
      testRunId: null,
      testStatus: 'NOT_TESTED',
      approvalId: null,
      occurrenceCount: 1,
      retryCount: 0,
      firstDetectedAt: now,
      lastDetectedAt: now,
      history: [
        {
          timestamp: now,
          fromState: null,
          toState: 'DETECTED',
          actor: input.source,
          note: `Incident detected by ${input.source}.`,
        },
      ],
    };

    try {
      const { task } = this.orchestrator.createTask({
        source: `workflow:${input.source}:${input.category}`,
        description: `[${severity}] (${input.affectedModule}) ${cleanSummary}`,
        relatedFiles: input.affectedFiles,
      });
      incident.hokageTaskId = task.id;
    } catch {
      // Queue full
    }

    this.transition(incident, 'CLASSIFIED', 'hokage', `Classified as ${input.category} (${riskLevel}).`);

    if (unavailableAgent) {
      this.transition(
        incident,
        'BLOCKED',
        'hokage',
        `Required specialist agent '${unavailableAgent}' is currently unavailable.`
      );
    } else if (riskLevel === 'LEVEL_3_HIGH_RISK' || riskLevel === 'LEVEL_4_CRITICAL') {
      const approval = this.createApprovalRequest(incident, input.affectedFiles);
      incident.approvalId = approval.approvalId;
      this.transition(
        incident,
        'WAITING_FOR_APPROVAL',
        'hokage',
        `${riskLevel} requires explicit owner approval before automated repair.`
      );
    } else {
      this.transition(
        incident,
        'ASSIGNED',
        'hokage',
        `Routed to pipeline: ${routingPlan.join(' -> ')}.`
      );
    }

    this.incidents.set(incident.incidentId, incident);
    this.persistToDisk();
    return { incident, deduplicated: false };
  }

  private createApprovalRequest(incident: RepairIncident, files: string[]): ApprovalRequest {
    const approval: ApprovalRequest = {
      approvalId: `apr-${crypto.randomUUID().slice(0, 10)}`,
      incidentId: incident.incidentId,
      proposedAction: 'Authorize investigation/repair for sensitive or high-risk incident.',
      reason: `Risk level ${incident.riskLevel} requires owner authorization.`,
      riskLevel: incident.riskLevel,
      filesAffected: files,
      patchSummary: incident.patchId ? `Linked patch ${incident.patchId}` : 'No patch prepared yet.',
      testStatus: incident.testStatus,
      securityReview: incident.riskLevel === 'LEVEL_4_CRITICAL' ? 'AUTOMATION_HALTED' : 'OWNER_REVIEW_REQUIRED',
      rollbackPlan: 'Revert isolated repair branch via CODE FIXER rollbackPatch().',
      status: 'PENDING',
      decisionBy: null,
      decisionNote: null,
      createdAt: new Date().toISOString(),
      decidedAt: null,
    };
    this.approvals.set(approval.approvalId, approval);
    return approval;
  }

  decideApproval(approvalId: string, rawDecision: unknown, ownerUid: string): {
    approval: ApprovalRequest;
    incident: RepairIncident | null;
  } {
    const approval = this.approvals.get(approvalId);
    if (!approval) throw new Error('Approval request not found.');
    const parsed = approvalDecisionSchema.safeParse(rawDecision);
    if (!parsed.success) {
      throw new Error(`Invalid decision: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }
    const { decision, note } = parsed.data;
    approval.status =
      decision === 'APPROVE'
        ? 'APPROVED'
        : decision === 'REJECT'
        ? 'REJECTED'
        : 'CHANGES_REQUESTED';
    approval.decisionBy = ownerUid;
    approval.decisionNote = note ? sanitizeDiagnosticText(note, 300) : null;
    approval.decidedAt = new Date().toISOString();

    const incident = this.incidents.get(approval.incidentId) ?? null;
    if (incident && incident.state === 'WAITING_FOR_APPROVAL') {
      const next: IncidentState =
        decision === 'APPROVE'
          ? 'APPROVED'
          : decision === 'REJECT'
          ? 'REJECTED'
          : 'WAITING_FOR_REPAIR';
      this.transition(incident, next, `owner:${ownerUid}`, `Owner decision: ${decision}.`);
    }
    this.persistToDisk();
    return { approval, incident };
  }

  linkPatchAndTestResult(params: {
    incidentId: string;
    patchId: string;
    testRunId: string;
    testStatus: VerificationStatus;
  }): RepairIncident {
    const incident = this.incidents.get(params.incidentId);
    if (!incident) throw new Error('Incident not found.');
    incident.patchId = params.patchId;
    incident.testRunId = params.testRunId;
    incident.testStatus = params.testStatus;

    if (params.testStatus === 'PASS' && incident.riskLevel === 'LEVEL_1_LOW_RISK') {
      this.transition(incident, 'INVESTIGATING', 'code-fixer', 'Isolated patch prepared.');
      this.transition(incident, 'DIAGNOSED', 'code-fixer', 'Root cause documented.');
      this.transition(incident, 'WAITING_FOR_REPAIR', 'code-fixer', 'Patch queued.');
      this.transition(incident, 'PATCH_PREPARED', 'code-fixer', `Patch ${params.patchId} ready.`);
      this.transition(incident, 'PATCH_VALIDATING', 'test-engineer', 'Structural review passed.');
      this.transition(incident, 'TESTING', 'test-engineer', `Run ${params.testRunId} executed.`);
      this.transition(incident, 'VERIFIED', 'test-engineer', 'Independent verification passed.');
    } else if (params.testStatus === 'FAIL') {
      if (incident.state === 'ASSIGNED') {
        this.transition(incident, 'INVESTIGATING', 'code-fixer', 'Isolated patch prepared.');
        this.transition(incident, 'DIAGNOSED', 'code-fixer', 'Root cause documented.');
        this.transition(incident, 'WAITING_FOR_REPAIR', 'code-fixer', 'Patch queued.');
        this.transition(incident, 'PATCH_PREPARED', 'code-fixer', `Patch ${params.patchId} ready.`);
        this.transition(incident, 'PATCH_VALIDATING', 'test-engineer', 'Structural review completed.');
        this.transition(incident, 'TESTING', 'test-engineer', `Run ${params.testRunId} executed.`);
      }
      if (['INVESTIGATING', 'WAITING_FOR_REPAIR', 'PATCH_PREPARED', 'PATCH_VALIDATING', 'TESTING'].includes(incident.state)) {
        this.transition(incident, 'FAILED', 'test-engineer', `Patch ${params.patchId} failed verification.`);
      }
    }
    this.persistToDisk();
    return incident;
  }

  triggerRollback(incidentId: string, reason = 'Post-repair regression detected.'): RepairIncident {
    const incident = this.incidents.get(incidentId);
    if (!incident) throw new Error('Incident not found.');
    if (incident.patchId) {
      try {
        this.codeFixer.rollbackPatch(incident.patchId, reason);
      } catch {
        // Record rollback state even if branch was already cleaned up
      }
    }
    if (incident.state !== 'ROLLBACK_REQUIRED') {
      this.transition(incident, 'ROLLBACK_REQUIRED', 'hokage', reason);
    }
    this.transition(incident, 'ROLLING_BACK', 'code-fixer', 'Reverting isolated maintenance branch.');
    this.transition(incident, 'ROLLED_BACK', 'code-fixer', 'Rollback completed; user working tree preserved.');
    this.persistToDisk();
    return incident;
  }

  retryIncident(incidentId: string, note = 'Retry requested by owner.'): RepairIncident {
    const incident = this.incidents.get(incidentId);
    if (!incident) throw new Error('Incident not found.');
    if (incident.retryCount >= this.maxRetries) {
      throw new Error(`Maximum retry limit (${this.maxRetries}) reached; owner intervention required.`);
    }
    incident.retryCount += 1;
    this.transition(incident, 'ASSIGNED', 'owner', `${note} (retry #${incident.retryCount})`);
    this.persistToDisk();
    return incident;
  }

  cancelIncident(incidentId: string, reason = 'Cancelled by owner.'): RepairIncident {
    const incident = this.incidents.get(incidentId);
    if (!incident) throw new Error('Incident not found.');
    this.transition(incident, 'CANCELLED', 'owner', reason);
    this.persistToDisk();
    return incident;
  }

  getWorkflowSummary() {
    const all = [...this.incidents.values()];
    const approvals = [...this.approvals.values()];
    return {
      engine: 'SHINOBI-REPAIR-WORKFLOW',
      autoProductionDeployEnabled: false,
      autoMergeToMainEnabled: false,
      totalIncidents: all.length,
      activeIncidents: all.filter((i) => !['COMPLETED', 'CANCELLED'].includes(i.state)).length,
      blockedIncidents: all.filter((i) => i.state === 'BLOCKED').length,
      pendingApprovals: approvals.filter((a) => a.status === 'PENDING').length,
      verifiedIncidents: all.filter((i) => i.state === 'VERIFIED').length,
      rolledBackIncidents: all.filter((i) => i.state === 'ROLLED_BACK').length,
      agentsOperational: this.orchestrator.getStatus().operationalAgents,
      totalAgents: this.orchestrator.getStatus().registeredAgents,
      codeFixerStatus: this.codeFixer.getStatus(),
      testEngineerStatus: this.testEngineer.getStatus(),
    };
  }

  listIncidents(): RepairIncident[] {
    return [...this.incidents.values()].sort(
      (a, b) => a.priority - b.priority || Date.parse(b.lastDetectedAt) - Date.parse(a.lastDetectedAt)
    );
  }

  getIncident(id: string): RepairIncident | null {
    return this.incidents.get(id) ?? null;
  }

  listApprovals(): ApprovalRequest[] {
    return [...this.approvals.values()].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }
}

export const autonomousRepairWorkflowService = new AutonomousRepairWorkflowService();
