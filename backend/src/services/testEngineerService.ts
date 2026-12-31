import { spawn, type ChildProcess } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { sanitizeDiagnosticText } from './bugHunterService';
import {
  codeFixerService,
  type CodeFixerPatchRecord,
  type CodeFixerService,
} from './codeFixerService';
import {
  hokageOrchestrator,
  type HokageOrchestrator,
} from './hokageOrchestratorService';

export type VerificationStatus =
  | 'PASS'
  | 'FAIL'
  | 'PARTIAL'
  | 'BLOCKED'
  | 'NOT_TESTED'
  | 'NEEDS_OWNER_APPROVAL';

export interface TestCapability {
  id: string;
  type:
    | 'typecheck'
    | 'lint'
    | 'unit'
    | 'build'
    | 'integration'
    | 'firebase-emulator'
    | 'e2e-android';
  command: string;
  args: string[];
  cwdRelative: string;
  requiredEnv: string[];
  estimatedSeconds: number;
  coverage: string;
  available: boolean;
  unavailableReason?: string;
}

export const TEST_CAPABILITY_REGISTRY: TestCapability[] = [
  {
    id: 'frontend-typecheck',
    type: 'typecheck',
    command: 'npm',
    args: ['run', 'typecheck'],
    cwdRelative: '.',
    requiredEnv: ['node'],
    estimatedSeconds: 10,
    coverage: 'Root Expo / React Native TypeScript types',
    available: true,
  },
  {
    id: 'frontend-lint',
    type: 'lint',
    command: 'npm',
    args: ['run', 'lint'],
    cwdRelative: '.',
    requiredEnv: ['node'],
    estimatedSeconds: 15,
    coverage: 'ESLint rules across app/, components/, services/',
    available: true,
  },
  {
    id: 'backend-typecheck',
    type: 'typecheck',
    command: 'npm',
    args: ['run', 'typecheck'],
    cwdRelative: 'backend',
    requiredEnv: ['node'],
    estimatedSeconds: 8,
    coverage: 'Backend Express / TypeScript types',
    available: true,
  },
  {
    id: 'backend-build',
    type: 'build',
    command: 'npm',
    args: ['run', 'build'],
    cwdRelative: 'backend',
    requiredEnv: ['node'],
    estimatedSeconds: 10,
    coverage: 'Backend TypeScript compilation (dist/)',
    available: true,
  },
  {
    id: 'backend-unit-tests',
    type: 'unit',
    command: 'npm',
    args: ['test'],
    cwdRelative: 'backend',
    requiredEnv: ['node'],
    estimatedSeconds: 15,
    coverage: 'All backend Node test suites (tests/*.test.ts)',
    available: true,
  },
  {
    id: 'autonomous-suite',
    type: 'unit',
    command: 'npx',
    args: [
      'tsx',
      '--test',
      'tests/ownerAuthPhase2.test.ts',
      'tests/hokageOrchestratorPhase3.test.ts',
      'tests/grokIntegrationPhase4.test.ts',
      'tests/bugHunterPhase5.test.ts',
      'tests/codeFixerPhase6.test.ts',
      'tests/testEngineerPhase7.test.ts',
    ],
    cwdRelative: 'backend',
    requiredEnv: ['node'],
    estimatedSeconds: 8,
    coverage: 'SHINOBI AUTONOMOUS COMMAND Phases 2-7',
    available: true,
  },
  {
    id: 'firebase-emulator',
    type: 'firebase-emulator',
    command: 'firebase',
    args: ['emulators:exec', '--only', 'firestore,auth'],
    cwdRelative: '.',
    requiredEnv: ['firebase-cli', 'java'],
    estimatedSeconds: 30,
    coverage: 'Live Firestore & Auth security rules emulation',
    available: false,
    unavailableReason: 'Java/Firebase emulator runtime is not installed in this local environment.',
  },
  {
    id: 'android-device-e2e',
    type: 'e2e-android',
    command: 'adb',
    args: ['devices'],
    cwdRelative: '.',
    requiredEnv: ['adb', 'android-device'],
    estimatedSeconds: 60,
    coverage: 'Android device / emulator UI & APK installation tests',
    available: false,
    unavailableReason: 'ANDROID_HOME / adb / emulator are not installed locally.',
  },
  {
    id: 'postgres-integration',
    type: 'integration',
    command: 'npm',
    args: ['test'],
    cwdRelative: 'backend',
    requiredEnv: ['DATABASE_URL'],
    estimatedSeconds: 20,
    coverage: 'PostgreSQL integration tests',
    available: false,
    unavailableReason: 'Local PostgreSQL obito_ai database is not configured.',
  },
];

export const OBITO_18_MODULES = [
  'Dashboard',
  'My Learning / Curriculum',
  'SHARINGAN AI',
  'OBITO SOCRATES',
  'KAMUI LIBRARY',
  'SCROLLS OF KNOWLEDGE',
  'SHINOBI MISSIONS',
  'INFINITE TSUKUYOMI',
  'HOKAGE EXAM HALL',
  'TRAINING GROUND',
  'SHINOBI QUEST',
  'SHINOBI ARCADE',
  'RANK SYSTEM',
  'LEADERBOARDS',
  'RINNEGAN ANALYTICS',
  'AKATSUKI COMMUNITY',
  'FORGE MODE',
  'SHINOBI FOCUS GUARD',
];

export interface PatchReviewResult {
  patchId: string;
  approvedForTesting: boolean;
  status: VerificationStatus;
  unrelatedFiles: string[];
  sensitiveFiles: string[];
  findings: string[];
}

export interface TestStepResult {
  capabilityId: string;
  command: string;
  exitCode: number | null;
  timedOut: boolean;
  cancelled: boolean;
  durationMs: number;
  status: 'PASS' | 'FAIL' | 'BLOCKED' | 'CANCELLED';
  stdoutExcerpt: string;
  stderrExcerpt: string;
}

export interface TestRunRecord {
  runId: string;
  repairTaskId: string;
  patchId: string;
  hokageTaskId: string | null;
  testedCommit: string | null;
  attemptNumber: number;
  environment: string;
  selectedCapabilities: string[];
  unavailableCapabilities: string[];
  review: PatchReviewResult;
  steps: TestStepResult[];
  regressionFindings: string[];
  failureClassification: 'NONE' | 'NEW_REGRESSION' | 'PRE_EXISTING' | 'INFRASTRUCTURE';
  verificationStatus: VerificationStatus;
  recommendedNextAction: string;
  startedAt: string;
  completedAt: string | null;
}

export function selectTestsForChanges(changedFiles: string[]): {
  selectedIds: string[];
  unavailableIds: string[];
  affectedModules: string[];
} {
  const selected = new Set<string>();
  const unavailable = new Set<string>();
  const affectedModules = new Set<string>();

  for (const raw of changedFiles) {
    const f = raw.replace(/\\/g, '/').toLowerCase();
    if (/(ownerauth|hokage|grok|bughunter|codefixer|testengineer|ownerroutes)/.test(f)) {
      selected.add('backend-typecheck');
      selected.add('autonomous-suite');
    } else if (f.startsWith('backend/')) {
      selected.add('backend-typecheck');
      selected.add('backend-unit-tests');
    }

    if (/(firestore\.rules|storage\.rules|firebaseadmin)/.test(f)) {
      selected.add('backend-typecheck');
      unavailable.add('firebase-emulator');
    }

    if (/(database|postgres|migrate|schema)/.test(f)) {
      unavailable.add('postgres-integration');
    }

    if (/^(app|components|services|types)\//.test(f) || f.endsWith('.tsx')) {
      selected.add('frontend-typecheck');
      selected.add('frontend-lint');
    }

    if (/(app\.json|eas\.json|android\/)/.test(f)) {
      selected.add('frontend-typecheck');
      unavailable.add('android-device-e2e');
    }

    // Track impacted module names conservatively
    for (const mod of OBITO_18_MODULES) {
      const tokens = mod
        .toLowerCase()
        .split(/[\s/]+/)
        .filter((t) => t.length >= 4 && t !== 'shinobi' && t !== 'obito' && t !== 'mode');
      if (tokens.some((token) => f.includes(token))) affectedModules.add(mod);
    }
  }

  if (selected.size === 0 && unavailable.size === 0) {
    selected.add('backend-typecheck');
  }

  return {
    selectedIds: [...selected],
    unavailableIds: [...unavailable],
    affectedModules: [...affectedModules],
  };
}

export function reviewPatchForTesting(
  patch: CodeFixerPatchRecord,
  declaredAffectedFiles: string[]
): PatchReviewResult {
  const findings: string[] = [];
  const declaredSet = new Set(declaredAffectedFiles.map((f) => f.replace(/\\/g, '/')));
  const unrelatedFiles =
    declaredSet.size > 0
      ? patch.filesChanged.filter((f) => !declaredSet.has(f.replace(/\\/g, '/')))
      : [];
  const sensitiveFiles = patch.filesChanged.filter((f) =>
    /(auth|firestore\.rules|storage\.rules|package\.json|migration)/i.test(f)
  );

  if (patch.safety.blocked) {
    findings.push('Patch was blocked by CODE FIXER safety validator.');
    return {
      patchId: patch.patchId,
      approvedForTesting: false,
      status: 'BLOCKED',
      unrelatedFiles,
      sensitiveFiles,
      findings,
    };
  }

  if (unrelatedFiles.length > 0) {
    findings.push(`Unrelated files modified: ${unrelatedFiles.join(', ')}`);
  }

  if (patch.diff.includes('-export function ') && !patch.diff.includes('+export function ')) {
    findings.push('Detected potential removal of exported function.');
  }

  if (patch.ownerApprovalStatus === 'PENDING' || sensitiveFiles.length > 0) {
    findings.push('Patch modifies sensitive components or requires owner approval.');
    return {
      patchId: patch.patchId,
      approvedForTesting: false,
      status: 'NEEDS_OWNER_APPROVAL',
      unrelatedFiles,
      sensitiveFiles,
      findings,
    };
  }

  if (unrelatedFiles.length > 0) {
    return {
      patchId: patch.patchId,
      approvedForTesting: false,
      status: 'FAIL',
      unrelatedFiles,
      sensitiveFiles,
      findings,
    };
  }

  return {
    patchId: patch.patchId,
    approvedForTesting: true,
    status: 'PASS',
    unrelatedFiles: [],
    sensitiveFiles: [],
    findings: ['Patch passed independent structural review and is approved for testing.'],
  };
}

export function calculateVerificationStatus(
  steps: TestStepResult[],
  unavailableIds: string[],
  reviewStatus: VerificationStatus
): VerificationStatus {
  if (reviewStatus === 'BLOCKED' || reviewStatus === 'NEEDS_OWNER_APPROVAL') {
    return reviewStatus;
  }
  if (steps.length === 0) {
    return unavailableIds.length > 0 ? 'BLOCKED' : 'NOT_TESTED';
  }
  if (steps.some((s) => s.status === 'FAIL')) return 'FAIL';
  if (steps.some((s) => s.status === 'CANCELLED')) return 'NOT_TESTED';
  if (steps.some((s) => s.status === 'BLOCKED') || unavailableIds.length > 0) return 'PARTIAL';
  return 'PASS';
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/test-engineer-runs.json');
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '../../..');

export type CommandRunner = (params: {
  capability: TestCapability;
  cwd: string;
  timeoutMs: number;
  signal: AbortSignal;
}) => Promise<TestStepResult>;

export class TestEngineerService {
  private runs = new Map<string, TestRunRecord>();
  private activePatches = new Set<string>();
  private activeAbortControllers = new Map<string, AbortController>();
  private readonly storePath: string;
  private readonly repoRoot: string;
  private readonly maxRetriesPerPatch: number;
  private readonly defaultTimeoutMs: number;
  private readonly orchestrator: HokageOrchestrator;
  private readonly codeFixer: CodeFixerService;
  private readonly runner: CommandRunner;

  constructor(options?: {
    storePath?: string;
    repoRoot?: string;
    maxRetriesPerPatch?: number;
    defaultTimeoutMs?: number;
    orchestrator?: HokageOrchestrator;
    codeFixer?: CodeFixerService;
    runner?: CommandRunner;
  }) {
    this.storePath = options?.storePath ?? DEFAULT_STORE_PATH;
    this.repoRoot = path.resolve(options?.repoRoot ?? DEFAULT_REPO_ROOT);
    this.maxRetriesPerPatch = options?.maxRetriesPerPatch ?? 3;
    this.defaultTimeoutMs = options?.defaultTimeoutMs ?? 60_000;
    this.orchestrator = options?.orchestrator ?? hokageOrchestrator;
    this.codeFixer = options?.codeFixer ?? codeFixerService;
    this.runner = options?.runner ?? ((p) => this.defaultRunner(p));
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const raw = fs.readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as TestRunRecord[];
      if (Array.isArray(parsed)) {
        this.runs.clear();
        for (const r of parsed) {
          if (r?.runId) this.runs.set(r.runId, r);
        }
      }
    } catch {
      // Fail safe if file is unreadable
    }
  }

  private persistToDisk(): void {
    try {
      const dir = path.dirname(this.storePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.storePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify([...this.runs.values()], null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Never crash request handling if disk write fails
    }
  }

  private async defaultRunner(params: {
    capability: TestCapability;
    cwd: string;
    timeoutMs: number;
    signal: AbortSignal;
  }): Promise<TestStepResult> {
    const start = Date.now();
    const isWin = process.platform === 'win32';
    const cmd = isWin && ['npm', 'npx'].includes(params.capability.command)
      ? `${params.capability.command}.cmd`
      : params.capability.command;

    return new Promise<TestStepResult>((resolve) => {
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let cancelled = false;
      let settled = false;

      const child: ChildProcess = spawn(cmd, params.capability.args, {
        cwd: params.cwd,
        env: { ...process.env, NODE_ENV: 'test' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      const finish = (exitCode: number | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        params.signal.removeEventListener('abort', onAbort);
        const status: TestStepResult['status'] = cancelled
          ? 'CANCELLED'
          : !timedOut && exitCode === 0
          ? 'PASS'
          : 'FAIL';
        resolve({
          capabilityId: params.capability.id,
          command: `${params.capability.command} ${params.capability.args.join(' ')}`,
          exitCode,
          timedOut,
          cancelled,
          durationMs: Date.now() - start,
          status,
          stdoutExcerpt: sanitizeDiagnosticText(stdout.slice(-2000), 2000),
          stderrExcerpt: sanitizeDiagnosticText(stderr.slice(-2000), 2000),
        });
      };

      const onAbort = () => {
        cancelled = true;
        child.kill('SIGTERM');
        finish(null);
      };
      params.signal.addEventListener('abort', onAbort);

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGTERM');
        finish(null);
      }, params.timeoutMs);

      child.stdout?.on('data', (chunk) => {
        stdout += String(chunk);
      });
      child.stderr?.on('data', (chunk) => {
        stderr += String(chunk);
      });
      child.on('error', (err) => {
        stderr += err.message;
        finish(1);
      });
      child.on('close', (code) => {
        finish(code);
      });
    });
  }

  getCoverageSummary() {
    return {
      registry: TEST_CAPABILITY_REGISTRY,
      availableCount: TEST_CAPABILITY_REGISTRY.filter((c) => c.available).length,
      unavailableCount: TEST_CAPABILITY_REGISTRY.filter((c) => !c.available).length,
      totalModulesTracked: OBITO_18_MODULES.length,
      modules: OBITO_18_MODULES,
      note: 'Only available allowlisted commands are executed. Android device E2E, Firebase emulators, and PostgreSQL integration are explicitly marked unavailable locally.',
    };
  }

  async verifyPatch(
    patchId: string,
    options?: { baselineFailureIds?: string[]; timeoutMs?: number }
  ): Promise<TestRunRecord> {
    const patch = this.codeFixer.getPatch(patchId);
    if (!patch) throw new Error('Patch not found.');
    if (this.activePatches.has(patchId)) {
      throw new Error('A test run is already active for this patch.');
    }

    const priorRuns = [...this.runs.values()].filter((r) => r.patchId === patchId);
    const attemptNumber = priorRuns.length + 1;
    const task = this.codeFixer.getTask(patch.repairTaskId);
    const declaredFiles = task?.diagnosis?.affectedFiles ?? task?.affectedFiles ?? patch.filesChanged;

    const runId = `te-${crypto.randomUUID().slice(0, 10)}`;
    const startedAt = new Date().toISOString();
    const review = reviewPatchForTesting(patch, declaredFiles);
    const selection = selectTestsForChanges(patch.filesChanged);

    if (attemptNumber > this.maxRetriesPerPatch) {
      const escalated: TestRunRecord = {
        runId,
        repairTaskId: patch.repairTaskId,
        patchId,
        hokageTaskId: patch.hokageTaskId,
        testedCommit: patch.originalCommit,
        attemptNumber,
        environment: 'isolated-test',
        selectedCapabilities: selection.selectedIds,
        unavailableCapabilities: selection.unavailableIds,
        review,
        steps: [],
        regressionFindings: [`Retry limit (${this.maxRetriesPerPatch}) exceeded; stopping automatic retries.`],
        failureClassification: 'NEW_REGRESSION',
        verificationStatus: 'NEEDS_OWNER_APPROVAL',
        recommendedNextAction: 'Owner review required after repeated verification failures.',
        startedAt,
        completedAt: new Date().toISOString(),
      };
      this.runs.set(runId, escalated);
      this.notifyHokage(escalated);
      this.persistToDisk();
      return escalated;
    }

    if (!review.approvedForTesting) {
      const blockedRecord: TestRunRecord = {
        runId,
        repairTaskId: patch.repairTaskId,
        patchId,
        hokageTaskId: patch.hokageTaskId,
        testedCommit: patch.originalCommit,
        attemptNumber,
        environment: 'isolated-test',
        selectedCapabilities: selection.selectedIds,
        unavailableCapabilities: selection.unavailableIds,
        review,
        steps: [],
        regressionFindings: review.findings,
        failureClassification: 'NONE',
        verificationStatus: review.status,
        recommendedNextAction:
          review.status === 'NEEDS_OWNER_APPROVAL'
            ? 'Await explicit owner approval before testing/applying.'
            : 'Reject patch and request a cleaner minimal fix from CODE FIXER.',
        startedAt,
        completedAt: new Date().toISOString(),
      };
      this.runs.set(runId, blockedRecord);
      this.notifyHokage(blockedRecord);
      this.persistToDisk();
      return blockedRecord;
    }

    this.activePatches.add(patchId);
    const abortController = new AbortController();
    this.activeAbortControllers.set(runId, abortController);
    const steps: TestStepResult[] = [];
    const baseline = new Set(options?.baselineFailureIds ?? []);

    try {
      for (const capId of selection.selectedIds) {
        if (abortController.signal.aborted) break;
        const cap = TEST_CAPABILITY_REGISTRY.find((c) => c.id === capId);
        if (!cap) continue;
        if (!cap.available) {
          steps.push({
            capabilityId: cap.id,
            command: `${cap.command} ${cap.args.join(' ')}`,
            exitCode: null,
            timedOut: false,
            cancelled: false,
            durationMs: 0,
            status: 'BLOCKED',
            stdoutExcerpt: '',
            stderrExcerpt: cap.unavailableReason ?? 'Capability unavailable.',
          });
          continue;
        }
        const cwd = path.resolve(this.repoRoot, cap.cwdRelative);
        const step = await this.runner({
          capability: cap,
          cwd,
          timeoutMs: options?.timeoutMs ?? this.defaultTimeoutMs,
          signal: abortController.signal,
        });
        steps.push(step);
      }
    } finally {
      this.activePatches.delete(patchId);
      this.activeAbortControllers.delete(runId);
    }

    const failedSteps = steps.filter((s) => s.status === 'FAIL');
    const newFailures = failedSteps.filter((s) => !baseline.has(s.capabilityId));
    const failureClassification: TestRunRecord['failureClassification'] =
      failedSteps.length === 0
        ? 'NONE'
        : newFailures.length > 0
        ? 'NEW_REGRESSION'
        : 'PRE_EXISTING';

    const verificationStatus = calculateVerificationStatus(
      steps,
      selection.unavailableIds,
      review.status
    );

    const record: TestRunRecord = {
      runId,
      repairTaskId: patch.repairTaskId,
      patchId,
      hokageTaskId: patch.hokageTaskId,
      testedCommit: patch.originalCommit,
      attemptNumber,
      environment: 'isolated-test',
      selectedCapabilities: selection.selectedIds,
      unavailableCapabilities: selection.unavailableIds,
      review,
      steps,
      regressionFindings:
        failedSteps.length > 0
          ? failedSteps.map((f) => `${f.capabilityId} failed (exit=${f.exitCode}, timedOut=${f.timedOut})`)
          : selection.unavailableIds.length > 0
          ? [`Unavailable checks not executed: ${selection.unavailableIds.join(', ')}`]
          : [],
      failureClassification,
      verificationStatus,
      recommendedNextAction:
        verificationStatus === 'PASS'
          ? 'Eligible for owner merge review (no auto-merge enabled).'
          : verificationStatus === 'PARTIAL'
          ? 'Available checks passed; unavailable environment checks remain untested.'
          : 'Reject patch or request retry from CODE FIXER.',
      startedAt,
      completedAt: new Date().toISOString(),
    };

    this.runs.set(runId, record);
    this.notifyHokage(record);
    this.persistToDisk();
    return record;
  }

  cancelRun(runId: string): boolean {
    const ctrl = this.activeAbortControllers.get(runId);
    if (!ctrl) return false;
    ctrl.abort();
    return true;
  }

  private notifyHokage(record: TestRunRecord): void {
    if (!record.hokageTaskId) return;
    try {
      const passed = record.steps.filter((s) => s.status === 'PASS').length;
      const failed = record.steps.filter((s) => s.status === 'FAIL').length;
      this.orchestrator.addAgentMessage(record.hokageTaskId, {
        fromAgent: 'test-engineer',
        summary: `TEST ENGINEER ${record.verificationStatus} for patch ${record.patchId} (attempt ${record.attemptNumber}: ${passed} pass, ${failed} fail).`,
      });
    } catch {
      // Ignore notification append failures
    }
  }

  listRuns(): TestRunRecord[] {
    return [...this.runs.values()].sort(
      (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)
    );
  }

  getRun(id: string): TestRunRecord | null {
    return this.runs.get(id) ?? null;
  }

  getStatus() {
    const all = [...this.runs.values()];
    return {
      agent: 'test-engineer',
      operational: true,
      maxRetriesPerPatch: this.maxRetriesPerPatch,
      activeRuns: this.activeAbortControllers.size,
      totalRuns: all.length,
      passedRuns: all.filter((r) => r.verificationStatus === 'PASS').length,
      failedRuns: all.filter((r) => r.verificationStatus === 'FAIL').length,
      partialRuns: all.filter((r) => r.verificationStatus === 'PARTIAL').length,
      blockedRuns: all.filter((r) => r.verificationStatus === 'BLOCKED').length,
      availableCapabilities: TEST_CAPABILITY_REGISTRY.filter((c) => c.available).length,
      unavailableCapabilities: TEST_CAPABILITY_REGISTRY.filter((c) => !c.available).length,
    };
  }
}

export const testEngineerService = new TestEngineerService();
