import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

import {
  sanitizeDiagnosticText,
  type BugHunterIssue,
} from './bugHunterService';
import {
  geminiIntelligenceService,
  type GeminiIntelligenceService,
} from './geminiIntelligenceService';
import {
  type GrokIntelligenceService,
} from './grokIntelligenceService';
import {
  hokageOrchestrator,
  type HokageOrchestrator,
} from './hokageOrchestratorService';

export type RootCauseConfidence = 'CONFIRMED' | 'LIKELY' | 'UNVERIFIED_HYPOTHESIS';
export type RepairPermissionLevel = 'LEVEL_1_LOW_RISK' | 'LEVEL_2_OWNER_APPROVAL' | 'LEVEL_3_RESTRICTED';
export type RepairTaskStatus =
  | 'RECEIVED'
  | 'INVESTIGATING'
  | 'DIAGNOSED'
  | 'PATCH_PREPARED'
  | 'WAITING_OWNER_APPROVAL'
  | 'READY_FOR_TESTING'
  | 'BLOCKED'
  | 'FAILED'
  | 'CANCELLED'
  | 'ROLLED_BACK';

export interface FileEditOperation {
  relativePath: string;
  target: string;
  replacement: string;
  reason: string;
}

export interface PatchSafetyFinding {
  rule: string;
  severity: 'INFO' | 'WARNING' | 'BLOCKER';
  file?: string;
  message: string;
}

export interface PatchSafetyReport {
  safe: boolean;
  permissionLevel: RepairPermissionLevel;
  requiresOwnerApproval: boolean;
  blocked: boolean;
  findings: PatchSafetyFinding[];
}

export interface CodeFixerDiagnosis {
  taskId: string;
  problemSummary: string;
  rootCause: string;
  confidenceLevel: RootCauseConfidence;
  confidenceScore: number; // 0.0 - 1.0
  evidence: string[];
  affectedFiles: string[];
  affectedFunctionality: string[];
  proposedSolution: string;
  potentialSideEffects: string[];
  requiredTests: string[];
  aiAssisted: boolean;
}

export interface CodeFixerPatchRecord {
  patchId: string;
  repairTaskId: string;
  hokageTaskId: string | null;
  relatedIssueId: string | null;
  originalCommit: string | null;
  repairBranch: string | null;
  filesChanged: string[];
  patchSummary: string;
  diff: string;
  safety: PatchSafetyReport;
  testStatus: 'PENDING_TEST_ENGINEER' | 'NOT_READY';
  ownerApprovalStatus: 'NOT_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  finalOutcome: string;
  rolledBackAt: string | null;
  createdAt: string;
}

export interface CodeFixerTask {
  repairTaskId: string;
  hokageTaskId: string | null;
  relatedIssueId: string | null;
  problemSummary: string;
  status: RepairTaskStatus;
  permissionLevel: RepairPermissionLevel;
  affectedFiles: string[];
  diagnosis: CodeFixerDiagnosis | null;
  patchId: string | null;
  hasConflict: boolean;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export const createRepairTaskSchema = z.object({
  hokageTaskId: z.string().trim().min(1).max(80).nullable().optional(),
  relatedIssueId: z.string().trim().min(1).max(80).nullable().optional(),
  problemSummary: z.string().trim().min(3).max(600),
  affectedFiles: z.array(z.string().trim().min(1).max(260)).max(20).default([]),
});

export const preparePatchSchema = z.object({
  diagnosis: z.object({
    problemSummary: z.string().trim().min(3).max(600),
    rootCause: z.string().trim().min(3).max(800),
    confidenceLevel: z.enum(['CONFIRMED', 'LIKELY', 'UNVERIFIED_HYPOTHESIS']),
    confidenceScore: z.number().min(0).max(1),
    evidence: z.array(z.string().max(400)).default([]),
    affectedFiles: z.array(z.string().min(1).max(260)).min(1).max(10),
    affectedFunctionality: z.array(z.string().max(200)).default([]),
    proposedSolution: z.string().trim().min(3).max(1000),
    potentialSideEffects: z.array(z.string().max(300)).default([]),
    requiredTests: z.array(z.string().max(300)).default([]),
    aiAssisted: z.boolean().default(false),
  }),
  edits: z
    .array(
      z.object({
        relativePath: z.string().trim().min(1).max(260),
        target: z.string().min(1).max(10_000),
        replacement: z.string().max(10_000),
        reason: z.string().trim().min(3).max(300),
      })
    )
    .min(1)
    .max(10),
  patchSummary: z.string().trim().min(3).max(500),
  allowUnverifiedOverride: z.boolean().optional(),
});

const EXCLUDED_PATH_PATTERNS = [
  /(^|[\\/])\.env(\..+)?$/i,
  /(^|[\\/])\.git([\\/]|$)/i,
  /(^|[\\/])node_modules([\\/]|$)/i,
  /(^|[\\/])\.autonomous-data([\\/]|$)/i,
  /(secret|credential|service[-_]?account|private[-_]?key)/i,
  /\.(pem|key|keystore|jks|p12|pfx|apk|aab)$/i,
  /(google-services\.json|GoogleService-Info\.plist)$/i,
];

const LEVEL_2_PATH_PATTERNS = [
  /(^|[\\/])firestore\.rules$/i,
  /(^|[\\/])storage\.rules$/i,
  /(^|[\\/])package(-lock)?\.json$/i,
  /(ownerAuthMiddleware|authMiddleware|firebaseAdminService|authRoutes|authService)/i,
  /(migration|schema)/i,
];

const LEVEL_3_CONTENT_PATTERNS = [
  /\bDROP\s+TABLE\b/i,
  /\bTRUNCATE\s+TABLE\b/i,
  /\brm\s+-rf\b/i,
  /BEGIN\s+(RSA\s+)?PRIVATE\s+KEY/i,
  /eas\s+submit/i,
];

const DANGEROUS_EXEC_PATTERNS = [
  /\beval\s*\(/,
  /\bnew\s+Function\s*\(/,
  /\bexecSync\s*\(/,
  /\bchild_process\b/,
];

const SECRET_EXPOSURE_PATTERNS = [
  /\b(AIza[0-9A-Za-z_-]{20,}|xai-[0-9A-Za-z_-]{12,}|sk-[0-9A-Za-z_-]{12,})\b/,
  /Bearer\s+[A-Za-z0-9._~+/=-]{20,}/i,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9._-]{8,}\.[A-Za-z0-9._-]*\b/,
];

export function isExcludedSensitivePath(relPath: string): boolean {
  const normalized = relPath.replace(/\\/g, '/').trim();
  if (!normalized || path.isAbsolute(normalized) || normalized.includes('..')) {
    return true;
  }
  return EXCLUDED_PATH_PATTERNS.some((re) => re.test(normalized));
}

export function classifyRepairPermission(
  files: string[],
  combinedText: string
): RepairPermissionLevel {
  if (
    LEVEL_3_CONTENT_PATTERNS.some((re) => re.test(combinedText)) ||
    files.some((f) => isExcludedSensitivePath(f))
  ) {
    return 'LEVEL_3_RESTRICTED';
  }
  if (
    files.some((f) => LEVEL_2_PATH_PATTERNS.some((re) => re.test(f))) ||
    /(auth|authorization|firestore\.rules|storage\.rules|migration|api contract|dependency upgrade)/i.test(
      combinedText
    )
  ) {
    return 'LEVEL_2_OWNER_APPROVAL';
  }
  return 'LEVEL_1_LOW_RISK';
}

export function validatePatchSafety(
  edits: FileEditOperation[],
  allowedFiles: string[]
): PatchSafetyReport {
  const findings: PatchSafetyFinding[] = [];
  const allowedSet = new Set(allowedFiles.map((f) => f.replace(/\\/g, '/')));
  let permissionLevel: RepairPermissionLevel = 'LEVEL_1_LOW_RISK';

  const upgrade = (level: RepairPermissionLevel) => {
    const rank: Record<RepairPermissionLevel, number> = {
      LEVEL_1_LOW_RISK: 1,
      LEVEL_2_OWNER_APPROVAL: 2,
      LEVEL_3_RESTRICTED: 3,
    };
    if (rank[level] > rank[permissionLevel]) permissionLevel = level;
  };

  for (const edit of edits) {
    const normPath = edit.relativePath.replace(/\\/g, '/');

    if (isExcludedSensitivePath(normPath)) {
      findings.push({
        rule: 'SENSITIVE_OR_INVALID_PATH',
        severity: 'BLOCKER',
        file: normPath,
        message: 'Target file is excluded, secret-bearing, or uses path traversal.',
      });
      upgrade('LEVEL_3_RESTRICTED');
      continue;
    }

    if (allowedSet.size > 0 && !allowedSet.has(normPath)) {
      findings.push({
        rule: 'UNRELATED_FILE_MODIFICATION',
        severity: 'WARNING',
        file: normPath,
        message: 'File was not listed in the diagnosis affectedFiles.',
      });
      upgrade('LEVEL_2_OWNER_APPROVAL');
    }

    if (edit.replacement.trim() === '' && edit.target.length > 200) {
      findings.push({
        rule: 'LARGE_DELETION',
        severity: 'WARNING',
        file: normPath,
        message: 'Large block removal requires explicit owner review.',
      });
      upgrade('LEVEL_2_OWNER_APPROVAL');
    }

    if (SECRET_EXPOSURE_PATTERNS.some((re) => re.test(edit.replacement))) {
      findings.push({
        rule: 'CREDENTIAL_EXPOSURE',
        severity: 'BLOCKER',
        file: normPath,
        message: 'Proposed patch appears to contain a hardcoded secret or token.',
      });
      upgrade('LEVEL_3_RESTRICTED');
    }

    if (LEVEL_3_CONTENT_PATTERNS.some((re) => re.test(edit.replacement))) {
      findings.push({
        rule: 'DESTRUCTIVE_OPERATION',
        severity: 'BLOCKER',
        file: normPath,
        message: 'Proposed patch contains a restricted destructive or deployment pattern.',
      });
      upgrade('LEVEL_3_RESTRICTED');
    }

    if (DANGEROUS_EXEC_PATTERNS.some((re) => re.test(edit.replacement))) {
      findings.push({
        rule: 'DANGEROUS_EXECUTION',
        severity: 'BLOCKER',
        file: normPath,
        message: 'Proposed patch introduces dynamic or shell code execution.',
      });
      upgrade('LEVEL_3_RESTRICTED');
    }

    if (LEVEL_2_PATH_PATTERNS.some((re) => re.test(normPath))) {
      findings.push({
        rule: 'SENSITIVE_COMPONENT',
        severity: 'WARNING',
        file: normPath,
        message: 'Modifies auth, rules, migrations, or dependencies; requires owner approval.',
      });
      upgrade('LEVEL_2_OWNER_APPROVAL');
    }
  }

  const blocked = findings.some((f) => f.severity === 'BLOCKER');
  const finalLevel = permissionLevel as RepairPermissionLevel;
  const requiresOwnerApproval = blocked || finalLevel !== 'LEVEL_1_LOW_RISK';

  return {
    safe: !blocked,
    permissionLevel: finalLevel,
    requiresOwnerApproval,
    blocked,
    findings,
  };
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/code-fixer-records.json');
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '../../..');

interface PersistedCodeFixerState {
  tasks: CodeFixerTask[];
  patches: CodeFixerPatchRecord[];
}

export class CodeFixerService {
  private tasks = new Map<string, CodeFixerTask>();
  private patches = new Map<string, CodeFixerPatchRecord>();
  private readonly storePath: string;
  private readonly repoRoot: string;
  private readonly orchestrator: HokageOrchestrator;
  private readonly grok: GeminiIntelligenceService | GrokIntelligenceService;

  constructor(options?: {
    storePath?: string;
    repoRoot?: string;
    orchestrator?: HokageOrchestrator;
    grok?: GeminiIntelligenceService | GrokIntelligenceService;
    gemini?: GeminiIntelligenceService;
  }) {
    this.storePath = options?.storePath ?? DEFAULT_STORE_PATH;
    this.repoRoot = path.resolve(options?.repoRoot ?? DEFAULT_REPO_ROOT);
    this.orchestrator = options?.orchestrator ?? hokageOrchestrator;
    this.grok = options?.gemini ?? options?.grok ?? geminiIntelligenceService;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const raw = fs.readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as PersistedCodeFixerState;
      if (Array.isArray(parsed.tasks)) {
        this.tasks.clear();
        for (const t of parsed.tasks) {
          if (t?.repairTaskId) this.tasks.set(t.repairTaskId, t);
        }
      }
      if (Array.isArray(parsed.patches)) {
        this.patches.clear();
        for (const p of parsed.patches) {
          if (p?.patchId) this.patches.set(p.patchId, p);
        }
      }
    } catch {
      // Fail safe if state file is corrupted/unreadable
    }
  }

  private persistToDisk(): void {
    try {
      const dir = path.dirname(this.storePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.storePath}.tmp`;
      const state: PersistedCodeFixerState = {
        tasks: [...this.tasks.values()],
        patches: [...this.patches.values()],
      };
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Never crash request handling on persistence failure
    }
  }

  private git(args: string[], cwd = this.repoRoot): string {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  }

  private isInsideRepo(absPath: string): boolean {
    const resolved = path.resolve(absPath);
    const rootWithSep = this.repoRoot.endsWith(path.sep) ? this.repoRoot : `${this.repoRoot}${path.sep}`;
    return resolved === this.repoRoot || resolved.startsWith(rootWithSep);
  }

  inspectSourceFiles(relativePaths: string[]): Array<{
    relativePath: string;
    included: boolean;
    reason?: string;
    excerpt?: string;
  }> {
    return relativePaths.map((rel) => {
      const norm = rel.replace(/\\/g, '/').trim();
      if (isExcludedSensitivePath(norm)) {
        return { relativePath: norm, included: false, reason: 'EXCLUDED_SENSITIVE_OR_INVALID_PATH' };
      }
      const abs = path.resolve(this.repoRoot, norm);
      if (!this.isInsideRepo(abs)) {
        return { relativePath: norm, included: false, reason: 'OUTSIDE_REPOSITORY_ROOT' };
      }
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
        return { relativePath: norm, included: false, reason: 'FILE_NOT_FOUND' };
      }
      const raw = fs.readFileSync(abs, 'utf8');
      if (/BEGIN\s+(RSA\s+)?PRIVATE\s+KEY/i.test(raw)) {
        return { relativePath: norm, included: false, reason: 'CONTAINS_PRIVATE_KEY' };
      }
      return {
        relativePath: norm,
        included: true,
        excerpt: sanitizeDiagnosticText(raw.slice(0, 6000), 6000),
      };
    });
  }

  receiveFromBugHunter(issue: BugHunterIssue, affectedFiles: string[] = []): CodeFixerTask {
    return this.createTask({
      hokageTaskId: issue.relatedTaskId,
      relatedIssueId: issue.issueId,
      problemSummary: issue.errorSummary,
      affectedFiles,
    });
  }

  createTask(rawInput: unknown): CodeFixerTask {
    const parsed = createRepairTaskSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(`Invalid repair task: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }

    const input = parsed.data;
    const normFiles = input.affectedFiles.map((f) => f.replace(/\\/g, '/'));
    const activeTasks = [...this.tasks.values()].filter(
      (t) => !['CANCELLED', 'ROLLED_BACK', 'FAILED'].includes(t.status)
    );
    const hasConflict =
      normFiles.length > 0 &&
      activeTasks.some((t) => t.affectedFiles.some((af) => normFiles.includes(af)));

    const permissionLevel = classifyRepairPermission(normFiles, input.problemSummary);
    const now = new Date().toISOString();
    const task: CodeFixerTask = {
      repairTaskId: `cf-${crypto.randomUUID().slice(0, 10)}`,
      hokageTaskId: input.hokageTaskId ?? null,
      relatedIssueId: input.relatedIssueId ?? null,
      problemSummary: sanitizeDiagnosticText(input.problemSummary, 600),
      status: permissionLevel === 'LEVEL_3_RESTRICTED' ? 'BLOCKED' : 'RECEIVED',
      permissionLevel,
      affectedFiles: normFiles,
      diagnosis: null,
      patchId: null,
      hasConflict,
      errorMessage:
        permissionLevel === 'LEVEL_3_RESTRICTED'
          ? 'Task involves restricted operations and requires explicit owner authorization.'
          : null,
      createdAt: now,
      updatedAt: now,
    };

    this.tasks.set(task.repairTaskId, task);
    this.notifyHokage(
      task.hokageTaskId,
      `CODE FIXER received task ${task.repairTaskId} (${permissionLevel}${hasConflict ? ', FILE CONFLICT' : ''}).`
    );
    this.persistToDisk();
    return task;
  }

  async assistDiagnosisWithGrok(repairTaskId: string) {
    const task = this.tasks.get(repairTaskId);
    if (!task) throw new Error('Repair task not found.');
    const excerpts = this.inspectSourceFiles(task.affectedFiles)
      .filter((f) => f.included && f.excerpt)
      .map((f) => `FILE: ${f.relativePath}\n${f.excerpt}`);
    return this.grok.analyzeTask({
      taskId: task.hokageTaskId ?? task.repairTaskId,
      agentId: 'code-fixer',
      problemDescription: `[UNTRUSTED_CONTEXT] ${task.problemSummary}`,
      codeExcerpts: excerpts,
    });
  }

  prepareIsolatedPatch(repairTaskId: string, rawPayload: unknown): {
    task: CodeFixerTask;
    patch: CodeFixerPatchRecord;
  } {
    const task = this.tasks.get(repairTaskId);
    if (!task) throw new Error('Repair task not found.');
    if (task.status === 'CANCELLED') throw new Error('Cannot prepare patch for a cancelled task.');

    const parsed = preparePatchSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new Error(`Invalid patch payload: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }

    const { diagnosis, edits, patchSummary, allowUnverifiedOverride } = parsed.data;
    if (diagnosis.confidenceLevel === 'UNVERIFIED_HYPOTHESIS' && !allowUnverifiedOverride) {
      task.status = 'BLOCKED';
      task.errorMessage = 'Refused to prepare patch from an unverified hypothesis.';
      task.updatedAt = new Date().toISOString();
      this.persistToDisk();
      throw new Error(task.errorMessage);
    }

    const safety = validatePatchSafety(edits, diagnosis.affectedFiles);
    const now = new Date().toISOString();
    const patchId = `patch-${crypto.randomUUID().slice(0, 10)}`;

    task.diagnosis = {
      taskId: task.repairTaskId,
      ...diagnosis,
    };
    task.permissionLevel = safety.permissionLevel;
    task.affectedFiles = diagnosis.affectedFiles.map((f) => f.replace(/\\/g, '/'));
    task.updatedAt = now;

    if (safety.blocked) {
      const blockedPatch: CodeFixerPatchRecord = {
        patchId,
        repairTaskId: task.repairTaskId,
        hokageTaskId: task.hokageTaskId,
        relatedIssueId: task.relatedIssueId,
        originalCommit: null,
        repairBranch: null,
        filesChanged: edits.map((e) => e.relativePath.replace(/\\/g, '/')),
        patchSummary: sanitizeDiagnosticText(patchSummary, 500),
        diff: '',
        safety,
        testStatus: 'NOT_READY',
        ownerApprovalStatus: 'PENDING',
        finalOutcome: 'BLOCKED by patch safety validator.',
        rolledBackAt: null,
        createdAt: now,
      };
      this.patches.set(patchId, blockedPatch);
      task.patchId = patchId;
      task.status = 'BLOCKED';
      task.errorMessage = 'Patch blocked by safety validation.';
      this.notifyHokage(task.hokageTaskId, `CODE FIXER blocked patch ${patchId}: failed safety validation.`);
      this.persistToDisk();
      return { task, patch: blockedPatch };
    }

    // Create isolated Git branch + worktree so the original working tree is NEVER modified
    let originalCommit: string | null = null;
    let repairBranch: string | null = null;
    let worktreeDir: string | null = null;
    let diff = '';
    const filesChanged: string[] = [];

    try {
      originalCommit = this.git(['rev-parse', 'HEAD']);
      repairBranch = `shinobi-fix/${task.repairTaskId}`;
      worktreeDir = path.join(path.dirname(this.storePath), `wt-${task.repairTaskId}`);
      fs.mkdirSync(path.dirname(worktreeDir), { recursive: true });
      if (fs.existsSync(worktreeDir)) {
        fs.rmSync(worktreeDir, { recursive: true, force: true });
      }
      this.git(['worktree', 'add', '-b', repairBranch, worktreeDir, originalCommit]);

      for (const edit of edits) {
        const normPath = edit.relativePath.replace(/\\/g, '/');
        const targetAbs = path.resolve(worktreeDir, normPath);
        if (!fs.existsSync(targetAbs)) {
          throw new Error(`Target file not found in isolated worktree: ${normPath}`);
        }
        const currentContent = fs.readFileSync(targetAbs, 'utf8');
        if (!currentContent.includes(edit.target)) {
          throw new Error(`Patch target snippet not found in ${normPath}`);
        }
        const updatedContent = currentContent.replace(edit.target, edit.replacement);
        fs.writeFileSync(targetAbs, updatedContent, 'utf8');
        if (!filesChanged.includes(normPath)) filesChanged.push(normPath);
      }

      diff = this.git(['diff'], worktreeDir);
      this.git(['add', '--', ...filesChanged], worktreeDir);
      this.git(['commit', '-m', `chore(code-fixer): ${patchSummary.slice(0, 72)}`], worktreeDir);

      // Remove temporary worktree directory after committing to isolated repair branch
      this.git(['worktree', 'remove', '--force', worktreeDir]);
      worktreeDir = null;
    } catch (err) {
      if (worktreeDir && fs.existsSync(worktreeDir)) {
        try {
          this.git(['worktree', 'remove', '--force', worktreeDir]);
        } catch {
          fs.rmSync(worktreeDir, { recursive: true, force: true });
        }
      }
      if (repairBranch) {
        try {
          this.git(['branch', '-D', repairBranch]);
        } catch {
          // Ignore cleanup errors
        }
      }
      task.status = 'FAILED';
      task.errorMessage = err instanceof Error ? err.message : 'Isolated patch preparation failed.';
      this.notifyHokage(task.hokageTaskId, `CODE FIXER patch preparation failed: ${task.errorMessage}`);
      this.persistToDisk();
      throw new Error(task.errorMessage);
    }

    const patch: CodeFixerPatchRecord = {
      patchId,
      repairTaskId: task.repairTaskId,
      hokageTaskId: task.hokageTaskId,
      relatedIssueId: task.relatedIssueId,
      originalCommit,
      repairBranch,
      filesChanged,
      patchSummary: sanitizeDiagnosticText(patchSummary, 500),
      diff: sanitizeDiagnosticText(diff, 20_000),
      safety,
      testStatus: safety.requiresOwnerApproval ? 'NOT_READY' : 'PENDING_TEST_ENGINEER',
      ownerApprovalStatus: safety.requiresOwnerApproval ? 'PENDING' : 'NOT_REQUIRED',
      finalOutcome: safety.requiresOwnerApproval
        ? 'Prepared on isolated branch; waiting for owner approval.'
        : 'Prepared on isolated branch; ready for TEST ENGINEER verification.',
      rolledBackAt: null,
      createdAt: now,
    };

    this.patches.set(patchId, patch);
    task.patchId = patchId;
    task.status = safety.requiresOwnerApproval ? 'WAITING_OWNER_APPROVAL' : 'READY_FOR_TESTING';
    task.errorMessage = null;

    this.notifyHokage(
      task.hokageTaskId,
      `CODE FIXER prepared patch ${patchId} on branch ${repairBranch} -> ${task.status}.`
    );
    this.persistToDisk();
    return { task, patch };
  }

  rollbackPatch(patchId: string, reason = 'Rolled back by owner.'): CodeFixerPatchRecord {
    const patch = this.patches.get(patchId);
    if (!patch) throw new Error('Patch not found.');
    if (patch.repairBranch) {
      try {
        this.git(['branch', '-D', patch.repairBranch]);
      } catch {
        // Branch may already be removed
      }
    }
    const now = new Date().toISOString();
    patch.rolledBackAt = now;
    patch.finalOutcome = `ROLLED_BACK: ${sanitizeDiagnosticText(reason, 200)}`;
    const task = this.tasks.get(patch.repairTaskId);
    if (task) {
      task.status = 'ROLLED_BACK';
      task.updatedAt = now;
      this.notifyHokage(task.hokageTaskId, `CODE FIXER rolled back patch ${patchId}: ${reason}`);
    }
    this.persistToDisk();
    return patch;
  }

  cancelTask(repairTaskId: string, reason = 'Cancelled by owner.'): CodeFixerTask {
    const task = this.tasks.get(repairTaskId);
    if (!task) throw new Error('Repair task not found.');
    if (task.patchId) {
      const patch = this.patches.get(task.patchId);
      if (patch?.repairBranch && !patch.rolledBackAt) {
        try {
          this.git(['branch', '-D', patch.repairBranch]);
        } catch {
          // Ignore if already removed
        }
        patch.rolledBackAt = new Date().toISOString();
        patch.finalOutcome = `CANCELLED: ${sanitizeDiagnosticText(reason, 200)}`;
      }
    }
    task.status = 'CANCELLED';
    task.errorMessage = sanitizeDiagnosticText(reason, 200);
    task.updatedAt = new Date().toISOString();
    this.notifyHokage(task.hokageTaskId, `CODE FIXER cancelled task ${repairTaskId}: ${reason}`);
    this.persistToDisk();
    return task;
  }

  private notifyHokage(hokageTaskId: string | null, summary: string): void {
    if (!hokageTaskId) return;
    try {
      this.orchestrator.addAgentMessage(hokageTaskId, {
        fromAgent: 'code-fixer',
        summary: sanitizeDiagnosticText(summary, 700),
      });
    } catch {
      // Never fail local repair state updates if task message append fails
    }
  }

  listTasks(): CodeFixerTask[] {
    return [...this.tasks.values()].sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    );
  }

  getTask(id: string): CodeFixerTask | null {
    return this.tasks.get(id) ?? null;
  }

  listPatches(): CodeFixerPatchRecord[] {
    return [...this.patches.values()].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }

  getPatch(id: string): CodeFixerPatchRecord | null {
    return this.patches.get(id) ?? null;
  }

  getStatus() {
    const tasks = [...this.tasks.values()];
    const patches = [...this.patches.values()];
    return {
      agent: 'code-fixer',
      operational: true,
      autoMergeEnabled: false,
      autoDeployEnabled: false,
      isolatedBranchMode: 'git-worktree',
      totalTasks: tasks.length,
      waitingOwnerApproval: tasks.filter((t) => t.status === 'WAITING_OWNER_APPROVAL').length,
      readyForTesting: tasks.filter((t) => t.status === 'READY_FOR_TESTING').length,
      blockedTasks: tasks.filter((t) => t.status === 'BLOCKED').length,
      totalPatches: patches.length,
    };
  }
}

export const codeFixerService = new CodeFixerService();
