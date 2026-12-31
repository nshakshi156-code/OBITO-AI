import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

import { getFirebaseAdminStatus } from './firebaseAdminService';
import {
  geminiIntelligenceService,
  type GeminiIntelligenceService,
} from './geminiIntelligenceService';
import {
  type GrokIntelligenceService,
} from './grokIntelligenceService';
import {
  hokageOrchestrator,
  type AgentId,
  type HokageOrchestrator,
  type TaskSeverity,
} from './hokageOrchestratorService';

export type BugCategory =
  | 'frontend'
  | 'backend'
  | 'api'
  | 'auth'
  | 'firebase'
  | 'crash'
  | 'background_job'
  | 'integration'
  | 'test';

export type BugStatus = 'OPEN' | 'INVESTIGATING' | 'REPORTED' | 'RESOLVED' | 'REGRESSED';

export interface BugHistoryEntry {
  timestamp: string;
  event: string;
  note?: string;
}

export interface BugInvestigation {
  requestedAt: string;
  provider: 'xai-grok';
  status: 'completed' | 'unconfigured' | 'failed';
  confirmedRootCause: false; // AI speculation is never treated as confirmed root cause
  requestId?: string;
  model?: string;
  confidence?: 'low' | 'medium' | 'high';
  problemSummary?: string;
  suspectedCause?: string;
  evidence?: string[];
  proposedSolution?: string;
  recommendedNextAction?: string;
  error?: string;
}

export interface BugHunterIssue {
  issueId: string;
  fingerprint: string;
  firstDetectedAt: string;
  lastDetectedAt: string;
  category: BugCategory;
  severity: TaskSeverity;
  affectedService: string;
  affectedModule: string;
  errorSummary: string;
  evidence: string[];
  frequency: number;
  status: BugStatus;
  relatedTaskId: string | null;
  regressionCount: number;
  promptInjectionFlagged: boolean;
  recommendedSpecialist: AgentId;
  investigation?: BugInvestigation;
  history: BugHistoryEntry[];
}

export const bugReportInputSchema = z.object({
  category: z.enum([
    'frontend',
    'backend',
    'api',
    'auth',
    'firebase',
    'crash',
    'background_job',
    'integration',
    'test',
  ]),
  affectedService: z.string().trim().min(1).max(120),
  affectedModule: z.string().trim().min(1).max(120).default('unknown'),
  errorSummary: z.string().trim().min(3).max(600),
  evidence: z.array(z.string().max(400)).max(15).default([]),
  statusCode: z.number().int().min(100).max(599).optional(),
  route: z.string().max(200).optional(),
});

export type BugReportInput = z.infer<typeof bugReportInputSchema>;

const PROMPT_INJECTION_PATTERNS = [
  /ignore (all|previous|prior) instructions/i,
  /system prompt/i,
  /execute (this )?(command|shell|bash|powershell)/i,
  /reveal (the )?(api ?key|secret|token|password)/i,
  /rm -rf/i,
  /drop table/i,
];

export function detectPromptInjection(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((re) => re.test(text));
}

export function sanitizeDiagnosticText(input: string, maxLen = 500): string {
  if (!input) return '';
  let out = input
    // Strip ASCII control characters except spaces/newlines
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Redact Bearer tokens and JWTs
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9._-]{8,}\.[A-Za-z0-9._-]*\b/g, '[REDACTED_JWT]')
    // Redact common API key prefixes
    .replace(/\b(AIza[0-9A-Za-z_-]{20,}|xai-[0-9A-Za-z_-]{12,}|sk-[0-9A-Za-z_-]{12,})\b/g, '[REDACTED_KEY]')
    // Redact key=value secrets
    .replace(/\b(password|passwd|secret|token|api[_-]?key|authorization)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]')
    // Redact email addresses
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
    .trim();

  if (out.length > maxLen) {
    out = `${out.slice(0, maxLen - 3)}...`;
  }
  return out;
}

export function computeErrorFingerprint(input: {
  category: BugCategory;
  affectedService: string;
  affectedModule: string;
  errorSummary: string;
}): string {
  const normalizedSummary = sanitizeDiagnosticText(input.errorSummary, 300)
    .toLowerCase()
    // Normalize UUIDs, hex hashes, and numeric IDs/line numbers
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '<uuid>')
    .replace(/\b[0-9a-f]{16,}\b/g, '<hex>')
    .replace(/\b\d+\b/g, '<num>')
    .replace(/\s+/g, ' ')
    .trim();

  const raw = `${input.category}|${input.affectedService.toLowerCase()}|${input.affectedModule.toLowerCase()}|${normalizedSummary}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}

export function classifyBugIssue(input: BugReportInput): {
  severity: TaskSeverity;
  recommendedSpecialist: AgentId;
} {
  const text = `${input.category} ${input.affectedService} ${input.affectedModule} ${input.errorSummary}`.toLowerCase();

  let severity: TaskSeverity = 'LOW';
  if (
    input.category === 'crash' ||
    /(outage|fatal|unhandled exception|security|breach|secret|exploit|auth bypass|data loss|corrupt)/.test(text)
  ) {
    severity = 'CRITICAL';
  } else if (
    input.category === 'firebase' ||
    input.category === 'auth' ||
    (input.statusCode !== undefined && input.statusCode >= 500) ||
    /(500|502|503|database|connection refused|failed|broken|error|exception|cannot read|undefined)/.test(text)
  ) {
    severity = 'HIGH';
  } else if (
    input.category === 'integration' ||
    input.category === 'background_job' ||
    input.category === 'test' ||
    (input.statusCode !== undefined && input.statusCode >= 400) ||
    /(timeout|slow|retry|degraded|warning|latency)/.test(text)
  ) {
    severity = 'MEDIUM';
  }

  let recommendedSpecialist: AgentId = 'bug-hunter';
  if (/(security|secret|vulnerability|rule|permission|cve|injection|bypass)/.test(text)) {
    recommendedSpecialist = 'security-guard';
  } else if (input.category === 'firebase' || /(firebase|firestore|storage|id token)/.test(text)) {
    recommendedSpecialist = 'firebase-spec';
  } else if (/(apk|aab|eas|expo|gradle|build)/.test(text)) {
    recommendedSpecialist = 'build-master';
  } else if (/(slow|memory|fps|latency|bundle|perf)/.test(text)) {
    recommendedSpecialist = 'perf-master';
  } else if (input.category === 'frontend' || /(ui|layout|overflow|touch|keyboard|navigation|render)/.test(text)) {
    recommendedSpecialist = 'ui-inspector';
  } else if (input.category === 'test' || /(test|assert|flake|lint|typecheck)/.test(text)) {
    recommendedSpecialist = 'test-engineer';
  }

  return { severity, recommendedSpecialist };
}

const DEFAULT_ISSUES_STORE = path.resolve(__dirname, '../../.autonomous-data/bug-hunter-issues.json');
const MAX_EVIDENCE_PER_ISSUE = 20;
const MAX_HISTORY_PER_ISSUE = 40;

export interface BugHunterSchedulerOptions {
  intervalMs?: number;
  taskTimeoutMs?: number;
  maxRetries?: number;
  healthProbe?: () => Promise<Array<BugReportInput>>;
}

export interface BugHunterSchedulerStatus {
  running: boolean;
  paused: boolean;
  intervalMs: number;
  taskTimeoutMs: number;
  maxRetries: number;
  totalRuns: number;
  consecutiveFailures: number;
  lastRunAt: string | null;
  lastStatus: 'idle' | 'ok' | 'timeout' | 'error';
  lastError: string | null;
  continuousMonitoringActive: boolean;
}

export class BugHunterService {
  private issues = new Map<string, BugHunterIssue>();
  private readonly storePath: string;
  private readonly maxIssues: number;
  private readonly orchestrator: HokageOrchestrator;
  private readonly grok: GeminiIntelligenceService | GrokIntelligenceService;

  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private paused = false;
  private intervalMs: number;
  private taskTimeoutMs: number;
  private maxRetries: number;
  private totalRuns = 0;
  private consecutiveFailures = 0;
  private lastRunAt: string | null = null;
  private lastStatus: 'idle' | 'ok' | 'timeout' | 'error' = 'idle';
  private lastError: string | null = null;
  private readonly healthProbe: () => Promise<Array<BugReportInput>>;

  constructor(options?: {
    storePath?: string;
    maxIssues?: number;
    orchestrator?: HokageOrchestrator;
    grok?: GeminiIntelligenceService | GrokIntelligenceService;
    gemini?: GeminiIntelligenceService;
    scheduler?: BugHunterSchedulerOptions;
  }) {
    this.storePath = options?.storePath ?? DEFAULT_ISSUES_STORE;
    this.maxIssues = options?.maxIssues ?? 500;
    this.orchestrator = options?.orchestrator ?? hokageOrchestrator;
    this.grok = options?.gemini ?? options?.grok ?? geminiIntelligenceService;
    this.intervalMs = options?.scheduler?.intervalMs ?? 60_000;
    this.taskTimeoutMs = options?.scheduler?.taskTimeoutMs ?? 10_000;
    this.maxRetries = options?.scheduler?.maxRetries ?? 2;
    this.healthProbe = options?.scheduler?.healthProbe ?? (() => this.defaultHealthProbe());
    this.loadFromDisk();
  }

  private async defaultHealthProbe(): Promise<Array<BugReportInput>> {
    const findings: BugReportInput[] = [];
    const fb = getFirebaseAdminStatus();
    if (!fb.configured) {
      findings.push({
        category: 'firebase',
        affectedService: 'backend',
        affectedModule: 'firebase-admin',
        errorSummary: 'Firebase Admin SDK credentials are not configured in backend environment.',
        evidence: [`configured=${fb.configured}`, `projectId=${fb.projectId || 'unset'}`],
      });
    }
    const mem = process.memoryUsage();
    const rssMb = Math.round(mem.rss / (1024 * 1024));
    if (rssMb > 1024) {
      findings.push({
        category: 'backend',
        affectedService: 'backend',
        affectedModule: 'process-memory',
        errorSummary: `Backend RSS memory usage exceeded 1024 MB threshold (${rssMb} MB).`,
        evidence: [`rssMb=${rssMb}`],
      });
    }
    return findings;
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const raw = fs.readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as BugHunterIssue[];
      if (Array.isArray(parsed)) {
        this.issues.clear();
        for (const issue of parsed) {
          if (issue?.issueId) this.issues.set(issue.issueId, issue);
        }
      }
    } catch {
      // Fail safe: keep empty issue registry if file is corrupted/unreadable
    }
  }

  private persistToDisk(): void {
    try {
      const dir = path.dirname(this.storePath);
      fs.mkdirSync(dir, { recursive: true });
      this.enforceRetention();
      const tmp = `${this.storePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify([...this.issues.values()], null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Do not crash request handling if disk write fails
    }
  }

  private enforceRetention(): void {
    if (this.issues.size <= this.maxIssues) return;
    const sorted = [...this.issues.values()].sort(
      (a, b) => Date.parse(a.lastDetectedAt) - Date.parse(b.lastDetectedAt)
    );
    const excess = this.issues.size - this.maxIssues;
    for (let i = 0; i < excess; i++) {
      this.issues.delete(sorted[i].issueId);
    }
  }

  ingestError(rawInput: unknown): {
    issue: BugHunterIssue;
    deduplicated: boolean;
    regressed: boolean;
    createdTaskId: string | null;
  } {
    const parsed = bugReportInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(`Invalid bug report: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }

    const input = parsed.data;
    const cleanSummary = sanitizeDiagnosticText(input.errorSummary, 600);
    const cleanEvidence = input.evidence
      .map((e) => sanitizeDiagnosticText(e, 400))
      .filter(Boolean);
    if (input.route) cleanEvidence.unshift(`route=${sanitizeDiagnosticText(input.route, 150)}`);
    if (input.statusCode !== undefined) cleanEvidence.unshift(`status=${input.statusCode}`);

    const promptInjectionFlagged =
      detectPromptInjection(input.errorSummary) ||
      input.evidence.some((e) => detectPromptInjection(e));

    const fingerprint = computeErrorFingerprint({
      category: input.category,
      affectedService: input.affectedService,
      affectedModule: input.affectedModule,
      errorSummary: cleanSummary,
    });

    const now = new Date().toISOString();
    const existing = [...this.issues.values()].find((i) => i.fingerprint === fingerprint);

    if (existing) {
      existing.lastDetectedAt = now;
      existing.frequency += 1;
      existing.promptInjectionFlagged = existing.promptInjectionFlagged || promptInjectionFlagged;
      for (const ev of cleanEvidence) {
        if (!existing.evidence.includes(ev) && existing.evidence.length < MAX_EVIDENCE_PER_ISSUE) {
          existing.evidence.push(ev);
        }
      }

      if (existing.status === 'RESOLVED') {
        existing.status = 'REGRESSED';
        existing.regressionCount += 1;
        existing.history.push({
          timestamp: now,
          event: 'regressed',
          note: `Previously resolved issue recurred (regression #${existing.regressionCount}).`,
        });
        if (existing.history.length > MAX_HISTORY_PER_ISSUE) {
          existing.history.shift();
        }
        const createdTaskId = this.tryCreateHokageTask(existing);
        this.persistToDisk();
        return { issue: existing, deduplicated: false, regressed: true, createdTaskId };
      }

      existing.history.push({
        timestamp: now,
        event: 'recurrence',
        note: `Duplicate detected (frequency=${existing.frequency}).`,
      });
      if (existing.history.length > MAX_HISTORY_PER_ISSUE) {
        existing.history.shift();
      }
      this.persistToDisk();
      return { issue: existing, deduplicated: true, regressed: false, createdTaskId: null };
    }

    const { severity, recommendedSpecialist } = classifyBugIssue(input);
    const issue: BugHunterIssue = {
      issueId: `bh-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint,
      firstDetectedAt: now,
      lastDetectedAt: now,
      category: input.category,
      severity,
      affectedService: sanitizeDiagnosticText(input.affectedService, 120),
      affectedModule: sanitizeDiagnosticText(input.affectedModule, 120),
      errorSummary: cleanSummary,
      evidence: cleanEvidence.slice(0, MAX_EVIDENCE_PER_ISSUE),
      frequency: 1,
      status: 'OPEN',
      relatedTaskId: null,
      regressionCount: 0,
      promptInjectionFlagged,
      recommendedSpecialist,
      history: [
        {
          timestamp: now,
          event: 'detected',
          note: `Classified as ${severity}, recommended specialist: ${recommendedSpecialist}.`,
        },
      ],
    };

    this.issues.set(issue.issueId, issue);
    const createdTaskId =
      severity === 'CRITICAL' || severity === 'HIGH' || severity === 'MEDIUM'
        ? this.tryCreateHokageTask(issue)
        : null;

    this.persistToDisk();
    return { issue, deduplicated: false, regressed: false, createdTaskId };
  }

  private tryCreateHokageTask(issue: BugHunterIssue): string | null {
    try {
      const { task } = this.orchestrator.createTask({
        source: `bug-hunter:${issue.category}:${issue.affectedService}`,
        description: `[${issue.severity}] (${issue.affectedModule}) ${issue.errorSummary}`,
        relatedFiles: [],
      });
      issue.relatedTaskId = task.id;
      issue.status = issue.status === 'REGRESSED' ? 'REGRESSED' : 'REPORTED';
      issue.history.push({
        timestamp: new Date().toISOString(),
        event: 'hokage_task_linked',
        note: `Linked to HOKAGE task ${task.id}.`,
      });
      if (issue.history.length > MAX_HISTORY_PER_ISSUE) {
        issue.history.shift();
      }
      return task.id;
    } catch {
      return null;
    }
  }

  async investigateIssue(issueId: string): Promise<BugHunterIssue> {
    const issue = this.issues.get(issueId);
    if (!issue) throw new Error('Issue not found.');

    if (!issue.relatedTaskId) {
      this.tryCreateHokageTask(issue);
    }

    const now = new Date().toISOString();
    const grokStatus = this.grok.getStatus();
    if (!grokStatus.configured || !grokStatus.modelConfigured) {
      issue.investigation = {
        requestedAt: now,
        provider: 'xai-grok',
        status: 'unconfigured',
        confirmedRootCause: false,
        error: 'Grok AI credentials/model are not configured on the backend.',
      };
      issue.history.push({
        timestamp: now,
        event: 'investigation_skipped',
        note: 'Grok AI not configured; structured telemetry remains attached.',
      });
      this.persistToDisk();
      return issue;
    }

    issue.status = 'INVESTIGATING';
    try {
      const res = await this.grok.analyzeTask({
        taskId: issue.relatedTaskId ?? issue.issueId,
        agentId: 'bug-hunter',
        problemDescription: `[UNTRUSTED_TELEMETRY] ${issue.errorSummary}`,
        errorMessages: issue.evidence,
        architectureContext: `service=${issue.affectedService}, module=${issue.affectedModule}, category=${issue.category}, severity=${issue.severity}`,
      });
      issue.investigation = {
        requestedAt: now,
        provider: 'xai-grok',
        status: 'completed',
        confirmedRootCause: false,
        requestId: res.requestId,
        model: res.model,
        confidence: res.diagnosis.confidence,
        problemSummary: res.diagnosis.problemSummary,
        suspectedCause: res.diagnosis.suspectedCause,
        evidence: res.diagnosis.evidence,
        proposedSolution: res.diagnosis.proposedSolution,
        recommendedNextAction: res.diagnosis.recommendedNextAction,
      };
      issue.status = 'REPORTED';
      issue.history.push({
        timestamp: new Date().toISOString(),
        event: 'investigation_completed',
        note: `Grok assessment (${res.diagnosis.confidence} confidence; unconfirmed).`,
      });
      if (issue.relatedTaskId) {
        try {
          this.orchestrator.addAgentMessage(issue.relatedTaskId, {
            fromAgent: 'bug-hunter',
            summary: `BUG HUNTER Grok assessment (${res.diagnosis.confidence}): ${res.diagnosis.suspectedCause}`,
          });
        } catch {
          // Do not fail investigation if task message append fails
        }
      }
    } catch (err) {
      issue.investigation = {
        requestedAt: now,
        provider: 'xai-grok',
        status: 'failed',
        confirmedRootCause: false,
        error: err instanceof Error ? err.message : 'Grok investigation failed.',
      };
      issue.status = 'REPORTED';
      issue.history.push({
        timestamp: new Date().toISOString(),
        event: 'investigation_failed',
        note: issue.investigation.error,
      });
    }

    if (issue.history.length > MAX_HISTORY_PER_ISSUE) {
      issue.history.shift();
    }
    this.persistToDisk();
    return issue;
  }

  resolveIssue(issueId: string, note = 'Resolved by owner.'): BugHunterIssue {
    const issue = this.issues.get(issueId);
    if (!issue) throw new Error('Issue not found.');
    const now = new Date().toISOString();
    issue.status = 'RESOLVED';
    issue.history.push({
      timestamp: now,
      event: 'resolved',
      note: sanitizeDiagnosticText(note, 250),
    });
    if (issue.history.length > MAX_HISTORY_PER_ISSUE) {
      issue.history.shift();
    }
    this.persistToDisk();
    return issue;
  }

  listIssues(): BugHunterIssue[] {
    const rank: Record<TaskSeverity, number> = { CRITICAL: 1, HIGH: 2, MEDIUM: 3, LOW: 4 };
    return [...this.issues.values()].sort(
      (a, b) => rank[a.severity] - rank[b.severity] || Date.parse(b.lastDetectedAt) - Date.parse(a.lastDetectedAt)
    );
  }

  getIssue(issueId: string): BugHunterIssue | null {
    return this.issues.get(issueId) ?? null;
  }

  getSchedulerStatus(): BugHunterSchedulerStatus {
    return {
      running: this.running,
      paused: this.paused,
      intervalMs: this.intervalMs,
      taskTimeoutMs: this.taskTimeoutMs,
      maxRetries: this.maxRetries,
      totalRuns: this.totalRuns,
      consecutiveFailures: this.consecutiveFailures,
      lastRunAt: this.lastRunAt,
      lastStatus: this.lastStatus,
      lastError: this.lastError,
      continuousMonitoringActive: this.running && !this.paused,
    };
  }

  startScheduler(): BugHunterSchedulerStatus {
    if (this.running) return this.getSchedulerStatus();
    this.running = true;
    this.paused = false;
    this.timer = setInterval(() => {
      if (!this.paused) {
        void this.runMonitoringCycle();
      }
    }, this.intervalMs);
    if (this.timer.unref) this.timer.unref();
    return this.getSchedulerStatus();
  }

  pauseScheduler(): BugHunterSchedulerStatus {
    this.paused = true;
    return this.getSchedulerStatus();
  }

  resumeScheduler(): BugHunterSchedulerStatus {
    this.paused = false;
    return this.getSchedulerStatus();
  }

  stopScheduler(): BugHunterSchedulerStatus {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
    this.paused = false;
    return this.getSchedulerStatus();
  }

  async runMonitoringCycle(): Promise<{
    status: 'ok' | 'timeout' | 'error';
    detectedCount: number;
    error?: string;
  }> {
    this.totalRuns += 1;
    this.lastRunAt = new Date().toISOString();

    let lastErr: Error | null = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      let timeoutHandle: NodeJS.Timeout | undefined;
      try {
        const probeResults = await Promise.race([
          this.healthProbe(),
          new Promise<never>((_, reject) => {
            timeoutHandle = setTimeout(
              () => reject(new Error('Monitoring cycle timed out.')),
              this.taskTimeoutMs
            );
          }),
        ]);
        if (timeoutHandle) clearTimeout(timeoutHandle);

        for (const item of probeResults) {
          this.ingestError(item);
        }
        this.consecutiveFailures = 0;
        this.lastStatus = 'ok';
        this.lastError = null;
        return { status: 'ok', detectedCount: probeResults.length };
      } catch (err) {
        if (timeoutHandle) clearTimeout(timeoutHandle);
        lastErr = err instanceof Error ? err : new Error('Monitoring cycle failed.');
        if (lastErr.message.includes('timed out')) {
          this.consecutiveFailures += 1;
          this.lastStatus = 'timeout';
          this.lastError = lastErr.message;
          return { status: 'timeout', detectedCount: 0, error: lastErr.message };
        }
      }
    }

    this.consecutiveFailures += 1;
    this.lastStatus = 'error';
    this.lastError = lastErr?.message ?? 'Monitoring cycle failed.';
    return { status: 'error', detectedCount: 0, error: this.lastError };
  }

  getStatus() {
    const all = [...this.issues.values()];
    return {
      agent: 'bug-hunter',
      operational: true,
      autonomousCodeEditsEnabled: false,
      totalIssues: all.length,
      openIssues: all.filter((i) => i.status !== 'RESOLVED').length,
      criticalIssues: all.filter((i) => i.severity === 'CRITICAL' && i.status !== 'RESOLVED').length,
      highIssues: all.filter((i) => i.severity === 'HIGH' && i.status !== 'RESOLVED').length,
      scheduler: this.getSchedulerStatus(),
    };
  }

  getReport() {
    const issues = this.listIssues();
    const byModule: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const bySeverity: Record<TaskSeverity, number> = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };

    for (const i of issues) {
      byModule[i.affectedModule] = (byModule[i.affectedModule] ?? 0) + 1;
      byCategory[i.category] = (byCategory[i.category] ?? 0) + 1;
      bySeverity[i.severity] += 1;
    }

    const critical = issues.filter((i) => i.severity === 'CRITICAL' && i.status !== 'RESOLVED');
    const high = issues.filter((i) => i.severity === 'HIGH' && i.status !== 'RESOLVED');
    const repeated = issues.filter((i) => i.frequency > 1);
    const resolved = issues.filter((i) => i.status === 'RESOLVED');
    const regressed = issues.filter((i) => i.status === 'REGRESSED');

    const recommendedActions: string[] = [];
    if (critical.length > 0) recommendedActions.push(`Prioritize ${critical.length} CRITICAL open issue(s).`);
    if (regressed.length > 0) recommendedActions.push(`Review ${regressed.length} regressed issue(s) that recurred after resolution.`);
    if (!this.grok.getStatus().configured) recommendedActions.push('Configure XAI_API_KEY and XAI_MODEL to enable Grok-powered root-cause assessments.');
    if (!this.getSchedulerStatus().continuousMonitoringActive) recommendedActions.push('Start the monitoring scheduler worker if continuous health probes are desired.');

    return {
      generatedAt: new Date().toISOString(),
      summary: {
        totalIssues: issues.length,
        openCount: issues.filter((i) => i.status !== 'RESOLVED').length,
        criticalCount: critical.length,
        highCount: high.length,
        repeatedCount: repeated.length,
        regressedCount: regressed.length,
        resolvedCount: resolved.length,
      },
      byModule,
      byCategory,
      bySeverity,
      scheduler: this.getSchedulerStatus(),
      recommendedActions,
      issues,
    };
  }
}

export const bugHunterService = new BugHunterService();
