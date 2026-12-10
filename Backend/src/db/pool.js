import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

export const databasePath = process.env.DATABASE_PATH || fileURLToPath(new URL('../../data/sendal.sqlite', import.meta.url));
const transactionContext = new AsyncLocalStorage();
let transactionTail = Promise.resolve();

await mkdir(path.dirname(databasePath), { recursive: true });
const sharedDatabase = openDatabase(databasePath);

export function openDatabase(filename, { readonly = false, fileMustExist = false } = {}) {
  const db = new Database(filename, { readonly, fileMustExist, timeout: 5000 });
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  if (!readonly && filename !== ':memory:') {
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = NORMAL');
  }
  return db;
}

function normalizeSql(sql) {
  return sql
    .replace(/\s+FOR\s+UPDATE\b/gi, '')
    .replace(/::(?:float8|int|integer|numeric|text|boolean)\b/gi, '')
    .replace(/\bnow\s*\(\s*\)/gi, 'CURRENT_TIMESTAMP');
}

function normalizeValue(value) {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof Date) return value.toISOString();
  return value;
}

function normalizeRow(row) {
  if (Object.hasOwn(row, 'active') && (row.active === 0 || row.active === 1)) {
    return { ...row, active: Boolean(row.active) };
  }
  return row;
}

function execute(db, sql, params = []) {
  const values = [];
  const numberedSql = normalizeSql(sql).replace(/\$([1-9][0-9]*)/g, (_match, number) => {
    values.push(normalizeValue(params[Number(number) - 1]));
    return '?';
  });
  const statement = db.prepare(numberedSql);
  if (statement.reader) {
    const rows = statement.all(...values).map(normalizeRow);
    return { rows, rowCount: rows.length };
  }
  const result = statement.run(...values);
  return { rows: [], rowCount: result.changes, changes: result.changes, lastInsertRowid: result.lastInsertRowid };
}

function connection(db) {
  return {
    query: async (sql, params) => execute(db, sql, params),
    exec: (sql) => db.exec(sql),
    release() {},
  };
}

export const pool = {
  async query(sql, params = []) {
    const transactionDb = transactionContext.getStore();
    if (transactionDb) return execute(transactionDb, sql, params);
    const pendingTransaction = transactionTail;
    await pendingTransaction;
    return execute(sharedDatabase, sql, params);
  },
  async exec(sql) {
    const transactionDb = transactionContext.getStore();
    if (transactionDb) return transactionDb.exec(sql);
    const pendingTransaction = transactionTail;
    await pendingTransaction;
    return sharedDatabase.exec(sql);
  },
  async connect() {
    return connection(sharedDatabase);
  },
  async end() {
    await transactionTail;
    if (sharedDatabase.open) sharedDatabase.close();
  },
  async reopen() {
    if (!sharedDatabase.open) throw new Error('The database pool cannot be reopened after shutdown.');
  },
};

export async function transaction(work) {
  const outerDb = transactionContext.getStore();
  if (outerDb) return work(connection(outerDb));

  let release;
  const previousTransaction = transactionTail;
  transactionTail = new Promise((resolve) => { release = resolve; });
  await previousTransaction;
  const db = openDatabase(databasePath);
  try {
    db.exec('BEGIN IMMEDIATE');
    const result = await transactionContext.run(db, () => work(connection(db)));
    db.exec('COMMIT');
    return result;
  } catch (error) {
    if (db.inTransaction) db.exec('ROLLBACK');
    throw error;
  } finally {
    db.close();
    release();
  }
}
