import { pool } from '../database/pool';
import {
  auditSourceDatabase,
  createAndVerifyBackup,
  loadSourceSnapshots,
  migrateLocalFilesToFirebaseStorage,
  runDataMigration,
  verifyMigrationIntegrity,
} from '../services/dataMigrationService';

async function main() {
  const isExecute = process.argv.includes('--execute');
  const dryRun = !isExecute;

  console.log(`[OBITO AI Stage 6] Starting migration (dryRun=${dryRun})...`);

  const inventory = await auditSourceDatabase();
  console.log('[Audit]', JSON.stringify(inventory, null, 2));

  const { snapshots } = await loadSourceSnapshots();
  const backup = createAndVerifyBackup(snapshots);
  console.log('[Backup]', JSON.stringify(backup, null, 2));

  if (!backup.verified) {
    throw new Error('Backup verification failed! Aborting migration.');
  }

  const migrationResult = await runDataMigration(snapshots, new Map(), {
    dryRun,
    batchSize: 25,
    conflictPolicy: 'skip',
  });
  console.log('[Migration]', JSON.stringify(migrationResult, null, 2));

  const fileResult = await migrateLocalFilesToFirebaseStorage(undefined, dryRun);
  console.log('[File Migration]', JSON.stringify(fileResult, null, 2));

  if (!dryRun) {
    const verification = await verifyMigrationIntegrity(snapshots, new Map());
    console.log('[Verification]', JSON.stringify(verification, null, 2));
    if (!verification.passed) {
      throw new Error('Migration verification failed!');
    }
  }
}

main()
  .catch((err) => {
    console.error('[OBITO AI Stage 6] Migration failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
