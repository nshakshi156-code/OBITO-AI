import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

export type AgentId =
  | 'bug-hunter'
  | 'code-fixer'
  | 'test-engineer'
  | 'security-guard'
  | 'perf-master'
  | 'firebase-spec'
  | 'ui-inspector'
  | 'build-master';

export type TaskStatus =
  | 'DETECTED'
  | 'CLASSIFIED'
  | 'ASSIGNED'
  | 'INVESTIGATING'
  | 'DIAGNOSED'
  | 'WAITING_FOR_REPAIR'
  | 'TESTING'
  | 'VERIFIED'
  | 'COMPLETED'
  | 'FAILED'
  | 'BLOCKED'
  | 'NEEDS_OWNER_APPROVAL'
  | 'ROLLED_BACK'
  | 'CANCELLED';

export type TaskSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface RegisteredAgent {
  id: AgentId;
  name: string;
  responsibility: string;
  operational: boolean; // True only once the individual agent phase is implemented
  status: 'operational' | 'registered_standby';
}

export interface AgentMessage {
  id: string;
  taskId: string;
  fromAgent: AgentId | 'hokage' | 'owner';
  summary: string;
  createdAt: string;
}

export interface HokageTask {
  id: string;
  fingerprint: string;
  source: string;
  description: string;
  severity: TaskSeverity;
  priority: number; // 1 = highest (CRITICAL), 4 = lowest (LOW)
  assignedAgent: AgentId;
  status: TaskStatus;
  relatedFiles: string[];
  findings: string[];
  testResults: string[];
  requiresOwnerApproval: boolean;
  hasFileConflict: boolean;
  messages: AgentMessage[];
  finalOutcome?: string;
  createdAt: string;
  updatedAt: string;
}

export const HOKAGE_AGENTS: RegisteredAgent[] = [
  { id: 'bug-hunter', name: 'BUG HUNTER', responsibility: 'Detects errors, crashes, and broken functionality.', operational: true, status: 'operational' },
  { id: 'code-fixer', name: 'CODE FIXER', responsibility: 'Investigates bugs and prepares isolated code patches.', operational: true, status: 'operational' },
  { id: 'test-engineer', name: 'TEST ENGINEER', responsibility: 'Runs automated tests and verifies proposed fixes.', operational: true, status: 'operational' },
  { id: 'security-guard', name: 'SECURITY GUARD', responsibility: 'Audits security weaknesses and vetoes unsafe diffs.', operational: true, status: 'operational' },
  { id: 'perf-master', name: 'PERFORMANCE MASTER', responsibility: 'Monitors bundle sizes, latency, and stability.', operational: true, status: 'operational' },
  { id: 'firebase-spec', name: 'FIREBASE SPECIALIST', responsibility: 'Monitors Firebase Auth, Firestore rules, and Storage.', operational: true, status: 'operational' },
  { id: 'ui-inspector', name: 'UI INSPECTOR', responsibility: 'Checks responsiveness, touch targets, and navigation.', operational: true, status: 'operational' },
  { id: 'build-master', name: 'BUILD MASTER', responsibility: 'Monitors Expo, Android, APK, and EAS build health.', operational: true, status: 'operational' },
];

const AGENT_ID_SET = new Set<string>(HOKAGE_AGENTS.map((a) => a.id));

const ALLOWED_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  DETECTED: ['CLASSIFIED', 'CANCELLED', 'FAILED'],
  CLASSIFIED: ['ASSIGNED', 'NEEDS_OWNER_APPROVAL', 'BLOCKED', 'CANCELLED'],
  ASSIGNED: ['INVESTIGATING', 'NEEDS_OWNER_APPROVAL', 'BLOCKED', 'CANCELLED'],
  INVESTIGATING: ['DIAGNOSED', 'NEEDS_OWNER_APPROVAL', 'FAILED', 'BLOCKED', 'CANCELLED'],
  DIAGNOSED: ['WAITING_FOR_REPAIR', 'NEEDS_OWNER_APPROVAL', 'COMPLETED', 'CANCELLED'],
  WAITING_FOR_REPAIR: ['TESTING', 'NEEDS_OWNER_APPROVAL', 'BLOCKED', 'CANCELLED'],
  TESTING: ['VERIFIED', 'FAILED', 'NEEDS_OWNER_APPROVAL', 'ROLLED_BACK', 'CANCELLED'],
  VERIFIED: ['COMPLETED', 'NEEDS_OWNER_APPROVAL', 'ROLLED_BACK'],
  COMPLETED: [],
  FAILED: ['ASSIGNED', 'ROLLED_BACK', 'CANCELLED'],
  BLOCKED: ['ASSIGNED', 'NEEDS_OWNER_APPROVAL', 'CANCELLED'],
  NEEDS_OWNER_APPROVAL: ['WAITING_FOR_REPAIR', 'ASSIGNED', 'CANCELLED', 'BLOCKED'],
  ROLLED_BACK: ['ASSIGNED', 'COMPLETED', 'CANCELLED'],
  CANCELLED: [],
};

const TERMINAL_STATUSES = new Set<TaskStatus>(['COMPLETED', 'CANCELLED', 'ROLLED_BACK']);

export const agentMessageSchema = z.object({
  fromAgent: z.enum([
    'hokage',
    'owner',
    'bug-hunter',
    'code-fixer',
    'test-engineer',
    'security-guard',
    'perf-master',
    'firebase-spec',
    'ui-inspector',
    'build-master',
  ]),
  summary: z.string().trim().min(3).max(800),
});

export function classifyTaskPriority(source: string, description: string): {
  severity: TaskSeverity;
  priority: number;
  assignedAgent: AgentId;
  requiresOwnerApproval: boolean;
} {
  const combined = `${source} ${description}`.toLowerCase();

  let severity: TaskSeverity = 'LOW';
  let priority = 4;
  if (/(outage|crash|security|breach|secret|exploit|auth bypass|critical)/.test(combined)) {
    severity = 'CRITICAL';
    priority = 1;
  } else if (/(broken|error|fail|500|401|403|firebase|build failed|apk)/.test(combined)) {
    severity = 'HIGH';
    priority = 2;
  } else if (/(slow|latency|memory|warning|timeout|degraded|medium)/.test(combined)) {
    severity = 'MEDIUM';
    priority = 3;
  }

  let assignedAgent: AgentId = 'bug-hunter';
  if (/(security|secret|vulnerability|rule|auth|permission|cve)/.test(combined)) assignedAgent = 'security-guard';
  else if (/(firebase|firestore|storage|token)/.test(combined)) assignedAgent = 'firebase-spec';
  else if (/(apk|aab|eas|expo|gradle|build)/.test(combined)) assignedAgent = 'build-master';
  else if (/(slow|memory|fps|latency|bundle|perf)/.test(combined)) assignedAgent = 'perf-master';
  else if (/(ui|layout|overflow|touch|keyboard|navigation)/.test(combined)) assignedAgent = 'ui-inspector';
  else if (/(test|assert|flake|lint|typecheck)/.test(combined)) assignedAgent = 'test-engineer';

  const requiresOwnerApproval =
    severity === 'CRITICAL' || /(auth|firestore\.rules|migration|secret|credential|delete)/.test(combined);

  return { severity, priority, assignedAgent, requiresOwnerApproval };
}

function makeFingerprint(source: string, description: string): string {
  const norm = `${source.trim().toLowerCase()}|${description.trim().toLowerCase().replace(/\s+/g, ' ')}`;
  return crypto.createHash('sha256').update(norm).digest('hex').slice(0, 16);
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/hokage-tasks.json');

export class HokageOrchestrator {
  private tasks = new Map<string, HokageTask>();
  private readonly storePath: string;
  private readonly maxConcurrentActive: number;

  constructor(options?: { storePath?: string; maxConcurrentActive?: number }) {
    this.storePath = options?.storePath ?? DEFAULT_STORE_PATH;
    this.maxConcurrentActive = options?.maxConcurrentActive ?? 5;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const raw = fs.readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as HokageTask[];
      if (Array.isArray(parsed)) {
        this.tasks.clear();
        for (const t of parsed) {
          if (t?.id) this.tasks.set(t.id, t);
        }
      }
    } catch {
      // Fail safe: keep empty task registry if file is unreadable
    }
  }

  private persistToDisk(): void {
    const dir = path.dirname(this.storePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.storePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify([...this.tasks.values()], null, 2), 'utf8');
    fs.renameSync(tmp, this.storePath);
  }

  listAgents(): RegisteredAgent[] {
    return HOKAGE_AGENTS;
  }

  getAgent(id: string): RegisteredAgent | null {
    return HOKAGE_AGENTS.find((a) => a.id === id) ?? null;
  }

  listTasks(): HokageTask[] {
    return [...this.tasks.values()].sort(
      (a, b) => a.priority - b.priority || Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }

  getTask(id: string): HokageTask | null {
    return this.tasks.get(id) ?? null;
  }

  getStatus() {
    const all = [...this.tasks.values()];
    const activeCount = all.filter((t) => !TERMINAL_STATUSES.has(t.status)).length;
    return {
      engine: 'HOKAGE',
      phase: 'phase-3-orchestrator',
      grokConnected: false, // Phase 4
      autonomousEditsEnabled: false,
      registeredAgents: HOKAGE_AGENTS.length,
      operationalAgents: HOKAGE_AGENTS.filter((a) => a.operational).length,
      totalTasks: all.length,
      activeTasks: activeCount,
      maxConcurrentActive: this.maxConcurrentActive,
    };
  }

  createTask(params: {
    source: string;
    description: string;
    relatedFiles?: string[];
  }): { task: HokageTask; deduplicated: boolean } {
    const source = params.source.trim();
    const description = params.description.trim();
    if (!source || !description) {
      throw new Error('Task source and description are required.');
    }

    const fingerprint = makeFingerprint(source, description);
    for (const existing of this.tasks.values()) {
      if (existing.fingerprint === fingerprint && !TERMINAL_STATUSES.has(existing.status)) {
        return { task: existing, deduplicated: true };
      }
    }

    const activeTasks = [...this.tasks.values()].filter((t) => !TERMINAL_STATUSES.has(t.status));
    if (activeTasks.length >= this.maxConcurrentActive) {
      throw new Error(`Concurrency limit reached (${this.maxConcurrentActive} active tasks).`);
    }

    const relatedFiles = (params.relatedFiles ?? []).map((f) => f.trim()).filter(Boolean);
    const hasFileConflict =
      relatedFiles.length > 0 &&
      activeTasks.some((t) => t.relatedFiles.some((rf) => relatedFiles.includes(rf)));

    const { severity, priority, assignedAgent, requiresOwnerApproval } = classifyTaskPriority(
      source,
      description
    );
    const now = new Date().toISOString();
    const task: HokageTask = {
      id: `hk-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint,
      source,
      description,
      severity,
      priority,
      assignedAgent,
      status: requiresOwnerApproval ? 'NEEDS_OWNER_APPROVAL' : 'ASSIGNED',
      relatedFiles,
      findings: [],
      testResults: [],
      requiresOwnerApproval,
      hasFileConflict,
      messages: [
        {
          id: `msg-${crypto.randomUUID().slice(0, 8)}`,
          taskId: '',
          fromAgent: 'hokage',
          summary: `Classified as ${severity} (P${priority}) and routed to ${assignedAgent}${
            hasFileConflict ? ' [FILE CONFLICT DETECTED]' : ''
          }.`,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    task.messages[0].taskId = task.id;
    this.tasks.set(task.id, task);
    this.persistToDisk();
    return { task, deduplicated: false };
  }

  transitionTask(taskId: string, nextStatus: TaskStatus, note?: string): HokageTask {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error('Task not found.');
    const allowed = ALLOWED_TRANSITIONS[task.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new Error(`Invalid transition: ${task.status} -> ${nextStatus}`);
    }
    task.status = nextStatus;
    task.updatedAt = new Date().toISOString();
    if (note?.trim()) {
      task.messages.push({
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        taskId: task.id,
        fromAgent: 'hokage',
        summary: note.trim(),
        createdAt: task.updatedAt,
      });
    }
    if (TERMINAL_STATUSES.has(nextStatus) && note?.trim()) {
      task.finalOutcome = note.trim();
    }
    this.persistToDisk();
    return task;
  }

  addAgentMessage(taskId: string, rawPayload: unknown): HokageTask {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error('Task not found.');
    const parsed = agentMessageSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new Error(`Invalid agent message: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }
    if (
      parsed.data.fromAgent !== 'hokage' &&
      parsed.data.fromAgent !== 'owner' &&
      !AGENT_ID_SET.has(parsed.data.fromAgent)
    ) {
      throw new Error('Unauthorized sender agent.');
    }
    task.messages.push({
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      taskId: task.id,
      fromAgent: parsed.data.fromAgent,
      summary: parsed.data.summary,
      createdAt: new Date().toISOString(),
    });
    task.updatedAt = new Date().toISOString();
    this.persistToDisk();
    return task;
  }

  cancelTask(taskId: string, reason = 'Cancelled by owner.'): HokageTask {
    return this.transitionTask(taskId, 'CANCELLED', reason);
  }
}

export const hokageOrchestrator = new HokageOrchestrator();
