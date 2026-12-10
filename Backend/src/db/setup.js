import 'dotenv/config';
import { pool } from './pool.js';
import { migrateDatabase } from './migrate.js';

try {
  await migrateDatabase({ seedFresh: true });
  console.log('SQLite database is ready. Login: admin/demo123 or noah/demo123.');
} finally {
  await pool.end();
}
