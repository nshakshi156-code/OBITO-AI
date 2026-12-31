import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { sanitizeDiagnosticText } from './bugHunterService';
import {
  hokageOrchestrator,
  type HokageOrchestrator,
} from './hokageOrchestratorService';

export type BuildFailureCategory =
  | 'GRADLE_ERROR'
  | 'METRO_RESOLUTION_ERROR'
  | 'TYPESCRIPT_ERROR'
  | 'DEPENDENCY_CONFLICT'
  | 'MISSING_NATIVE_MODULE'
  | 'EXPO_CONFIG_ERROR'
  | 'UNKNOWN_BUILD_ERROR';

export interface BuildFailureRecord {
  failureId: string;
  fingerprint: string;
  category: BuildFailureCategory;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  summary: string;
  evidence: string;
  recommendedAction: string;
  relatedTaskId: string | null;
  detectedAt: string;
}

export interface BuildArtifactCheck {
  artifactPath: string;
  exists: boolean;
  sizeBytes: number;
  validZipHeader: boolean;
  installVerifiedOnDevice: false; // Never claimed without real device test
  checkedAt: string;
}

export interface BuildInspectionSnapshot {
  snapshotId: string;
  checkedAt: string;
  expoAppName: string | null;
  expoSlug: string | null;
  androidPackage: string | null;
  version: string | null;
  easProfiles: string[];
  issuesFound: string[];
  artifacts: BuildArtifactCheck[];
}

export function classifyBuildFailure(logText: string): {
  category: BuildFailureCategory;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  recommendedAction: string;
} {
  const lower = logText.toLowerCase();
  if (/gradle|execution failed for task|compileReleaseKotlin|buildCMake/i.test(logText)) {
    return {
      category: 'GRADLE_ERROR',
      severity: 'HIGH',
      recommendedAction: 'Inspect the failing Gradle task, Kotlin/NDK compatibility, and native module versions.',
    };
  }
  if (/unable to resolve module|metro|module not found/i.test(logText)) {
    return {
      category: 'METRO_RESOLUTION_ERROR',
      severity: 'HIGH',
      recommendedAction: 'Verify import path, module exports, and Metro cache/resolution config.',
    };
  }
  if (/error TS\d+|typecheck/i.test(logText)) {
    return {
      category: 'TYPESCRIPT_ERROR',
      severity: 'MEDIUM',
      recommendedAction: 'Run npm run typecheck and resolve the reported TypeScript type error.',
    };
  }
  if (/eresolve|peer dep|dependency conflict/i.test(lower)) {
    return {
      category: 'DEPENDENCY_CONFLICT',
      severity: 'HIGH',
      recommendedAction: 'Inspect peer dependency versions carefully; do not run npm audit fix --force.',
    };
  }
  if (/native module|null object reference|autolinking/i.test(lower)) {
    return {
      category: 'MISSING_NATIVE_MODULE',
      severity: 'HIGH',
      recommendedAction: 'Verify the native package is Expo SDK-compatible and included in a development/preview build.',
    };
  }
  if (/app\.json|eas\.json|invalid expo config/i.test(lower)) {
    return {
      category: 'EXPO_CONFIG_ERROR',
      severity: 'HIGH',
      recommendedAction: 'Validate app.json and eas.json syntax and required fields.',
    };
  }
  return {
    category: 'UNKNOWN_BUILD_ERROR',
    severity: 'MEDIUM',
    recommendedAction: 'Inspect the full build log to identify the failing stage.',
  };
}

export function verifyBuildArtifactFile(artifactPath: string): BuildArtifactCheck {
  const checkedAt = new Date().toISOString();
  if (!fs.existsSync(artifactPath)) {
    return {
      artifactPath,
      exists: false,
      sizeBytes: 0,
      validZipHeader: false,
      installVerifiedOnDevice: false,
      checkedAt,
    };
  }
  const stat = fs.statSync(artifactPath);
  const fd = fs.openSync(artifactPath, 'r');
  const buf = Buffer.alloc(4);
  try {
    fs.readSync(fd, buf, 0, 4, 0);
  } finally {
    fs.closeSync(fd);
  }
  const validZipHeader = buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  return {
    artifactPath,
    exists: true,
    sizeBytes: stat.size,
    validZipHeader,
    installVerifiedOnDevice: false,
    checkedAt,
  };
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/build-master-state.json');
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '../../..');

interface PersistedBuildState {
  failures: BuildFailureRecord[];
  history: BuildInspectionSnapshot[];
}

export class BuildMasterService {
  private failures = new Map<string, BuildFailureRecord>();
  private history: BuildInspectionSnapshot[] = [];
  private readonly storePath: string;
  private readonly repoRoot: string;
  private readonly orchestrator: HokageOrchestrator;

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
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as PersistedBuildState;
      if (Array.isArray(parsed.failures)) {
        this.failures.clear();
        for (const f of parsed.failures) {
          if (f?.failureId) this.failures.set(f.failureId, f);
        }
      }
      if (Array.isArray(parsed.history)) {
        this.history = parsed.history.slice(-100);
      }
    } catch {
      // Fail safe
    }
  }

  private persistToDisk(): void {
    try {
      fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
      const tmp = `${this.storePath}.tmp`;
      const state: PersistedBuildState = {
        failures: [...this.failures.values()],
        history: this.history.slice(-100),
      };
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Ignore write failures
    }
  }

  recordBuildFailure(logText: string, summary?: string): BuildFailureRecord {
    const cleanLog = sanitizeDiagnosticText(logText, 600);
    const classified = classifyBuildFailure(cleanLog);
    const fp = crypto
      .createHash('sha256')
      .update(`${classified.category}|${cleanLog.toLowerCase()}`)
      .digest('hex')
      .slice(0, 16);

    const existing = [...this.failures.values()].find((f) => f.fingerprint === fp);
    if (existing) return existing;

    const rec: BuildFailureRecord = {
      failureId: `bld-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint: fp,
      category: classified.category,
      severity: classified.severity,
      summary: sanitizeDiagnosticText(summary || `${classified.category} detected`, 250),
      evidence: cleanLog,
      recommendedAction: classified.recommendedAction,
      relatedTaskId: null,
      detectedAt: new Date().toISOString(),
    };

    if (rec.severity === 'CRITICAL' || rec.severity === 'HIGH') {
      try {
        const { task } = this.orchestrator.createTask({
          source: `build-master:${rec.category}`,
          description: `[BUILD ${rec.severity}] ${rec.summary}`,
          relatedFiles: [],
        });
        rec.relatedTaskId = task.id;
      } catch {
        // Queue full
      }
    }

    this.failures.set(rec.failureId, rec);
    this.persistToDisk();
    return rec;
  }

  inspectBuildConfig(): BuildInspectionSnapshot {
    const issuesFound: string[] = [];
    let expoAppName: string | null = null;
    let expoSlug: string | null = null;
    let androidPackage: string | null = null;
    let version: string | null = null;
    let easProfiles: string[] = [];

    const appJsonPath = path.join(this.repoRoot, 'app.json');
    if (fs.existsSync(appJsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(appJsonPath, 'utf8')) as {
          expo?: {
            name?: string;
            slug?: string;
            version?: string;
            android?: { package?: string };
          };
        };
        expoAppName = parsed.expo?.name ?? null;
        expoSlug = parsed.expo?.slug ?? null;
        version = parsed.expo?.version ?? null;
        androidPackage = parsed.expo?.android?.package ?? null;
        if (!androidPackage) issuesFound.push('Missing expo.android.package in app.json.');
      } catch {
        issuesFound.push('app.json could not be parsed as valid JSON.');
      }
    } else {
      issuesFound.push('app.json not found at repository root.');
    }

    const easJsonPath = path.join(this.repoRoot, 'eas.json');
    if (fs.existsSync(easJsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(easJsonPath, 'utf8')) as {
          build?: Record<string, unknown>;
        };
        easProfiles = Object.keys(parsed.build ?? {});
      } catch {
        issuesFound.push('eas.json could not be parsed as valid JSON.');
      }
    } else {
      issuesFound.push('eas.json not found at repository root.');
    }

    const apkCandidate = path.join(this.repoRoot, 'obito-ai-preview.apk');
    const artifacts = fs.existsSync(apkCandidate)
      ? [verifyBuildArtifactFile(apkCandidate)]
      : [];

    const snapshot: BuildInspectionSnapshot = {
      snapshotId: `bld-snap-${crypto.randomUUID().slice(0, 8)}`,
      checkedAt: new Date().toISOString(),
      expoAppName,
      expoSlug,
      androidPackage,
      version,
      easProfiles,
      issuesFound,
      artifacts,
    };
    this.history.unshift(snapshot);
    if (this.history.length > 100) this.history.length = 100;
    this.persistToDisk();
    return snapshot;
  }

  listFailures(): BuildFailureRecord[] {
    return [...this.failures.values()].sort(
      (a, b) => Date.parse(b.detectedAt) - Date.parse(a.detectedAt)
    );
  }

  getHistory(): BuildInspectionSnapshot[] {
    return [...this.history];
  }

  getStatus() {
    return {
      agent: 'build-master',
      operational: true,
      autoPublishEnabled: false,
      autoDependencyUpgradeEnabled: false,
      localAndroidSdkAvailable: false,
      totalFailures: this.failures.size,
      totalInspections: this.history.length,
    };
  }
}

export const buildMasterService = new BuildMasterService();
