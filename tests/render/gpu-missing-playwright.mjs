// A GPU test with no working Playwright fails with the install command (it used to skip, so check:gpu passed with nothing
// tested), also when only some of its files are left. Only the deploy workflow's full run skips.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'no-playwright-'));
const run = (test, env = {}) => spawnSync(process.execPath, [fileURLToPath(new URL(test, import.meta.url))],
  { encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '', CHECK_FULL: '', ...env, PLAYWRIGHT_DIR: dir } });
const fails = (test, state) => {
  const r = run(test);
  assert.equal(r.status, 1, `${test} fails with Playwright ${state}: ${r.stdout}${r.stderr}`);
  assert(r.stderr.includes('NOT TESTED') && r.stderr.includes(`npm install --prefix "${dir}" playwright`), `${test} prints the install command: ${r.stderr}`);
};
try {
  for (const test of ['gl-budget.mjs', 'prod-play.mjs', 'alloc-budget.mjs']) fails(test, 'missing');
  const pkg = join(dir, 'node_modules/playwright');
  mkdirSync(pkg, { recursive: true });
  writeFileSync(join(pkg, 'index.mjs'), "import './lib/gone.js';\n");
  fails('gl-budget.mjs', 'broken');
  assert.equal(run('gl-budget.mjs', { GITHUB_ACTIONS: 'true' }).status, 1, 'a CI run of the GPU tests alone fails too');
  const ci = run('gl-budget.mjs', { GITHUB_ACTIONS: 'true', CHECK_FULL: '1' });
  assert(ci.status === 0 && ci.stdout.includes('skipped'), `the deploy's full run skips: ${ci.stdout}${ci.stderr}`);
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log('GPU tests without Playwright fail with the install command ok');
