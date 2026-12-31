import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { pool } from '../database/pool';
import {
  FIRESTORE_COLLECTIONS,
  type FirestoreCollectionName,
  getOwnedFirestoreDoc,
  upsertOwnedFirestoreDoc,
} from './firestoreRepository';
import {
  type FirebaseStorageFolder,
  uploadFirebaseUserFile,
} from './firebaseStorageService';

export interface SourceTableSnapshot {
  tableName: string;
  targetCollection: FirestoreCollectionName;
  rows: Array<Record<string, unknown>>;
}

export interface SourceDatabaseInventory {
  auditedAt: string;
  postgresReachable: boolean;
  postgresError?: string;
  tables: Array<{
    tableName: string;
    targetCollection: FirestoreCollectionName;
    rowCount: number;
  }>;
  totalSourceRecords: number;
  duplicateIds: string[];
  incompleteRecords: number;
}

export interface BackupVerificationResult {
  backupPath: string;
  createdAt: string;
  sha256: string;
  tableCount: number;
  totalRecords: number;
  verified: boolean;
}

export interface MigrationOptions {
  dryRun?: boolean;
  batchSize?: number;
  conflictPolicy?: 'skip' | 'error';
  maxRetries?: number;
}

export interface MigrationReport {
  dryRun: boolean;
  startedAt: string;
  completedAt: string;
  sourceCounts: Record<string, number>;
  destinationCounts: Record<string, number>;
  migrated: number;
  skippedConflicts: number;
  skippedDuplicates: number;
  failed: number;
  errors: Array<{ collection: string; id: string; reason: string }>;
  usersRequiringPasswordReset: string[];
}

export interface FileMigrationResult {
  dryRun: boolean;
  scanned: number;
  migrated: number;
  skippedDuplicates: number;
  failed: number;
  errors: Array<{ path: string; reason: string }>;
}

export interface MigrationVerificationReport {
  verifiedAt: string;
  passed: boolean;
  mismatches: string[];
  leakedPasswordHashes: number;
  collectionChecks: Array<{
    collection: FirestoreCollectionName;
    expectedCount: number;
    verifiedCount: number;
  }>;
}

export const POSTGRES_TO_FIRESTORE_TABLE_MAP: Array<{
  tableName: string;
  targetCollection: FirestoreCollectionName;
  ownerField: string;
}> = [
  { tableName: 'users', targetCollection: 'users', ownerField: 'id' },
  { tableName: 'profiles', targetCollection: 'userProfiles', ownerField: 'user_id' },
  { tableName: 'quest_progress', targetCollection: 'learningProgress', ownerField: 'user_id' },
  { tableName: 'study_missions', targetCollection: 'missions', ownerField: 'user_id' },
  { tableName: 'tsukuyomi_tests', targetCollection: 'examResults', ownerField: 'user_id' },
  { tableName: 'user_achievements', targetCollection: 'achievements', ownerField: 'user_id' },
  { tableName: 'progression_profiles', targetCollection: 'userRanks', ownerField: 'user_id' },
  { tableName: 'lab_projects', targetCollection: 'savedProjects', ownerField: 'user_id' },
  { tableName: 'community_notifications', targetCollection: 'notifications', ownerField: 'user_id' },
  { tableName: 'community_posts', targetCollection: 'communityPosts', ownerField: 'user_id' },
  { tableName: 'mission_preferences', targetCollection: 'userSettings', ownerField: 'user_id' },
];

const SENSITIVE_PASSWORD_FIELDS = new Set([
  'password',
  'password_hash',
  'passwordHash',
  'argon2_hash',
  'salt',
  'reset_token',
]);

export async function loadSourceSnapshots(
  fallbackSnapshots?: SourceTableSnapshot[]
): Promise<{
  postgresReachable: boolean;
  postgresError?: string;
  snapshots: SourceTableSnapshot[];
}> {
  if (fallbackSnapshots) {
    return { postgresReachable: false, postgresError: 'Using provided source snapshot', snapshots: fallbackSnapshots };
  }

  try {
    await pool.query('SELECT 1');
    const snapshots: SourceTableSnapshot[] = [];
    for (const mapping of POSTGRES_TO_FIRESTORE_TABLE_MAP) {
      const existsRes = await pool.query<{ exists: boolean }>(
        `SELECT EXISTS (
          SELECT FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = $1
        ) AS exists`,
        [mapping.tableName]
      );
      if (!existsRes.rows[0]?.exists) {
        snapshots.push({
          tableName: mapping.tableName,
          targetCollection: mapping.targetCollection,
          rows: [],
        });
        continue;
      }
      const dataRes = await pool.query<Record<string, unknown>>(`SELECT * FROM ${mapping.tableName}`);
      snapshots.push({
        tableName: mapping.tableName,
        targetCollection: mapping.targetCollection,
        rows: dataRes.rows,
      });
    }
    return { postgresReachable: true, snapshots };
  } catch (err) {
    return {
      postgresReachable: false,
      postgresError: err instanceof Error ? err.message : 'PostgreSQL unavailable',
      snapshots: POSTGRES_TO_FIRESTORE_TABLE_MAP.map((m) => ({
        tableName: m.tableName,
        targetCollection: m.targetCollection,
        rows: [],
      })),
    };
  }
}

export async function auditSourceDatabase(
  fallbackSnapshots?: SourceTableSnapshot[]
): Promise<SourceDatabaseInventory> {
  const { postgresReachable, postgresError, snapshots } = await loadSourceSnapshots(fallbackSnapshots);
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  let incompleteRecords = 0;
  let totalSourceRecords = 0;

  const tables = snapshots.map((snap) => {
    totalSourceRecords += snap.rows.length;
    for (const row of snap.rows) {
      const id = String(row.id ?? row.user_id ?? '').trim();
      if (!id) {
        incompleteRecords++;
      } else {
        const scoped = `${snap.tableName}:${id}`;
        if (seenIds.has(scoped)) {
          duplicateIds.push(scoped);
        }
        seenIds.add(scoped);
      }
    }
    return {
      tableName: snap.tableName,
      targetCollection: snap.targetCollection,
      rowCount: snap.rows.length,
    };
  });

  return {
    auditedAt: new Date().toISOString(),
    postgresReachable,
    postgresError,
    tables,
    totalSourceRecords,
    duplicateIds,
    incompleteRecords,
  };
}

export function createAndVerifyBackup(
  snapshots: SourceTableSnapshot[],
  backupDir = path.resolve(__dirname, '../../backups')
): BackupVerificationResult {
  fs.mkdirSync(backupDir, { recursive: true });
  const createdAt = new Date().toISOString();
  const safeTs = createdAt.replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `pg-backup-${safeTs}.json`);

  const totalRecords = snapshots.reduce((sum, s) => sum + s.rows.length, 0);
  const payload = {
    createdAt,
    tableCount: snapshots.length,
    totalRecords,
    snapshots,
  };

  const serialized = JSON.stringify(payload, null, 2);
  const sha256 = crypto.createHash('sha256').update(serialized).digest('hex');
  fs.writeFileSync(backupPath, serialized, 'utf8');

  // Verify readability and checksum integrity
  const readBack = fs.readFileSync(backupPath, 'utf8');
  const readHash = crypto.createHash('sha256').update(readBack).digest('hex');
  const parsed = JSON.parse(readBack) as { totalRecords: number; tableCount: number };
  const verified =
    readHash === sha256 &&
    parsed.totalRecords === totalRecords &&
    parsed.tableCount === snapshots.length;

  return {
    backupPath,
    createdAt,
    sha256,
    tableCount: snapshots.length,
    totalRecords,
    verified,
  };
}

export function sanitizeRowForFirestore(
  collection: FirestoreCollectionName,
  row: Record<string, unknown>,
  uidMap: Map<string, string>
): { id: string; uid: string; data: Record<string, unknown>; requiresPasswordReset: boolean } {
  const rawId = String(row.id ?? row.user_id ?? crypto.randomUUID());
  const rawOwner = String(row.user_id ?? row.uid ?? row.id ?? rawId);
  const mappedUid = uidMap.get(rawOwner) ?? rawOwner;

  const clean: Record<string, unknown> = {};
  let hadLegacyPassword = false;

  for (const [key, value] of Object.entries(row)) {
    if (SENSITIVE_PASSWORD_FIELDS.has(key)) {
      hadLegacyPassword = true;
      continue; // Never copy Argon2id hashes or passwords to Firestore
    }
    clean[key] = value;
  }

  if (collection === 'users') {
    clean.legacyUserId = rawId;
    clean.firebaseUid = uidMap.get(rawId) ?? null;
    clean.requiresPasswordResetMigration = hadLegacyPassword && !uidMap.has(rawId);
  }

  clean.migratedFromPostgres = true;
  clean.migratedAt = new Date().toISOString();

  return {
    id: rawId,
    uid: mappedUid,
    data: clean,
    requiresPasswordReset: Boolean(clean.requiresPasswordResetMigration),
  };
}

export async function runDataMigration(
  snapshots: SourceTableSnapshot[],
  uidMap: Map<string, string> = new Map(),
  options: MigrationOptions = {}
): Promise<MigrationReport> {
  const dryRun = options.dryRun ?? true;
  const batchSize = Math.max(1, options.batchSize ?? 25);
  const conflictPolicy = options.conflictPolicy ?? 'skip';
  const startedAt = new Date().toISOString();

  const sourceCounts: Record<string, number> = {};
  const destinationCounts: Record<string, number> = {};
  const errors: Array<{ collection: string; id: string; reason: string }> = [];
  const usersRequiringPasswordReset: string[] = [];
  const seenKeys = new Set<string>();

  let migrated = 0;
  let skippedConflicts = 0;
  let skippedDuplicates = 0;
  let failed = 0;

  for (const snap of snapshots) {
    sourceCounts[snap.targetCollection] =
      (sourceCounts[snap.targetCollection] ?? 0) + snap.rows.length;

    for (let i = 0; i < snap.rows.length; i += batchSize) {
      const batch = snap.rows.slice(i, i + batchSize);
      for (const row of batch) {
        const sanitized = sanitizeRowForFirestore(snap.targetCollection, row, uidMap);
        const dedupeKey = `${snap.targetCollection}:${sanitized.id}`;
        if (seenKeys.has(dedupeKey)) {
          skippedDuplicates++;
          continue;
        }
        seenKeys.add(dedupeKey);

        if (sanitized.requiresPasswordReset) {
          usersRequiringPasswordReset.push(sanitized.id);
        }

        try {
          const existing = await getOwnedFirestoreDoc(
            snap.targetCollection,
            sanitized.id,
            sanitized.uid
          ).catch(() => null);

          if (existing) {
            if (conflictPolicy === 'error') {
              throw new Error(`Conflict: document ${dedupeKey} already exists in Firestore.`);
            }
            skippedConflicts++;
            continue;
          }

          if (!dryRun) {
            await upsertOwnedFirestoreDoc(
              snap.targetCollection,
              sanitized.id,
              sanitized.uid,
              sanitized.data
            );
          }

          destinationCounts[snap.targetCollection] =
            (destinationCounts[snap.targetCollection] ?? 0) + 1;
          migrated++;
        } catch (err) {
          failed++;
          errors.push({
            collection: snap.targetCollection,
            id: sanitized.id,
            reason: err instanceof Error ? err.message : 'Unknown migration error',
          });
        }
      }
    }
  }

  return {
    dryRun,
    startedAt,
    completedAt: new Date().toISOString(),
    sourceCounts,
    destinationCounts,
    migrated,
    skippedConflicts,
    skippedDuplicates,
    failed,
    errors,
    usersRequiringPasswordReset,
  };
}

export async function migrateLocalFilesToFirebaseStorage(
  sourceRoot = path.resolve(__dirname, '../../storage'),
  dryRun = true
): Promise<FileMigrationResult> {
  if (!fs.existsSync(sourceRoot)) {
    return { dryRun, scanned: 0, migrated: 0, skippedDuplicates: 0, failed: 0, errors: [] };
  }

  let scanned = 0;
  let migrated = 0;
  let skippedDuplicates = 0;
  let failed = 0;
  const errors: Array<{ path: string; reason: string }> = [];

  const entries = fs.readdirSync(sourceRoot, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === 'firebase-mirror') continue;
    const ownerUid = entry.name;
    const ownerDir = path.join(sourceRoot, ownerUid);
    const categories = fs.readdirSync(ownerDir, { withFileTypes: true });

    for (const cat of categories) {
      if (!cat.isDirectory()) continue;
      const catDir = path.join(ownerDir, cat.name);
      const files = fs.readdirSync(catDir, { withFileTypes: true });

      const folder: FirebaseStorageFolder =
        cat.name === 'avatar'
          ? 'profile-images'
          : cat.name === 'project_screenshot' || cat.name === 'coding_file' || cat.name === 'robotics_asset'
            ? 'project-files'
            : 'learning-materials';

      for (const file of files) {
        if (!file.isFile()) continue;
        scanned++;
        const fullPath = path.join(catDir, file.name);
        if (dryRun) {
          migrated++;
          continue;
        }
        try {
          const buffer = fs.readFileSync(fullPath);
          const ext = path.extname(file.name).toLowerCase();
          const mimeType =
            ext === '.png'
              ? 'image/png'
              : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : ext === '.pdf'
                  ? 'application/pdf'
                  : 'text/plain';
          const stored = await uploadFirebaseUserFile(ownerUid, {
            folder,
            originalName: file.name,
            mimeType,
            buffer,
          });
          if (stored.duplicate) {
            skippedDuplicates++;
          } else {
            migrated++;
          }
        } catch (err) {
          failed++;
          errors.push({
            path: fullPath,
            reason: err instanceof Error ? err.message : 'File upload failed',
          });
        }
      }
    }
  }

  return { dryRun, scanned, migrated, skippedDuplicates, failed, errors };
}

export async function verifyMigrationIntegrity(
  snapshots: SourceTableSnapshot[],
  uidMap: Map<string, string> = new Map()
): Promise<MigrationVerificationReport> {
  const mismatches: string[] = [];
  let leakedPasswordHashes = 0;
  const collectionChecks: Array<{
    collection: FirestoreCollectionName;
    expectedCount: number;
    verifiedCount: number;
  }> = [];

  for (const col of FIRESTORE_COLLECTIONS) {
    const matchingRows = snapshots
      .filter((s) => s.targetCollection === col)
      .flatMap((s) => s.rows);

    let verifiedCount = 0;
    for (const row of matchingRows) {
      const sanitized = sanitizeRowForFirestore(col, row, uidMap);
      const doc = await getOwnedFirestoreDoc(col, sanitized.id, sanitized.uid).catch(() => null);
      if (!doc) {
        mismatches.push(`Missing Firestore document ${col}/${sanitized.id}`);
        continue;
      }
      for (const secretKey of SENSITIVE_PASSWORD_FIELDS) {
        if (secretKey in doc) {
          leakedPasswordHashes++;
        }
      }
      verifiedCount++;
    }

    collectionChecks.push({
      collection: col,
      expectedCount: matchingRows.length,
      verifiedCount,
    });
  }

  return {
    verifiedAt: new Date().toISOString(),
    passed: mismatches.length === 0 && leakedPasswordHashes === 0,
    mismatches,
    leakedPasswordHashes,
    collectionChecks,
  };
}
