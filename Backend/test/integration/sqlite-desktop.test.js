import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const toolPath = path.join(backendRoot, 'src/db/desktop-database.js');
let testDirectory;

function runTool(action, { sourcePath, targetPath } = {}) {
  return spawnSync(process.execPath, [toolPath, action, sourcePath ?? ''], {
    cwd: backendRoot,
    env: { ...process.env, DATABASE_PATH: targetPath ?? ':memory:' },
    encoding: 'utf8',
    windowsHide: true,
  });
}

async function makeLegacyDatabase(filename) {
  const db = new Database(filename);
  db.pragma('foreign_keys = ON');
  db.exec(await readFile(path.join(backendRoot, 'src/db/migrations/001_initial_schema.sql'), 'utf8'));
  db.exec(`
    INSERT INTO "user" VALUES ('u-1','seller','hash','seller','Seller','2024-01-01',0,'01000000000');
    INSERT INTO category VALUES ('Phones');
    INSERT INTO customer VALUES ('c-1','Customer','01000000001');
    INSERT INTO product VALUES ('p-1','Phone','PH-1',1,'Phones',8,'One year');
    INSERT INTO selling_price_history VALUES ('sell-1','p-1',100,'2025-01-01T00:00:00.000Z','u-1');
    INSERT INTO buying_price_history VALUES ('buy-1','p-1',60,'2025-01-01T00:00:00.000Z','u-1');
    INSERT INTO bill VALUES ('b-1','2025-01-02T00:00:00.000Z','partial','u-1','c-1','legacy invoice',200,0);
    INSERT INTO sold_item VALUES ('si-1','p-1','b-1',2,100);
    INSERT INTO payment_history VALUES ('pay-1',50,'cash','2025-01-02T00:00:00.000Z','b-1');
    INSERT INTO cash_movement VALUES ('cash-1','2025-01-02T00:00:00.000Z',50,'in','invoice b-1','u-1','b-1');
    INSERT INTO cash_drawer VALUES ('drawer-1',50,'cash-1');
    INSERT INTO stock_movement VALUES ('stock-1','out',2,'p-1','u-1','b-1');
  `);
  db.close();
}

const fileHash = async (filename) => createHash('sha256').update(await readFile(filename)).digest('hex');

describe('SQLite first-run database setup', () => {
  before(async () => {
    testDirectory = await mkdtemp(path.join(os.tmpdir(), 'sendal-sqlite-desktop-'));
  });
  after(async () => {
    if (testDirectory) await rm(testDirectory, { recursive: true, force: true });
  });

  test('reports a missing old database and validates a compatible source file', async () => {
    const sourcePath = path.join(testDirectory, 'sendal.sqlite');
    let result = runTool('inspect', { sourcePath });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).exists, false);

    await makeLegacyDatabase(sourcePath);
    result = runTool('inspect', { sourcePath });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).compatible, true);
  });

  test('imports all Sendal records into a new database without modifying the source', async () => {
    const sourcePath = path.join(testDirectory, 'legacy.sqlite');
    const targetPath = path.join(testDirectory, 'imported.sqlite');
    await makeLegacyDatabase(sourcePath);
    const sourceBefore = await fileHash(sourcePath);

    const result = runTool('import', { sourcePath, targetPath });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { ok: true });
    assert.equal(await fileHash(sourcePath), sourceBefore);

    const target = new Database(targetPath, { readonly: true });
    try {
      for (const table of ['user','category','customer','product','selling_price_history','buying_price_history','bill','sold_item','payment_history','cash_movement','cash_drawer','stock_movement']) {
        assert.equal(target.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get().count, 1, table);
      }
      assert.equal(target.prepare('SELECT amount FROM bill WHERE id=?').get('b-1').amount, 200);
      assert.equal(target.prepare('SELECT invoice_number FROM bill WHERE id=?').get('b-1').invoice_number, 1);
      assert.equal(target.prepare('SELECT last_cash_movement FROM cash_drawer WHERE id=?').get('drawer-1').last_cash_movement, 'cash-1');
      assert.equal(target.prepare('SELECT value FROM app_metadata WHERE key=?').get('demo_seed_data').value, 'imported');
      assert.equal(target.prepare('SELECT COUNT(*) AS count FROM "user" WHERE username=?').get('admin').count, 0);
      assert.deepEqual(target.pragma('foreign_key_check'), []);
    } finally { target.close(); }
  });

  test('rejects incompatible files without creating a target database', async () => {
    const sourcePath = path.join(testDirectory, 'unrelated.sqlite');
    const targetPath = path.join(testDirectory, 'should-not-exist.sqlite');
    const source = new Database(sourcePath);
    source.exec('CREATE TABLE unrelated(id TEXT PRIMARY KEY)');
    source.close();

    const result = runTool('import', { sourcePath, targetPath });
    assert.notEqual(result.status, 0);
    await assert.rejects(readFile(targetPath));
    const inspection = runTool('inspect', { sourcePath });
    assert.equal(JSON.parse(inspection.stdout).compatible, false);
  });

  test('reports corrupt and inaccessible source paths without changing them', async () => {
    const corruptPath = path.join(testDirectory, 'corrupt.sqlite');
    const directoryPath = path.join(testDirectory, 'not-a-database');
    const { mkdir, writeFile } = await import('node:fs/promises');
    await writeFile(corruptPath, Buffer.from('this is not sqlite'));
    await mkdir(directoryPath, { recursive: true });

    const corruptResult = runTool('inspect', { sourcePath: corruptPath });
    const directoryResult = runTool('inspect', { sourcePath: directoryPath });
    assert.equal(JSON.parse(corruptResult.stdout).exists, true);
    assert.equal(JSON.parse(corruptResult.stdout).compatible, false);
    assert.equal(JSON.parse(directoryResult.stdout).compatible, false);
    assert.equal((await readFile(corruptPath)).toString(), 'this is not sqlite');
  });

  test('seeds a fresh database once and does not reseed an existing one', async () => {
    const targetPath = path.join(testDirectory, 'fresh.sqlite');
    for (let pass = 0; pass < 2; pass += 1) {
      const result = runTool('fresh', { targetPath });
      assert.equal(result.status, 0, result.stderr);
    }
    const target = new Database(targetPath, { readonly: true });
    try {
      assert.equal(target.prepare('SELECT COUNT(*) AS count FROM "user"').get().count, 2);
      assert.equal(target.prepare('SELECT COUNT(*) AS count FROM product').get().count, 8);
    } finally { target.close(); }
  });
});
