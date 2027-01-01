import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, transaction } from './pool.js';

const migrations = [
  { version: 1, file: new URL('./migrations/001_initial_schema.sql', import.meta.url) },
  { version: 2, file: new URL('./migrations/002_bill_invoice_number.sql', import.meta.url) },
];

export async function migrateDatabase({ seedFresh = false } = {}) {
  const before = await pool.query("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name NOT IN ('schema_migrations','app_metadata') AND name NOT LIKE 'sqlite_%'");
  const isNewDatabase = Number(before.rows[0].count) === 0;
  await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');

  for (const migration of migrations) {
    const existing = await pool.query('SELECT 1 FROM schema_migrations WHERE version=$1', [migration.version]);
    if (existing.rowCount) continue;
    const sql = await readFile(migration.file, 'utf8');
    await transaction(async (client) => {
      await client.exec(sql);
      await client.query('INSERT INTO schema_migrations(version) VALUES($1)', [migration.version]);
    });
  }

  if (seedFresh) {
    const seeded = await pool.query("SELECT 1 FROM app_metadata WHERE key='demo_seed_data'");
    if (seeded.rowCount) return { isNewDatabase };
    const { seedDemoData } = await import('./seed.js');
    await seedDemoData();
  }
  return { isNewDatabase };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await migrateDatabase();
    console.log('SQLite schema is ready.');
  } finally {
    await pool.end();
  }
}
