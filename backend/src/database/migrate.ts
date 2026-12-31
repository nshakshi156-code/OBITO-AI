import fs from 'fs';
import path from 'path';

import { pool } from './pool';

export async function runMigrations() {
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(120) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const migrationsDir = path.resolve(__dirname, 'migrations');
  if (fs.existsSync(migrationsDir)) {
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const existing = await pool.query<{ version: string }>(
        `SELECT version FROM schema_migrations WHERE version = $1`,
        [file]
      );
      if (existing.rows.length > 0) continue;

      const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      await pool.query(migrationSql);
      await pool.query(
        `INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING`,
        [file]
      );
    }
  }

  console.log('OBITO AI PostgreSQL schema and versioned migrations applied successfully.');
}

if (require.main === module) {
  runMigrations()
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}
