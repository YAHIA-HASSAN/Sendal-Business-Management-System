import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backendRoot = path.resolve(frontendRoot, '..', 'Backend');
const stagingRoot = path.join(frontendRoot, '.desktop-backend');
const relative = path.relative(frontendRoot, stagingRoot);
if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('مسار إعداد Backend غير آمن.');

await rm(stagingRoot, { recursive: true, force: true });
await mkdir(stagingRoot, { recursive: true });
await cp(path.join(backendRoot, 'src'), path.join(stagingRoot, 'src'), { recursive: true });
await cp(path.join(backendRoot, 'node_modules'), path.join(stagingRoot, 'node_modules'), {
  recursive: true,
  filter: (source) => !source.toLowerCase().includes(`${path.sep}supertest`),
});
const backendPackage = JSON.parse(await readFile(path.join(backendRoot, 'package.json'), 'utf8'));
await writeFile(path.join(stagingRoot, 'package.json'), `${JSON.stringify(backendPackage, null, 2)}\n`);
console.log('Prepared isolated Express and SQLite runtime for Electron.');

