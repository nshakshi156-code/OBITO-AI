import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import {
  auditSourceDatabase,
  createAndVerifyBackup,
  migrateLocalFilesToFirebaseStorage,
  runDataMigration,
  type SourceTableSnapshot,
  verifyMigrationIntegrity,
} from '../src/services/dataMigrationService';
import { getOwnedFirestoreDoc } from '../src/services/firestoreRepository';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('FIREBASE STAGE 6 EXISTING DATA MIGRATION Tests', () => {
  const sampleSnapshots: SourceTableSnapshot[] = [
    {
      tableName: 'users',
      targetCollection: 'users',
      rows: [
        {
          id: 'pg-user-1',
          email: 'obito.student@obitoai.academy',
          username: 'obitostudent',
          password_hash: '$argon2id$v=19$m=65536,t=3,p=4$fakehash',
        },
        {
          id: 'pg-user-2',
          email: 'rin.noh@obitoai.academy',
          username: 'rinnoh',
          password_hash: '$argon2id$v=19$m=65536,t=3,p=4$fakehash2',
        },
      ],
    },
    {
      tableName: 'study_missions',
      targetCollection: 'missions',
      rows: [
        { id: 'mission-s6-1', user_id: 'pg-user-1', title: 'Master Calculus', status: 'pending' },
        { id: 'mission-s6-2', user_id: 'pg-user-2', title: 'Optics Lab', status: 'completed' },
      ],
    },
    {
      tableName: 'progression_profiles',
      targetCollection: 'userRanks',
      rows: [
        { id: 'rank-s6-1', user_id: 'pg-user-1', shinobi_rank: 'Genin', total_xp: 1200 },
      ],
    },
  ];

  const uidMap = new Map<string, string>([['pg-user-1', 'firebase-uid-mapped-1']]);

  it('audits source snapshots and creates a checksum-verified backup', async () => {
    const inventory = await auditSourceDatabase(sampleSnapshots);
    assert.equal(inventory.totalSourceRecords, 5);
    assert.equal(inventory.duplicateIds.length, 0);

    const backupDir = makeTempDir('obito-s6-backup-');
    const backup = createAndVerifyBackup(sampleSnapshots, backupDir);
    assert.equal(backup.verified, true);
    assert.equal(backup.totalRecords, 5);
    assert.ok(fs.existsSync(backup.backupPath));
  });

  it('performs dry-run migration without writing to Firestore', async () => {
    const dryReport = await runDataMigration(sampleSnapshots, uidMap, {
      dryRun: true,
      batchSize: 2,
    });
    assert.equal(dryReport.dryRun, true);
    assert.equal(dryReport.migrated, 5);
    assert.equal(dryReport.failed, 0);

    const doc = await getOwnedFirestoreDoc('users', 'pg-user-1', 'firebase-uid-mapped-1');
    assert.equal(doc, null);
  });

  it('migrates in batches, strips Argon2id password hashes, maps UIDs, and prevents silent overwrites on re-run', async () => {
    const report = await runDataMigration(sampleSnapshots, uidMap, {
      dryRun: false,
      batchSize: 2,
      conflictPolicy: 'skip',
    });
    assert.equal(report.dryRun, false);
    assert.equal(report.migrated, 5);
    assert.equal(report.failed, 0);
    // pg-user-2 has no Firebase UID mapping, so it must be flagged for password reset migration
    assert.deepEqual(report.usersRequiringPasswordReset, ['pg-user-2']);

    // Verify password_hash was stripped
    const user1Doc = await getOwnedFirestoreDoc('users', 'pg-user-1', 'firebase-uid-mapped-1');
    assert.ok(user1Doc);
    assert.equal('password_hash' in user1Doc, false);
    assert.equal(user1Doc.firebaseUid, 'firebase-uid-mapped-1');

    // Re-running migration must skip existing records idempotently
    const rerunReport = await runDataMigration(sampleSnapshots, uidMap, {
      dryRun: false,
      batchSize: 2,
      conflictPolicy: 'skip',
    });
    assert.equal(rerunReport.migrated, 0);
    assert.equal(rerunReport.skippedConflicts, 5);
    assert.equal(rerunReport.failed, 0);

    // Verification check must pass with zero mismatches and zero leaked hashes
    const verification = await verifyMigrationIntegrity(sampleSnapshots, uidMap);
    assert.equal(verification.passed, true);
    assert.equal(verification.leakedPasswordHashes, 0);
    assert.equal(verification.mismatches.length, 0);
  });

  it('migrates local storage files without deleting source files and deduplicates re-runs', async () => {
    const srcStorage = makeTempDir('obito-s6-files-');
    const avatarDir = path.join(srcStorage, 'firebase-uid-mapped-1', 'avatar');
    fs.mkdirSync(avatarDir, { recursive: true });
    const sampleFile = path.join(avatarDir, 'shinobi.png');
    fs.writeFileSync(sampleFile, Buffer.from('fake-png-bytes-stage6'));

    const dryFiles = await migrateLocalFilesToFirebaseStorage(srcStorage, true);
    assert.equal(dryFiles.scanned, 1);
    assert.equal(dryFiles.migrated, 1);

    const execFiles = await migrateLocalFilesToFirebaseStorage(srcStorage, false);
    assert.equal(execFiles.scanned, 1);
    assert.equal(execFiles.migrated, 1);
    assert.equal(execFiles.failed, 0);
    assert.ok(fs.existsSync(sampleFile), 'Source file must not be deleted');

    const rerunFiles = await migrateLocalFilesToFirebaseStorage(srcStorage, false);
    assert.equal(rerunFiles.skippedDuplicates, 1);
  });
});
