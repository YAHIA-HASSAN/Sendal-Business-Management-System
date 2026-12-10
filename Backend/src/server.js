import 'dotenv/config';
import { app } from './app.js';
import { pool } from './db/pool.js';
import { migrateDatabase } from './db/migrate.js';

const port = Number(process.env.PORT ?? 3001);
await migrateDatabase({ seedFresh: true });
const server = app.listen(port, '0.0.0.0', () => console.log(`Sendal API listening on ${port}`));

async function stop() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
