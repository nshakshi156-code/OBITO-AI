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

export type InfraHealthState = 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'UNKNOWN' | 'NOT CONFIGURED';
export type FirebaseServiceArea = 'auth' | 'firestore' | 'storage' | 'config' | 'backup';

export interface FirebaseFinding {
  findingId: string;
  fingerprint: string;
  firebaseService: FirebaseServiceArea;
  affectedComponent: string;
  errorCategory: string;
  evidence: string;
  timestamp: string;
  lastSeenAt: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
  rootCauseHypothesis: string;
  confidence: 'low' | 'medium' | 'high';
  recommendedResolution: string;
  verificationStatus: 'OPEN' | 'MITIGATED' | 'VERIFIED';
  relatedTaskId: string | null;
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/firebase-specialist-findings.json');
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '../../..');

export class FirebaseSpecialistService {
  private findings = new Map<string, FirebaseFinding>();
  private readonly storePath: string;
  private readonly repoRoot: string;
  private readonly orchestrator: HokageOrchestrator;
  private lastHealthCheckAt: string | null = null;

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
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as FirebaseFinding[];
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
    raw: Omit<FirebaseFinding, 'findingId' | 'fingerprint' | 'timestamp' | 'lastSeenAt' | 'relatedTaskId'>
  ): FirebaseFinding {
    const cleanEvidence = sanitizeDiagnosticText(raw.evidence, 400);
    const fp = crypto
      .createHash('sha256')
      .update(`${raw.firebaseService}|${raw.affectedComponent}|${raw.errorCategory}|${cleanEvidence}`)
      .digest('hex')
      .slice(0, 16);
    const now = new Date().toISOString();

    const existing = [...this.findings.values()].find((f) => f.fingerprint === fp);
    if (existing) {
      existing.lastSeenAt = now;
      this.persistToDisk();
      return existing;
    }

    const finding: FirebaseFinding = {
      findingId: `fb-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint: fp,
      ...raw,
      evidence: cleanEvidence,
      timestamp: now,
      lastSeenAt: now,
      relatedTaskId: null,
    };

    if (finding.severity === 'CRITICAL' || finding.severity === 'HIGH') {
      try {
        const { task } = this.orchestrator.createTask({
          source: `firebase-spec:${finding.firebaseService}:${finding.affectedComponent}`,
          description: `[FIREBASE ${finding.severity}] ${finding.rootCauseHypothesis}`,
          relatedFiles: [],
        });
        finding.relatedTaskId = task.id;
      } catch {
        // Queue full; keep finding persisted
      }
    }

    this.findings.set(finding.findingId, finding);
    this.persistToDisk();
    return finding;
  }

  getHealth() {
    this.lastHealthCheckAt = new Date().toISOString();
    const status = getFirebaseAdminStatus();
    const hasRulesFile = fs.existsSync(path.join(this.repoRoot, 'firebase', 'firestore.rules'));
    const hasStorageRules = fs.existsSync(path.join(this.repoRoot, 'firebase', 'storage.rules'));

    const adminState: InfraHealthState = status.configured ? 'HEALTHY' : 'NOT CONFIGURED';
    const authState: InfraHealthState = status.configured ? 'UNKNOWN' : 'NOT CONFIGURED';
    const firestoreState: InfraHealthState = status.configured ? 'UNKNOWN' : 'NOT CONFIGURED';
    const storageState: InfraHealthState = env.firebase.storageBucket && status.configured ? 'UNKNOWN' : 'NOT CONFIGURED';

    return {
      checkedAt: this.lastHealthCheckAt,
      overallStatus: adminState,
      projectIdConfigured: Boolean(env.firebase.projectId),
      adminSdkConfigured: status.configured,
      services: {
        adminSdk: adminState,
        authentication: authState,
        firestore: firestoreState,
        storage: storageState,
        backup: 'NOT CONFIGURED' as InfraHealthState,
      },
      rulesFilesPresent: {
        firestoreRules: hasRulesFile,
        storageRules: hasStorageRules,
      },
      backupReport: {
        scheduleConfigured: false,
        lastVerifiedBackup: null,
        restoreTested: false,
        note: 'No automated Firestore backup schedule or restore test is verified in this repository.',
      },
    };
  }

  runConfigurationAudit(): FirebaseFinding[] {
    const health = this.getHealth();
    const recorded: FirebaseFinding[] = [];

    if (!health.adminSdkConfigured) {
      recorded.push(
        this.recordFinding({
          firebaseService: 'config',
          affectedComponent: 'firebaseAdminService.ts',
          errorCategory: 'MISSING_ADMIN_CREDENTIALS',
          evidence: `adminSdkConfigured=false, projectIdConfigured=${health.projectIdConfigured}`,
          severity: 'MEDIUM',
          rootCauseHypothesis: 'Firebase Admin SDK server credentials are not configured in backend/.env.',
          confidence: 'high',
          recommendedResolution: 'Configure FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY securely on the backend host.',
          verificationStatus: 'OPEN',
        })
      );
    }

    if (!health.backupReport.scheduleConfigured) {
      recorded.push(
        this.recordFinding({
          firebaseService: 'backup',
          affectedComponent: 'firestore-backups',
          errorCategory: 'BACKUP_UNVERIFIED',
          evidence: 'scheduleConfigured=false, restoreTested=false',
          severity: 'LOW',
          rootCauseHypothesis: 'Automated Firestore backups and restore tests are not verified locally.',
          confidence: 'high',
          recommendedResolution: 'Configure scheduled Firestore exports in Google Cloud Console and document restore verification.',
          verificationStatus: 'OPEN',
        })
      );
    }

    return recorded;
  }

  listFindings(): FirebaseFinding[] {
    return [...this.findings.values()].sort(
      (a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt)
    );
  }

  getStatus() {
    const health = this.getHealth();
    return {
      agent: 'firebase-spec',
      operational: true,
      autoRuleModificationEnabled: false,
      autoDataModificationEnabled: false,
      overallStatus: health.overallStatus,
      totalFindings: this.findings.size,
      lastHealthCheckAt: this.lastHealthCheckAt,
    };
  }
}

export const firebaseSpecialistService = new FirebaseSpecialistService();
