import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

import { sanitizeDiagnosticText } from './bugHunterService';
import {
  hokageOrchestrator,
  type HokageOrchestrator,
} from './hokageOrchestratorService';
import type { VerificationStatus } from './testEngineerService';

export type ReleaseState =
  | 'CREATED'
  | 'VALIDATING'
  | 'VALIDATION_FAILED'
  | 'READY_FOR_APPROVAL'
  | 'WAITING_FOR_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'BUILDING'
  | 'BUILD_FAILED'
  | 'READY_FOR_DEPLOYMENT'
  | 'DEPLOYING'
  | 'DEPLOYED'
  | 'VERIFYING'
  | 'VERIFIED'
  | 'DEGRADED'
  | 'FAILED'
  | 'ROLLBACK_REQUIRED'
  | 'ROLLING_BACK'
  | 'ROLLED_BACK'
  | 'COMPLETED';

export type DeliveryChannel =
  | 'EXPO_OTA'
  | 'NATIVE_BUILD_REQUIRED'
  | 'BACKEND_RELEASE'
  | 'FIREBASE_RULES_REVIEW'
  | 'HOLD_INVESTIGATE';

export interface ReleaseHistoryEntry {
  timestamp: string;
  fromState: ReleaseState | null;
  toState: ReleaseState;
  actor: string;
  note: string;
}

export interface ReleaseCandidate {
  releaseId: string;
  version: string;
  androidVersionCode: number;
  gitCommit: string;
  channel: DeliveryChannel;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  changedFiles: string[];
  publicReleaseNotes: string; // Sanitized — never contains internal agent names
  internalSummary: string;
  testStatus: VerificationStatus;
  securityApproved: boolean;
  deploymentMode: 'dry-run-simulation';
  state: ReleaseState;
  approvedBy: string | null;
  approvedAt: string | null;
  rollbackPlan: string;
  healthStatus: 'HEALTHY' | 'DEGRADED' | 'FAILED' | 'NOT_CHECKED';
  createdAt: string;
  updatedAt: string;
  history: ReleaseHistoryEntry[];
}

export const prepareReleaseSchema = z.object({
  version: z.string().trim().min(1).max(40),
  androidVersionCode: z.number().int().min(1),
  gitCommit: z.string().trim().min(4).max(64),
  changedFiles: z.array(z.string().trim().min(1).max(260)).min(1).max(50),
  publicReleaseNotes: z.string().trim().min(3).max(800),
  internalSummary: z.string().trim().min(3).max(800),
  testStatus: z.enum(['PASS', 'FAIL', 'PARTIAL', 'BLOCKED', 'NOT_TESTED', 'NEEDS_OWNER_APPROVAL']),
  securityApproved: z.boolean(),
  otaConfigured: z.boolean().optional(),
});

const INTERNAL_TERM_REGEX =
  /\b(HOKAGE|BUG HUNTER|CODE FIXER|TEST ENGINEER|SECURITY GUARD|PERFORMANCE MASTER|FIREBASE SPECIALIST|BACKEND MONITOR|UI INSPECTOR|BUILD MASTER|SHINOBI AUTONOMOUS COMMAND|Grok|xAI)\b/gi;

export function sanitizePublicReleaseNotes(notes: string): string {
  return sanitizeDiagnosticText(notes, 800)
    .replace(INTERNAL_TERM_REGEX, 'internal maintenance')
    .trim();
}

export function classifyUpdateChannel(
  changedFiles: string[],
  otaConfigured = false
): DeliveryChannel {
  if (changedFiles.length === 0) return 'HOLD_INVESTIGATE';

  const normalized = changedFiles.map((f) => f.replace(/\\/g, '/').toLowerCase());

  if (
    normalized.some((f) =>
      /(^|\/)(firestore\.rules|storage\.rules)$/.test(f)
    )
  ) {
    return 'FIREBASE_RULES_REVIEW';
  }

  if (
    normalized.some((f) =>
      /(^|\/)(package\.json|package-lock\.json|app\.json|eas\.json|android\/|ios\/)/.test(f)
    )
  ) {
    return 'NATIVE_BUILD_REQUIRED';
  }

  if (normalized.every((f) => f.startsWith('backend/'))) {
    return 'BACKEND_RELEASE';
  }

  if (normalized.every((f) => /^(app|components|services|types|assets)\//.test(f) || /\.(ts|tsx|js|jsx|png|jpg|svg|json)$/.test(f))) {
    return otaConfigured ? 'EXPO_OTA' : 'NATIVE_BUILD_REQUIRED';
  }

  return 'HOLD_INVESTIGATE';
}

const ALLOWED_RELEASE_TRANSITIONS: Record<ReleaseState, ReleaseState[]> = {
  CREATED: ['VALIDATING', 'VALIDATION_FAILED'],
  VALIDATING: ['READY_FOR_APPROVAL', 'VALIDATION_FAILED'],
  VALIDATION_FAILED: ['VALIDATING', 'REJECTED'],
  READY_FOR_APPROVAL: ['WAITING_FOR_APPROVAL', 'APPROVED', 'REJECTED'],
  WAITING_FOR_APPROVAL: ['APPROVED', 'REJECTED'],
  APPROVED: ['BUILDING', 'READY_FOR_DEPLOYMENT', 'REJECTED'],
  REJECTED: [],
  BUILDING: ['READY_FOR_DEPLOYMENT', 'BUILD_FAILED'],
  BUILD_FAILED: ['BUILDING', 'REJECTED'],
  READY_FOR_DEPLOYMENT: ['DEPLOYING', 'REJECTED'],
  DEPLOYING: ['DEPLOYED', 'FAILED'],
  DEPLOYED: ['VERIFYING', 'ROLLBACK_REQUIRED'],
  VERIFYING: ['VERIFIED', 'DEGRADED', 'FAILED', 'ROLLBACK_REQUIRED'],
  VERIFIED: ['COMPLETED', 'ROLLBACK_REQUIRED'],
  DEGRADED: ['ROLLBACK_REQUIRED', 'VERIFYING'],
  FAILED: ['ROLLBACK_REQUIRED', 'REJECTED'],
  ROLLBACK_REQUIRED: ['ROLLING_BACK'],
  ROLLING_BACK: ['ROLLED_BACK', 'FAILED'],
  ROLLED_BACK: ['COMPLETED'],
  COMPLETED: [],
};

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/release-manager-state.json');

export class ReleaseManagerService {
  private releases = new Map<string, ReleaseCandidate>();
  private readonly storePath: string;
  private readonly orchestrator: HokageOrchestrator;

  constructor(options?: {
    storePath?: string;
    orchestrator?: HokageOrchestrator;
  }) {
    this.storePath = options?.storePath ?? DEFAULT_STORE_PATH;
    this.orchestrator = options?.orchestrator ?? hokageOrchestrator;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as ReleaseCandidate[];
      if (Array.isArray(parsed)) {
        this.releases.clear();
        for (const r of parsed) {
          if (r?.releaseId) this.releases.set(r.releaseId, r);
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
      fs.writeFileSync(tmp, JSON.stringify([...this.releases.values()], null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Ignore write failures
    }
  }

  private transition(rel: ReleaseCandidate, toState: ReleaseState, actor: string, note: string): void {
    const allowed = ALLOWED_RELEASE_TRANSITIONS[rel.state] ?? [];
    if (!allowed.includes(toState)) {
      throw new Error(`Invalid release transition: ${rel.state} -> ${toState}`);
    }
    const fromState = rel.state;
    rel.state = toState;
    rel.updatedAt = new Date().toISOString();
    rel.history.push({
      timestamp: rel.updatedAt,
      fromState,
      toState,
      actor,
      note: sanitizeDiagnosticText(note, 300),
    });
  }

  prepareRelease(rawInput: unknown): ReleaseCandidate {
    const parsed = prepareReleaseSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(`Invalid release candidate: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }

    const input = parsed.data;
    const duplicateVersion = [...this.releases.values()].find(
      (r) =>
        r.version === input.version &&
        r.androidVersionCode === input.androidVersionCode &&
        r.state !== 'REJECTED'
    );
    if (duplicateVersion) {
      throw new Error(`Release version ${input.version} (code ${input.androidVersionCode}) already exists.`);
    }

    // Check actual expo-updates installation state — never assume OTA is configured
    const channel = classifyUpdateChannel(input.changedFiles, input.otaConfigured ?? false);
    const riskLevel: ReleaseCandidate['riskLevel'] =
      channel === 'FIREBASE_RULES_REVIEW'
        ? 'HIGH'
        : channel === 'NATIVE_BUILD_REQUIRED' || channel === 'HOLD_INVESTIGATE'
        ? 'MEDIUM'
        : 'LOW';

    const now = new Date().toISOString();
    const rel: ReleaseCandidate = {
      releaseId: `rel-${crypto.randomUUID().slice(0, 10)}`,
      version: input.version,
      androidVersionCode: input.androidVersionCode,
      gitCommit: input.gitCommit,
      channel,
      riskLevel,
      changedFiles: input.changedFiles,
      publicReleaseNotes: sanitizePublicReleaseNotes(input.publicReleaseNotes),
      internalSummary: sanitizeDiagnosticText(input.internalSummary, 800),
      testStatus: input.testStatus,
      securityApproved: input.securityApproved,
      deploymentMode: 'dry-run-simulation',
      state: 'CREATED',
      approvedBy: null,
      approvedAt: null,
      rollbackPlan:
        channel === 'BACKEND_RELEASE'
          ? 'Redeploy previous verified backend commit.'
          : 'Preserve previous known-good APK/AAB artifact and revert isolated repair branch.',
      healthStatus: 'NOT_CHECKED',
      createdAt: now,
      updatedAt: now,
      history: [
        {
          timestamp: now,
          fromState: null,
          toState: 'CREATED',
          actor: 'release-manager',
          note: `Prepared release candidate (${channel}).`,
        },
      ],
    };

    this.transition(rel, 'VALIDATING', 'release-manager', 'Running release gates.');

    if (input.testStatus !== 'PASS' || !input.securityApproved || channel === 'HOLD_INVESTIGATE') {
      const reasons: string[] = [];
      if (input.testStatus !== 'PASS') reasons.push(`testStatus=${input.testStatus}`);
      if (!input.securityApproved) reasons.push('securityApproved=false');
      if (channel === 'HOLD_INVESTIGATE') reasons.push('unknown change channel');
      this.transition(rel, 'VALIDATION_FAILED', 'release-manager', `Blocked: ${reasons.join(', ')}`);
    } else {
      this.transition(rel, 'READY_FOR_APPROVAL', 'release-manager', 'All gates passed.');
      this.transition(rel, 'WAITING_FOR_APPROVAL', 'release-manager', 'Awaiting explicit owner approval.');
    }

    this.releases.set(rel.releaseId, rel);
    this.persistToDisk();
    return rel;
  }

  approveRelease(releaseId: string, ownerUid: string, note = 'Approved by owner.'): ReleaseCandidate {
    const rel = this.releases.get(releaseId);
    if (!rel) throw new Error('Release candidate not found.');
    if (rel.state === 'VALIDATION_FAILED') {
      throw new Error('Cannot approve a release that failed mandatory validation gates.');
    }
    this.transition(rel, 'APPROVED', `owner:${ownerUid}`, note);
    rel.approvedBy = ownerUid;
    rel.approvedAt = new Date().toISOString();
    this.persistToDisk();
    return rel;
  }

  rejectRelease(releaseId: string, ownerUid: string, note = 'Rejected by owner.'): ReleaseCandidate {
    const rel = this.releases.get(releaseId);
    if (!rel) throw new Error('Release candidate not found.');
    this.transition(rel, 'REJECTED', `owner:${ownerUid}`, note);
    this.persistToDisk();
    return rel;
  }

  deploySimulated(releaseId: string, ownerUid: string): ReleaseCandidate {
    const rel = this.releases.get(releaseId);
    if (!rel) throw new Error('Release candidate not found.');
    if (rel.state !== 'APPROVED') {
      throw new Error(`Release must be APPROVED before deployment (current state: ${rel.state}).`);
    }
    this.transition(rel, 'READY_FOR_DEPLOYMENT', `owner:${ownerUid}`, 'Dry-run deployment queued.');
    this.transition(rel, 'DEPLOYING', 'release-manager', 'Executing dry-run simulation (no production publish).');
    this.transition(rel, 'DEPLOYED', 'release-manager', 'Dry-run simulation completed.');
    this.transition(rel, 'VERIFYING', 'release-manager', 'Checking simulated health signals.');
    rel.healthStatus = 'HEALTHY';
    this.transition(rel, 'VERIFIED', 'release-manager', 'Dry-run verification passed.');
    this.persistToDisk();
    return rel;
  }

  rollbackRelease(releaseId: string, ownerUid: string, reason = 'Rollback triggered by owner.'): ReleaseCandidate {
    const rel = this.releases.get(releaseId);
    if (!rel) throw new Error('Release candidate not found.');
    this.transition(rel, 'ROLLBACK_REQUIRED', `owner:${ownerUid}`, reason);
    this.transition(rel, 'ROLLING_BACK', 'release-manager', 'Executing rollback procedure.');
    rel.healthStatus = 'NOT_CHECKED';
    this.transition(rel, 'ROLLED_BACK', 'release-manager', 'Rollback simulation completed.');
    this.persistToDisk();
    return rel;
  }

  listReleases(): ReleaseCandidate[] {
    return [...this.releases.values()].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }

  getRelease(id: string): ReleaseCandidate | null {
    return this.releases.get(id) ?? null;
  }

  getReadiness() {
    return {
      productionDeployEnabled: false,
      expoUpdatesInstalled: false,
      hostingProviderVerified: false,
      note: 'Dry-run release preparation only. No production backend host or expo-updates OTA channel is configured in this repository.',
    };
  }
}

export const releaseManagerService = new ReleaseManagerService();
