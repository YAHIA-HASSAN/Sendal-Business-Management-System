import path from 'node:path';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const requiredColumns = {
  user: ['id','username','password_hashed','role','name','start_date','salary','mobile_number'],
  category: ['name'],
  customer: ['id','name','phone_number'],
  product: ['id','name','code','active','category','stock','warranty'],
  selling_price_history: ['id','product_id','selling_price_per_each','datetime_of_price_update','user_id'],
  buying_price_history: ['id','product_id','buying_price_per_each','datetime_of_price_update','user_id'],
  bill: ['id','issue_datetime','status','seller_id','buyer_id','notes','amount','discount_amount'],
  sold_item: ['id','product_id','bill_id','quantity','price_per_each'],
  payment_history: ['id','amount','payment_method','datetime','bill_id'],
  cash_movement: ['id','date_time','amount','type','reason','user_id','bill_id'],
  cash_drawer: ['id','balance','last_cash_movement'],
  stock_movement: ['id','type','quantity','product_id','user_id','bill_id'],
};

const importOrder = [
  'user', 'category', 'customer', 'product', 'bill',
  'selling_price_history', 'buying_price_history', 'sold_item', 'payment_history',
  'cash_movement', 'cash_drawer', 'stock_movement',
];

function inspectOpenDatabase(db) {
  const integrity = db.pragma('quick_check');
  if (integrity.length !== 1 || integrity[0].quick_check !== 'ok') {
    return { compatible: false, reason: 'ملف قاعدة البيانات تالف أو لم يجتز فحص السلامة.' };
  }
  const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map((row) => row.name));
  const missingTables = Object.keys(requiredColumns).filter((name) => !tables.has(name));
  if (missingTables.length) return { compatible: false, reason: `المخطط غير متوافق؛ جداول مفقودة: ${missingTables.join(', ')}.` };

  for (const [table, required] of Object.entries(requiredColumns)) {
    const columns = new Set(db.pragma(`table_info(${table})`).map((column) => column.name));
    const missingColumns = required.filter((name) => !columns.has(name));
    if (missingColumns.length) return { compatible: false, reason: `المخطط غير متوافق؛ أعمدة مفقودة من ${table}: ${missingColumns.join(', ')}.` };
  }
  const foreignKeyProblems = db.pragma('foreign_key_check');
  if (foreignKeyProblems.length) return { compatible: false, reason: 'قاعدة البيانات تحتوي سجلات مرتبطة غير صالحة.' };
  return { compatible: true, reason: 'تم العثور على قاعدة Sendal متوافقة.' };
}

export function inspectSQLiteFile(sourcePath) {
  if (!sourcePath || !existsSync(sourcePath)) {
    return { exists: false, compatible: false, sourcePath, reason: 'لم يتم العثور على ملف قاعدة البيانات في المسار المحدد.' };
  }
  let db;
  try {
    db = new Database(sourcePath, { readonly: true, fileMustExist: true, timeout: 5000 });
    return { exists: true, sourcePath, ...inspectOpenDatabase(db) };
  } catch (error) {
    return { exists: true, compatible: false, sourcePath, reason: error instanceof Error ? error.message : 'تعذر فتح ملف قاعدة البيانات.' };
  } finally {
    db?.close();
  }
}

async function prepareFreshDatabase() {
  const { migrateDatabase } = await import('./migrate.js');
  const { pool } = await import('./pool.js');
  try {
    await migrateDatabase({ seedFresh: true });
  } finally {
    await pool.end();
  }
}

async function importSQLiteFile(sourcePath) {
  const source = new Database(sourcePath, { readonly: true, fileMustExist: true, timeout: 5000 });
  try {
    const inspection = inspectOpenDatabase(source);
    if (!inspection.compatible) throw new Error(inspection.reason);

    const { pool, transaction, databasePath } = await import('./pool.js');
    try {
      const { migrateDatabase } = await import('./migrate.js');
      await migrateDatabase({ seedFresh: false });
      const expectedCounts = {};
      for (const table of importOrder) {
        expectedCounts[table] = Number(source.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get().count);
      }

      await transaction(async (target) => {
        for (const table of importOrder) {
          const targetColumns = (await target.query(`PRAGMA table_info("${table}")`)).rows.map((row) => row.name);
          const sourceColumns = new Set(source.pragma(`table_info("${table}")`).map((column) => column.name));
          const columns = targetColumns.filter((column) =>
            sourceColumns.has(column) || (table === 'bill' && column === 'invoice_number'),
          );
          const names = columns.map((column) => `"${column}"`).join(',');
          const values = columns.map((_, index) => `$${index + 1}`).join(',');
          const insert = `INSERT INTO "${table}" (${names}) VALUES (${values})`;
          const selectedColumns = columns.filter((column) => sourceColumns.has(column));
          const selectedNames = selectedColumns.map((column) => `"${column}"`).join(',');
          const sortBills = table === 'bill' ? ' ORDER BY issue_datetime,id' : '';
          const rows = source.prepare(`SELECT ${selectedNames} FROM "${table}"${sortBills}`).all();
          const seenInvoiceNumbers = new Set();
          for (const [index, row] of rows.entries()) {
            const parameters = columns.map((column) => {
              if (column !== 'invoice_number') return row[column];
              const sourceNumber = sourceColumns.has(column) ? Number(row[column]) : NaN;
              if (Number.isInteger(sourceNumber) && sourceNumber > 0 && !seenInvoiceNumbers.has(sourceNumber)) {
                seenInvoiceNumbers.add(sourceNumber);
                return sourceNumber;
              }
              if (sourceColumns.has(column)) throw new Error('أرقام الفواتير في قاعدة المصدر غير صالحة أو مكررة.');
              const generatedNumber = index + 1;
              seenInvoiceNumbers.add(generatedNumber);
              return generatedNumber;
            });
            await target.query(insert, parameters);
          }
        }
        await target.query("INSERT INTO app_metadata(key,value) VALUES('demo_seed_data','imported') ON CONFLICT (key) DO NOTHING");
        await target.query("UPDATE app_metadata SET value=CAST((SELECT COALESCE(MAX(invoice_number),0)+1 FROM bill) AS TEXT) WHERE key='next_invoice_number'");
      });

      const targetDb = new Database(databasePath, { readonly: true, fileMustExist: true });
      try {
        const validation = inspectOpenDatabase(targetDb);
        if (!validation.compatible) throw new Error(`تعذر التحقق من البيانات المستوردة: ${validation.reason}`);
        for (const table of importOrder) {
          const count = Number(targetDb.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get().count);
          if (count !== expectedCounts[table]) throw new Error(`لم يكتمل استيراد بيانات جدول ${table}.`);
        }
      } finally {
        targetDb.close();
      }
    } finally {
      await pool.end();
    }
  } finally {
    source.close();
  }
}

async function main() {
  const [action, sourcePath] = process.argv.slice(2);
  if (action === 'inspect') {
    process.stdout.write(JSON.stringify(inspectSQLiteFile(sourcePath)), () => process.exit(0));
    return;
  }
  if (action === 'fresh') {
    await prepareFreshDatabase();
  } else if (action === 'import') {
    if (!sourcePath) throw new Error('مسار قاعدة البيانات المصدر غير محدد.');
    await importSQLiteFile(sourcePath);
  } else {
    throw new Error('عملية قاعدة البيانات غير معروفة.');
  }
  process.stdout.write(JSON.stringify({ ok: true }), () => process.exit(0));
}

if (process.env.SENDAL_DESKTOP_DATABASE_TOOL === '1' || (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))) {
  main().catch(async (error) => {
    if (process.argv[2] !== 'inspect') {
      const filename = process.env.DATABASE_PATH;
      if (filename && filename !== ':memory:') {
        await rm(filename, { force: true }).catch(() => {});
        await rm(`${filename}-wal`, { force: true }).catch(() => {});
        await rm(`${filename}-shm`, { force: true }).catch(() => {});
      }
    }
    process.stderr.write(`${error instanceof Error ? error.message : 'تعذر إعداد قاعدة البيانات.'}\n`, () => process.exit(1));
  });
}
