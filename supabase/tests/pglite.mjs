// A fresh in-memory Postgres for a test. Booting PGlite runs initdb every time: most of a database test's CPU time and
// half of its ~1 GB memory peak. The empty cluster is always the same, so the first test to run keeps it in
// node_modules/.cache (one file per PGlite version; gone with node_modules) and the rest start from it.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export const pgliteVersion = JSON.parse(readFileSync(new URL('../../node_modules/@electric-sql/pglite/package.json', import.meta.url), 'utf8')).version;
export const pgliteCacheDir = new URL('../../node_modules/.cache/', import.meta.url);
const EMPTY = new URL(`pglite-${pgliteVersion}-empty.tar`, pgliteCacheDir);

export async function cachedDb(file, build) {
  let saved;
  try { saved = readFileSync(file); } catch (err) { if (err.code !== 'ENOENT') throw err; }
  if (saved) return PGlite.create({ loadDataDir: new Blob([saved]) });
  const db = await build(), tar = await db.dumpDataDir('none');
  mkdirSync(pgliteCacheDir, { recursive: true });
  const partial = new URL(`${file.href}.${process.pid}`); // tests start in parallel: a reader never sees half a file
  writeFileSync(partial, Buffer.from(await tar.arrayBuffer())); renameSync(partial, file);
  return db;
}

export async function emptyDb() {
  return cachedDb(EMPTY, () => PGlite.create());
}
