import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

export interface BackupStoreSummary {
  fileName: string;
  recordCount: number;
  sizeBytes: number;
}

export interface BackupManifest {
  backupId: string;
  createdAt: string;
  sha256: string;
  archivePath: string;
  sizeBytes: number;
  storeCount: number;
  totalRecords: number;
  stores: BackupStoreSummary[];
  verifiedRestoreAt: string | null;
}

export interface RestorePreviewResult {
  backupId: string;
  integrityValid: boolean;
  expectedSha256: string;
  actualSha256: string;
  storeCount: number;
  totalRecords: number;
  stores: BackupStoreSummary[];
  note: string;
}

export interface MigrationPlanReport {
  generatedAt: string;
  sourceDir: string;
  targetDatabase: 'postgresql';
  livePostgresVerified: false;
  totalFiles: number;
  totalRecords: number;
  duplicateCount: number;
  files: Array<{
    fileName: string;
    recordCount: number;
    validJson: boolean;
    duplicatesDetected: number;
  }>;
  note: string;
}

const DEFAULT_DATA_DIR = path.resolve(__dirname, '../../.autonomous-data');
const SECRET_KEY_NAMES = /(apiKey|api_key|privateKey|private_key|password|secret|token)/i;

function stripSecretFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSecretFields);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY_NAMES.test(k)) {
        out[k] = '[EXCLUDED_FROM_BACKUP]';
      } else {
        out[k] = stripSecretFields(v);
      }
    }
    return out;
  }
  return value;
}

function countRecordsInParsed(parsed: unknown): { count: number; duplicates: number } {
  if (Array.isArray(parsed)) {
    const ids = new Set<string>();
    let duplicates = 0;
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const id = String(rec.id ?? rec.issueId ?? rec.incidentId ?? rec.findingId ?? rec.patchId ?? rec.runId ?? rec.releaseId ?? rec.anomalyId ?? rec.alertId ?? rec.failureId ?? '');
        if (id) {
          if (ids.has(id)) duplicates += 1;
          else ids.add(id);
        }
      }
    }
    return { count: parsed.length, duplicates };
  }
  if (parsed && typeof parsed === 'object') {
    let total = 0;
    let duplicates = 0;
    for (const v of Object.values(parsed as Record<string, unknown>)) {
      if (Array.isArray(v)) {
        const sub = countRecordsInParsed(v);
        total += sub.count;
        duplicates += sub.duplicates;
      }
    }
    return { count: total, duplicates };
  }
  return { count: 0, duplicates: 0 };
}

export class AutonomousBackupService {
  private readonly dataDir: string;
  private readonly backupDir: string;
  private readonly manifestPath: string;
  private readonly maxBackups: number;
  private manifests: BackupManifest[] = [];

  constructor(options?: { dataDir?: string; maxBackups?: number }) {
    this.dataDir = path.resolve(options?.dataDir ?? DEFAULT_DATA_DIR);
    this.backupDir = path.join(this.dataDir, 'backups');
    this.manifestPath = path.join(this.backupDir, 'manifests.json');
    this.maxBackups = options?.maxBackups ?? 20;
    this.loadManifests();
  }

  private loadManifests(): void {
    try {
      if (!fs.existsSync(this.manifestPath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.manifestPath, 'utf8')) as BackupManifest[];
      if (Array.isArray(parsed)) this.manifests = parsed;
    } catch {
      this.manifests = [];
    }
  }

  private persistManifests(): void {
    fs.mkdirSync(this.backupDir, { recursive: true });
    const tmp = `${this.manifestPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.manifests, null, 2), 'utf8');
    fs.renameSync(tmp, this.manifestPath);
  }

  listDataFiles(): string[] {
    if (!fs.existsSync(this.dataDir)) return [];
    return fs
      .readdirSync(this.dataDir)
      .filter((name) => name.endsWith('.json') && fs.statSync(path.join(this.dataDir, name)).isFile())
      .sort();
  }

  createBackup(): BackupManifest {
    fs.mkdirSync(this.backupDir, { recursive: true });
    const backupId = `bkp-${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomUUID().slice(0, 6)}`;
    const files = this.listDataFiles();
    const payload: Record<string, unknown> = {};
    const stores: BackupStoreSummary[] = [];
    let totalRecords = 0;

    for (const fileName of files) {
      const full = path.join(this.dataDir, fileName);
      const stat = fs.statSync(full);
      const parsed = JSON.parse(fs.readFileSync(full, 'utf8')) as unknown;
      const sanitized = stripSecretFields(parsed);
      payload[fileName] = sanitized;
      const { count } = countRecordsInParsed(sanitized);
      totalRecords += count;
      stores.push({ fileName, recordCount: count, sizeBytes: stat.size });
    }

    const serialized = JSON.stringify({ backupId, createdAt: new Date().toISOString(), payload }, null, 2);
    const sha256 = crypto.createHash('sha256').update(serialized, 'utf8').digest('hex');
    const archivePath = path.join(this.backupDir, `${backupId}.json`);
    fs.writeFileSync(archivePath, serialized, 'utf8');

    const manifest: BackupManifest = {
      backupId,
      createdAt: new Date().toISOString(),
      sha256,
      archivePath,
      sizeBytes: Buffer.byteLength(serialized, 'utf8'),
      storeCount: stores.length,
      totalRecords,
      stores,
      verifiedRestoreAt: null,
    };

    this.manifests.unshift(manifest);
    if (this.manifests.length > this.maxBackups) {
      this.manifests.length = this.maxBackups;
    }
    this.persistManifests();
    return manifest;
  }

  previewRestore(backupId: string): RestorePreviewResult {
    const manifest = this.manifests.find((m) => m.backupId === backupId);
    if (!manifest) throw new Error('Backup not found.');
    if (!fs.existsSync(manifest.archivePath)) throw new Error('Backup archive file is missing.');
    const raw = fs.readFileSync(manifest.archivePath, 'utf8');
    const actualSha256 = crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
    const integrityValid = actualSha256 === manifest.sha256;
    return {
      backupId,
      integrityValid,
      expectedSha256: manifest.sha256,
      actualSha256,
      storeCount: manifest.storeCount,
      totalRecords: manifest.totalRecords,
      stores: manifest.stores,
      note: integrityValid
        ? 'Integrity verified. Non-destructive preview only — no live data overwritten.'
        : 'CHECKSUM MISMATCH — backup archive may be corrupted or tampered with.',
    };
  }

  runIsolatedRestoreDrill(backupId: string): {
    success: boolean;
    backupId: string;
    restoredFiles: number;
    restoredRecords: number;
    verifiedAt: string;
  } {
    const preview = this.previewRestore(backupId);
    if (!preview.integrityValid) {
      throw new Error('Cannot run restore drill on a backup with invalid SHA-256 checksum.');
    }
    const manifest = this.manifests.find((m) => m.backupId === backupId)!;
    const archive = JSON.parse(fs.readFileSync(manifest.archivePath, 'utf8')) as {
      payload: Record<string, unknown>;
    };

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-restore-drill-'));
    let restoredFiles = 0;
    let restoredRecords = 0;
    try {
      for (const [fileName, data] of Object.entries(archive.payload)) {
        const target = path.join(tempDir, path.basename(fileName));
        fs.writeFileSync(target, JSON.stringify(data, null, 2), 'utf8');
        const readBack = JSON.parse(fs.readFileSync(target, 'utf8')) as unknown;
        restoredRecords += countRecordsInParsed(readBack).count;
        restoredFiles += 1;
      }
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }

    const verifiedAt = new Date().toISOString();
    manifest.verifiedRestoreAt = verifiedAt;
    this.persistManifests();
    return {
      success: restoredRecords === manifest.totalRecords,
      backupId,
      restoredFiles,
      restoredRecords,
      verifiedAt,
    };
  }

  planJsonToPostgresMigration(): MigrationPlanReport {
    const files = this.listDataFiles();
    let totalRecords = 0;
    let duplicateCount = 0;
    const details: MigrationPlanReport['files'] = [];

    for (const fileName of files) {
      const full = path.join(this.dataDir, fileName);
      try {
        const parsed = JSON.parse(fs.readFileSync(full, 'utf8')) as unknown;
        const { count, duplicates } = countRecordsInParsed(parsed);
        totalRecords += count;
        duplicateCount += duplicates;
        details.push({ fileName, recordCount: count, validJson: true, duplicatesDetected: duplicates });
      } catch {
        details.push({ fileName, recordCount: 0, validJson: false, duplicatesDetected: 0 });
      }
    }

    return {
      generatedAt: new Date().toISOString(),
      sourceDir: this.dataDir,
      targetDatabase: 'postgresql',
      livePostgresVerified: false,
      totalFiles: files.length,
      totalRecords,
      duplicateCount,
      files: details,
      note: 'Non-destructive migration plan only. Original JSON files are never deleted. Apply SQL schema backend/src/database/autonomousSchema.sql once production PostgreSQL is active.',
    };
  }

  listBackups(): BackupManifest[] {
    return [...this.manifests];
  }

  getStatus() {
    const latest = this.manifests[0] ?? null;
    return {
      storageMode: 'atomic-local-json',
      recommendedProductionDb: 'postgresql',
      livePostgresConnected: false,
      dataFilesPresent: this.listDataFiles().length,
      totalBackups: this.manifests.length,
      lastBackupAt: latest?.createdAt ?? null,
      lastVerifiedRestoreAt: latest?.verifiedRestoreAt ?? null,
    };
  }
}

export const autonomousBackupService = new AutonomousBackupService();
