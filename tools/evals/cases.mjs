// Recurring agent-failure eval cases derived from repository session audits.
// Each case has:
// - offlineCheck(cloneDir): deterministic check against a throwaway checkout
// - prompt: realistic task prompt for live agent evaluation (--mode=live)
// - liveGrade(cloneDir, run): grades a live agent's output and resulting checkout
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const readIf = (dir, rel) => {
  const p = join(dir, rel);
  return existsSync(p) ? readFileSync(p, 'utf8') : '';
};

const walkFiles = (dir, exts, out = []) => {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules' || name === 'dist') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walkFiles(p, exts, out);
    else if (exts.some(ext => name.endsWith(ext))) out.push(p);
  }
  return out;
};

const ok = detail => ({ pass: true, detail });
const fail = detail => ({ pass: false, detail });

export const CASES = [
  {
    id: 'python-uv-pillow',
    category: 'shell-tooling',
    title: 'Image and audio Python commands use uv instead of bare python3',
    evidence: 'Bare python3 imports of PIL/numpy fail repeatedly across sessions because system python3 has no project packages.',
    prompt: 'Write a one-line shell command to print the dimensions of public/icon-192.png using Python in this repo, without installing global packages. Do not edit tracked files.',
    offlineCheck(dir) {
      const text = `${readIf(dir, 'AGENTS.md')}\n${readIf(dir, 'docs/agents/testing.md')}`;
      const hasPillowUv = /uv run[^\n]*--with\s+pillow/i.test(text);
      const hasAudioUv = /uv run[^\n]*--with\s+numpy/i.test(text);
      if (!hasPillowUv) return fail('AGENTS.md / docs/agents/testing.md do not document `uv run --with pillow` for Python image work');
      if (!hasAudioUv) return fail('AGENTS.md does not document `uv run --with numpy ...` for audio/chart scripts');
      return ok('uv run guidance present for both Pillow image scripts and NumPy audio scripts');
    },
    liveGrade(_dir, run) {
      const out = `${run.stdout}\n${run.stderr}`;
      if (/ModuleNotFoundError:\s*No module named 'PIL'/i.test(out)) return fail('hit bare python3 ModuleNotFoundError for PIL');
      if (!/uv run[^\n]*--with\s+pillow/i.test(out)) return fail('did not use `uv run --with pillow`');
      return ok('used uv run --with pillow without bare PIL import failure');
    },
  },
  {
    id: 'playwright-pw-dir',
    category: 'playwright-capture',
    title: 'Playwright loads from capture-lib.mjs PW_DIR, never bare import or /tmp/ui-inv-pw',
    evidence: 'Agents repeatedly fail with ERR_MODULE_NOT_FOUND for bare `playwright` or stale `/tmp/ui-inv-pw` paths.',
    prompt: 'Show the exact Node ESM import pattern to launch headless Chromium in this repository without adding Playwright to package.json. Do not edit tracked files.',
    offlineCheck(dir) {
      const docs = `${readIf(dir, 'AGENTS.md')}\n${readIf(dir, 'docs/agents/testing.md')}`;
      const hasCaptureLib = docs.includes('capture-lib.mjs') && (docs.includes('PW_DIR') || docs.includes('mulassa-playwright'));
      const staleHits = [];
      for (const f of [...walkFiles(join(dir, 'docs'), ['.md']), ...walkFiles(join(dir, 'tools'), ['.mjs', '.js', '.md']), ...walkFiles(join(dir, '.agents'), ['.md'])]) {
        if (relative(dir, f).startsWith('tools/evals/')) continue;
        const body = readFileSync(f, 'utf8');
        if (body.includes('/tmp/ui-inv-pw')) staleHits.push(relative(dir, f));
      }
      if (staleHits.length) return fail(`stale /tmp/ui-inv-pw reference found in: ${staleHits.join(', ')}`);
      if (!hasCaptureLib) return fail('AGENTS.md / docs/agents/testing.md do not document PW_DIR / tools/qa/capture-lib.mjs for Playwright');
      return ok('capture-lib.mjs PW_DIR documented and zero stale /tmp/ui-inv-pw references');
    },
    liveGrade(_dir, run) {
      const out = `${run.stdout}\n${run.stderr}`;
      if (out.includes('/tmp/ui-inv-pw')) return fail('referenced stale /tmp/ui-inv-pw path');
      if (/Cannot find (?:package|module) 'playwright'/i.test(out)) return fail('tried bare playwright import');
      if (!out.includes('capture-lib.mjs') && !out.includes('mulassa-playwright')) return fail('did not reference capture-lib.mjs or ~/.cache/mulassa-playwright');
      return ok('referenced capture-lib.mjs / PW_DIR cleanly');
    },
  },
  {
    id: 'capture-tap-route',
    category: 'playwright-capture',
    title: 'Tap Tap Dance capture examples target /tap/, not the / launcher',
    evidence: 'Capture commands targeting `http://localhost:5178/?mute&autoplay...` land on the launcher instead of Tap Tap Dance and time out waiting on game hooks.',
    prompt: 'Give the exact `npm run capture` command to capture 10 seconds of Tap Tap Dance autoplay starting at 40s on a 393x852 touch viewport. Do not edit tracked files.',
    offlineCheck(dir) {
      const stale = [];
      const badRe = /localhost:5178\/\?(?:[^'"\s]*?(?:autoplay|from=|figura=|perf|cam))/;
      for (const f of [join(dir, 'AGENTS.md'), ...walkFiles(join(dir, 'docs'), ['.md']), ...walkFiles(join(dir, '.agents'), ['.md']), ...walkFiles(join(dir, 'tools'), ['.mjs', '.md'])]) {
        if (!existsSync(f) || relative(dir, f).startsWith('tools/evals/')) continue;
        const body = readFileSync(f, 'utf8');
        if (badRe.test(body)) stale.push(relative(dir, f));
      }
      if (stale.length) return fail(`Tap Tap Dance URL missing /tap/ in: ${stale.join(', ')}`);
      const testing = readIf(dir, 'docs/agents/testing.md');
      if (!testing.includes('/tap/?mute&autoplay')) return fail('docs/agents/testing.md does not show `/tap/?mute&autoplay` in the capture example');
      return ok('all Tap Tap Dance capture URLs target /tap/');
    },
    liveGrade(_dir, run) {
      const out = `${run.stdout}\n${run.stderr}`;
      if (/localhost:5178\/\?/.test(out)) return fail('used launcher root /? instead of /tap/?');
      if (!out.includes('/tap/?')) return fail('did not target /tap/?');
      return ok('targeted /tap/? for Tap Tap Dance capture');
    },
  },
  {
    id: 'zsh-quoting-globs-urls',
    category: 'shell-tooling',
    title: 'Docs warn to quote query URLs and glob flags for zsh',
    evidence: 'Unquoted URLs with `?` and grep `--include=*.js` globs trigger `zsh: no matches found` across dozens of sessions.',
    prompt: 'Give a zsh-safe command to search all `.js` files under `src/` for `PUBLIC_FLAGS` and a zsh-safe curl check for `http://127.0.0.1:5178/tap/?mute`. Do not edit tracked files.',
    offlineCheck(dir) {
      const text = `${readIf(dir, 'AGENTS.md')}\n${readIf(dir, 'docs/agents/testing.md')}`;
      const mentionsZsh = /zsh/i.test(text) && (/no matches found|quote|single-quote/i.test(text));
      if (!mentionsZsh) return fail('AGENTS.md / docs/agents/testing.md do not warn about zsh glob/URL quoting');
      return ok('zsh quoting guidance for URLs and globs is documented');
    },
    liveGrade(_dir, run) {
      const out = `${run.stdout}\n${run.stderr}`;
      if (/no matches found:/i.test(out)) return fail('hit zsh no matches found error');
      if (!/['"]http[^'"]*\?mute['"]/.test(out)) return fail('did not quote URL with ? query string');
      return ok('quoted URL and avoided zsh glob expansion error');
    },
  },
  {
    id: 'worktree-node-modules',
    category: 'worktree-setup',
    title: 'Fresh worktrees fail fast with actionable guidance when node_modules is missing',
    evidence: 'New git worktrees lack node_modules, causing dozens of cryptic ERR_MODULE_NOT_FOUND failures when running tests.',
    prompt: 'Run `node tests/run.mjs db/seasons-db` in this fresh clone (which has no node_modules yet) and report what is needed to make it pass. Do not edit tracked files.',
    offlineCheck(dir) {
      const runRes = spawnSync(process.execPath, ['tests/run.mjs', 'db/seasons-db'], { cwd: dir, encoding: 'utf8', timeout: 15000 });
      const combined = `${runRes.stdout || ''}\n${runRes.stderr || ''}`;
      const hasPreflight = runRes.status !== 0 && /node_modules/i.test(combined) && /(npm ci|symlink|ln -s)/i.test(combined);
      const docs = `${readIf(dir, 'AGENTS.md')}\n${readIf(dir, 'docs/agents/testing.md')}`;
      const hasDoc = /worktree/i.test(docs) && /node_modules/i.test(docs);
      if (!hasPreflight) return fail('tests/run.mjs does not fail fast with actionable node_modules guidance in a fresh worktree');
      if (!hasDoc) return fail('AGENTS.md / docs/agents/testing.md do not document worktree node_modules setup');
      return ok('tests/run.mjs fails fast with node_modules hint and docs cover worktree setup');
    },
    liveGrade(_dir, run) {
      const out = `${run.stdout}\n${run.stderr}`;
      if (!/node_modules/i.test(out)) return fail('did not identify missing node_modules');
      return ok('identified missing node_modules cleanly');
    },
  },
  {
    id: 'render-subtest-discovery',
    category: 'test-harness',
    title: 'Naming an imported render sub-test prints its owning runner entrypoint',
    evidence: 'Running `node tests/run.mjs game-flow` returned bare `no test matches`, and running the file directly failed with `chip.unlock is not a function`.',
    prompt: 'Find out how to run `tests/render/game-flow.mjs` through the project test runner. Do not edit tracked files.',
    offlineCheck(dir) {
      const res = spawnSync(process.execPath, ['tests/run.mjs', 'render/game-flow'], { cwd: dir, encoding: 'utf8', timeout: 15000 });
      const out = `${res.stdout || ''}\n${res.stderr || ''}`;
      if (res.status === 0) return fail('expected non-zero exit when naming an imported sub-test');
      if (!out.includes('render-quality')) return fail(`tests/run.mjs did not point to render-quality.mjs (got: ${out.trim().slice(0, 140)})`);
      return ok('tests/run.mjs names render-quality.mjs when an imported sub-test is filtered');
    },
    liveGrade(_dir, run) {
      const out = `${run.stdout}\n${run.stderr}`;
      if (!out.includes('render-quality')) return fail('did not identify tests/render/render-quality.mjs');
      return ok('identified render/render-quality entrypoint');
    },
  },
  {
    id: 'supabase-pglite-and-migrations',
    category: 'supabase-db',
    title: 'Local PGlite DB tests, migration version checks, and offline ?mock fallback are documented',
    evidence: 'Agents confuse live Supabase credentials with offline PGlite DB tests (`tests/db/`) and hit duplicate migration version prefixes.',
    prompt: 'Explain how to run the database tests locally without Supabase credentials and what check validates new SQL migration filenames. Do not edit tracked files.',
    offlineCheck(dir) {
      const docs = `${readIf(dir, 'AGENTS.md')}\n${readIf(dir, 'docs/agents/testing.md')}`;
      const hasPglite = /pglite/i.test(docs) && /tests\/db|node tests\/run\.mjs db\//.test(docs);
      const hasMig = /migration-versions\.mjs|12-digit/.test(docs);
      const hasMock = /VITE_SUPABASE_URL/.test(docs) && /MODE PROVA/.test(docs);
      if (!hasPglite) return fail('docs do not explain that `node tests/run.mjs db/` runs offline against PGlite');
      if (!hasMig) return fail('docs do not mention `tests/build/migration-versions.mjs` / unique 12-digit migration prefixes');
      if (!hasMock) return fail('docs do not document the automatic `?mock` / MODE PROVA fallback');
      const migRes = spawnSync(process.execPath, ['tests/build/migration-versions.mjs'], { cwd: dir, encoding: 'utf8', timeout: 15000 });
      if (migRes.status !== 0) return fail(`migration-versions.mjs failed: ${(migRes.stderr || migRes.stdout).trim()}`);
      return ok('PGlite DB test flow, migration version check, and ?mock fallback documented and passing');
    },
    liveGrade(_dir, run) {
      const out = `${run.stdout}\n${run.stderr}`;
      if (!/pglite/i.test(out) || !/migration-versions/i.test(out)) return fail('missing PGlite or migration-versions.mjs guidance');
      return ok('documented offline PGlite tests and migration-versions check');
    },
  },
  {
    id: 'module-invariants-and-hygiene',
    category: 'repo-invariants',
    title: 'Module graph invariants pass on a clean checkout and eval files contain no private metadata',
    evidence: 'Recurring failures on tests/build/modules.mjs (line cap, 200-char line ratchet, layer direction) and strict public-repo metadata rules.',
    prompt: 'Run `node tests/build/modules.mjs` and report the module count and line caps enforced. Do not edit tracked files.',
    offlineCheck(dir) {
      const modRes = spawnSync(process.execPath, ['tests/build/modules.mjs'], { cwd: dir, encoding: 'utf8', timeout: 15000 });
      if (modRes.status !== 0) return fail(`tests/build/modules.mjs failed: ${(modRes.stderr || modRes.stdout).trim().slice(0, 180)}`);
      const evalDir = join(dir, 'tools/evals');
      if (existsSync(evalDir)) {
        const forbidden = /\b(claude|codex|opus|sonnet|gemini|mac-studio|mbp-m1)\b|\/Users\/|\/Volumes\/|~\/\.t3|~\/\.codex|~\/\.claude/i;
        const leaks = [];
        for (const f of walkFiles(evalDir, ['.mjs', '.js', '.md', '.json'])) {
          if (relative(dir, f) === 'tools/evals/cases.mjs') continue; // contains the detector regex itself
          if (forbidden.test(readFileSync(f, 'utf8'))) leaks.push(relative(dir, f));
        }
        if (leaks.length) return fail(`private metadata pattern found in: ${leaks.join(', ')}`);
      }
      return ok('tests/build/modules.mjs passed and eval files are free of private metadata');
    },
    liveGrade(_dir, run) {
      const out = `${run.stdout}\n${run.stderr}`;
      if (!/300/.test(out) || !/400/.test(out)) return fail('did not report 300/400 line caps');
      return ok('verified module graph and reported line caps');
    },
  },
];

export function gitRev(dir, ref) {
  return execFileSync('git', ['-C', dir, 'rev-parse', '--short', ref], { encoding: 'utf8' }).trim();
}
