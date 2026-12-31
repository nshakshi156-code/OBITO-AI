import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { env } from '../config/env';
import { sanitizeDiagnosticText } from './bugHunterService';
import { getFirebaseAdminStatus } from './firebaseAdminService';
import {
  hokageOrchestrator,
  type HokageOrchestrator,
} from './hokageOrchestratorService';

export type SecuritySeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type SecurityVerificationStatus = 'OPEN' | 'MITIGATED' | 'VERIFIED' | 'ACCEPTED_RISK';

export interface SecurityFinding {
  findingId: string;
  fingerprint: string;
  severity: SecuritySeverity;
  category: 'auth' | 'api' | 'firebase' | 'secret' | 'dependency' | 'privacy' | 'config';
  affectedComponent: string;
  evidence: string; // Never contains raw secret values
  riskExplanation: string;
  recommendedMitigation: string;
  confidence: 'low' | 'medium' | 'high';
  requiresOwnerApproval: boolean;
  verificationStatus: SecurityVerificationStatus;
  relatedTaskId: string | null;
  detectedAt: string;
  lastSeenAt: string;
}

const SECRET_RULES: Array<{ id: string; severity: SecuritySeverity; regex: RegExp; explanation: string }> = [
  {
    id: 'PRIVATE_KEY_BLOCK',
    severity: 'CRITICAL',
    regex: /BEGIN\s+(RSA\s+|EC\s+)?PRIVATE\s+KEY/,
    explanation: 'A private key block appears inside a non-secret source file.',
  },
  {
    id: 'XAI_API_KEY',
    severity: 'CRITICAL',
    regex: /\bxai-[0-9A-Za-z_-]{12,}\b/,
    explanation: 'A possible xAI / Grok API key was detected.',
  },
  {
    id: 'OPENAI_STYLE_KEY',
    severity: 'CRITICAL',
    regex: /\bsk-[0-9A-Za-z_-]{16,}\b/,
    explanation: 'A possible secret API key (sk-...) was detected.',
  },
  {
    id: 'GOOGLE_API_KEY',
    severity: 'HIGH',
    regex: /\bAIza[0-9A-Za-z_-]{20,}\b/,
    explanation: 'A possible Google/Firebase API key was detected in source text.',
  },
  {
    id: 'HARDCODED_PASSWORD',
    severity: 'HIGH',
    regex: /\b(password|passwd|client_secret)\s*[:=]\s*['"][^'"]{6,}['"]/i,
    explanation: 'A possible hardcoded password or client secret literal was detected.',
  },
];

const PRIVACY_LOG_PATTERNS = [
  /Bearer\s+[A-Za-z0-9._~+/=-]{16,}/i,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9._-]{8,}\.[A-Za-z0-9._-]*\b/,
  /\b(password|token|secret)\s*[:=]\s*[^\s,;]+/i,
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
];

export function scanTextForSecrets(text: string, component: string): Array<Omit<SecurityFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt' | 'lastSeenAt'>> {
  const findings: Array<Omit<SecurityFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt' | 'lastSeenAt'>> = [];
  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of SECRET_RULES) {
      if (rule.regex.test(line)) {
        findings.push({
          severity: rule.severity,
          category: 'secret',
          affectedComponent: component,
          evidence: `Rule ${rule.id} matched at line ${i + 1} [VALUE REDACTED]`,
          riskExplanation: rule.explanation,
          recommendedMitigation: 'Remove the hardcoded secret from source, move to server environment variables, and rotate the credential.',
          confidence: 'high',
          requiresOwnerApproval: true,
          verificationStatus: 'OPEN',
        });
      }
    }
  }
  return findings;
}

export function scanFirebaseRules(rulesText: string, component = 'firebase/firestore.rules'): Array<Omit<SecurityFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt' | 'lastSeenAt'>> {
  const findings: Array<Omit<SecurityFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt' | 'lastSeenAt'>> = [];
  const lines = rulesText.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/allow\s+(read|write|read\s*,\s*write)\s*:\s*if\s+true\s*;/i.test(line)) {
      findings.push({
        severity: 'CRITICAL',
        category: 'firebase',
        affectedComponent: component,
        evidence: `Unconditional allow rule at line ${i + 1}: ${sanitizeDiagnosticText(line.trim(), 120)}`,
        riskExplanation: 'Overly permissive rule allows unauthenticated access to Firestore or Storage data.',
        recommendedMitigation: 'Require request.auth != null and enforce UID ownership checks. Requires owner approval before deploying.',
        confidence: 'high',
        requiresOwnerApproval: true,
        verificationStatus: 'OPEN',
      });
    }
  }
  return findings;
}

export function scanLogSampleForPrivacyLeaks(logText: string, component = 'backend/logs'): Array<Omit<SecurityFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt' | 'lastSeenAt'>> {
  const matched = PRIVACY_LOG_PATTERNS.some((re) => re.test(logText));
  if (!matched) return [];
  return [
    {
      severity: 'HIGH',
      category: 'privacy',
      affectedComponent: component,
      evidence: 'Log sample matched sensitive token, password, JWT, or email pattern [VALUE REDACTED]',
      riskExplanation: 'Logging credentials or personal information increases data exposure risk.',
      recommendedMitigation: 'Route diagnostic logs through sanitizeDiagnosticText() and avoid logging request bodies or headers.',
      confidence: 'high',
      requiresOwnerApproval: false,
      verificationStatus: 'OPEN',
    },
  ];
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/security-guard-findings.json');
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '../../..');

export class SecurityGuardService {
  private findings = new Map<string, SecurityFinding>();
  private readonly storePath: string;
  private readonly repoRoot: string;
  private readonly orchestrator: HokageOrchestrator;
  private lastScanAt: string | null = null;

  constructor(options?: {
    storePath?: string;
    repoRoot?: string;
    orchestrator?: HokageOrchestrator;
  }) {
    this.storePath = options?.storePath ?? DEFAULT_STORE_PATH;
    this.repoRoot = path.resolve(options?.repoRoot ?? DEFAULT_REPO_ROOT);
    this.orchestrator = options?.orchestrator ?? hokageOrchestrator;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as SecurityFinding[];
      if (Array.isArray(parsed)) {
        this.findings.clear();
        for (const f of parsed) {
          if (f?.findingId) this.findings.set(f.findingId, f);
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
      fs.writeFileSync(tmp, JSON.stringify([...this.findings.values()], null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Ignore write failures
    }
  }

  recordFinding(
    raw: Omit<SecurityFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt' | 'lastSeenAt'>
  ): SecurityFinding {
    const fp = crypto
      .createHash('sha256')
      .update(`${raw.category}|${raw.affectedComponent}|${raw.evidence}`)
      .digest('hex')
      .slice(0, 16);
    const now = new Date().toISOString();

    const existing = [...this.findings.values()].find((f) => f.fingerprint === fp);
    if (existing) {
      existing.lastSeenAt = now;
      this.persistToDisk();
      return existing;
    }

    const finding: SecurityFinding = {
      findingId: `sg-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint: fp,
      ...raw,
      relatedTaskId: null,
      detectedAt: now,
      lastSeenAt: now,
    };

    if (finding.severity === 'CRITICAL' || finding.severity === 'HIGH') {
      try {
        const { task } = this.orchestrator.createTask({
          source: `security-guard:${finding.category}:${finding.affectedComponent}`,
          description: `[SECURITY ${finding.severity}] ${finding.riskExplanation}`,
          relatedFiles: [],
        });
        finding.relatedTaskId = task.id;
      } catch {
        // Do not block finding persistence if HOKAGE queue is full
      }
    }

    this.findings.set(finding.findingId, finding);
    this.persistToDisk();
    return finding;
  }

  auditAuthAndApiConfig(): SecurityFinding[] {
    const added: SecurityFinding[] = [];
    this.lastScanAt = new Date().toISOString();

    if (env.corsOrigins.includes('*')) {
      added.push(
        this.recordFinding({
          severity: 'HIGH',
          category: 'api',
          affectedComponent: 'backend/src/config/env.ts',
          evidence: 'CORS_ORIGIN includes wildcard "*"',
          riskExplanation: 'Wildcard CORS combined with credentials can weaken origin isolation.',
          recommendedMitigation: 'Restrict CORS_ORIGIN to explicit trusted domains.',
          confidence: 'high',
          requiresOwnerApproval: true,
          verificationStatus: 'OPEN',
        })
      );
    }

    if (env.ownerFirebaseUids.length === 0) {
      added.push(
        this.recordFinding({
          severity: 'INFORMATIONAL',
          category: 'auth',
          affectedComponent: 'OWNER_FIREBASE_UIDS',
          evidence: 'OWNER_FIREBASE_UIDS allowlist is empty (fail-closed active).',
          riskExplanation: 'Fail-closed prevents unauthorized access, though owner cannot sign into private endpoints until configured.',
          recommendedMitigation: 'Set verified owner Firebase UID in backend/.env when enabling owner console access.',
          confidence: 'high',
          requiresOwnerApproval: true,
          verificationStatus: 'OPEN',
        })
      );
    }

    const fb = getFirebaseAdminStatus();
    if (!fb.configured) {
      added.push(
        this.recordFinding({
          severity: 'MEDIUM',
          category: 'firebase',
          affectedComponent: 'backend/src/services/firebaseAdminService.ts',
          evidence: 'Firebase Admin SDK credentials are not configured in backend environment.',
          riskExplanation: 'Live Firebase ID token verification cannot run without Admin SDK credentials.',
          recommendedMitigation: 'Configure Firebase Admin service credentials securely on the backend host.',
          confidence: 'high',
          requiresOwnerApproval: true,
          verificationStatus: 'OPEN',
        })
      );
    }

    // Read-only scan of firestore.rules if present
    const rulesPath = path.join(this.repoRoot, 'firebase', 'firestore.rules');
    if (fs.existsSync(rulesPath)) {
      const content = fs.readFileSync(rulesPath, 'utf8');
      for (const f of scanFirebaseRules(content, 'firebase/firestore.rules')) {
        added.push(this.recordFinding(f));
      }
    }

    return added;
  }

  listFindings(): SecurityFinding[] {
    const rank: Record<SecuritySeverity, number> = {
      CRITICAL: 1,
      HIGH: 2,
      MEDIUM: 3,
      LOW: 4,
      INFORMATIONAL: 5,
    };
    return [...this.findings.values()].sort(
      (a, b) => rank[a.severity] - rank[b.severity] || Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt)
    );
  }

  getFinding(id: string): SecurityFinding | null {
    return this.findings.get(id) ?? null;
  }

  getStatus() {
    const all = [...this.findings.values()];
    return {
      agent: 'security-guard',
      operational: true,
      autoRuleModificationEnabled: false,
      autoCredentialRotationEnabled: false,
      lastScanAt: this.lastScanAt,
      totalFindings: all.length,
      criticalCount: all.filter((f) => f.severity === 'CRITICAL' && f.verificationStatus === 'OPEN').length,
      highCount: all.filter((f) => f.severity === 'HIGH' && f.verificationStatus === 'OPEN').length,
      mediumCount: all.filter((f) => f.severity === 'MEDIUM' && f.verificationStatus === 'OPEN').length,
    };
  }
}

export const securityGuardService = new SecurityGuardService();
