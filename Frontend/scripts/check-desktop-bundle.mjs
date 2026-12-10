import { access, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const staged = path.join(root, '.desktop-backend');

try {
  await access(path.join(staged, 'src', 'server.js'));
  await access(path.join(staged, 'node_modules', 'better-sqlite3', 'package.json'));
  const nativeCandidates = [
    path.join(staged, 'node_modules', 'better-sqlite3', 'prebuilds', 'win32-x64.node'),
    path.join(staged, 'node_modules', 'better-sqlite3', 'build', 'Release', 'better_sqlite3.node'),
  ];
  let nativeModule;
  for (const candidate of nativeCandidates) {
    try {
      const details = await stat(candidate);
      if (details.isFile()) { nativeModule = candidate; break; }
    } catch { /* Try the other supported Windows addon location. */ }
  }
  if (!nativeModule) throw new Error('لم يتم العثور على إضافة SQLite لويندوز x64.');
} catch (error) {
  console.error(error.message);
  console.error('تعذر تجهيز نسخة الخادم وSQLite الخاصة بـElectron. تأكد من تثبيت اعتماديات Backend ووجود إضافة better-sqlite3 لويندوز x64.');
  process.exitCode = 1;
}
