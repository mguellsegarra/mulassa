#!/usr/bin/env node
// Reproducible eval harness for recurring agent failures.
// Always evaluates against a fresh throwaway clone (`git clone --shared`) so baseline vs candidate scores
// are measured on identical, isolated checkouts without mutating the working repository.
//
// Usage:
//   node tools/evals/run.mjs                          # offline checks on current working tree copy
//   node tools/evals/run.mjs --ref=origin/main        # offline checks on a specific git ref (baseline)
//   node tools/evals/run.mjs --cases=id1,id2 --json   # filter cases, emit machine-readable JSON
//   node tools/evals/run.mjs --mode=live --agent-cmd='my-agent --cwd "{cwd}" --prompt "{prompt}"'
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASES, gitRev } from './cases.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function parseArgs(argv) {
  const opts = { mode: 'offline', ref: null, cases: null, json: false, agentCmd: null, symlinkNodeModules: null, timeoutMs: 120000 };
  for (const a of argv) {
    if (a === '--json') opts.json = true;
    else if (a.startsWith('--mode=')) opts.mode = a.slice(7);
    else if (a.startsWith('--ref=')) opts.ref = a.slice(6);
    else if (a.startsWith('--cases=')) opts.cases = a.slice(8).split(',').map(s => s.trim()).filter(Boolean);
    else if (a.startsWith('--agent-cmd=')) opts.agentCmd = a.slice(12);
    else if (a.startsWith('--symlink-node-modules=')) opts.symlinkNodeModules = resolve(a.slice(23));
    else if (a.startsWith('--timeout-ms=')) opts.timeoutMs = Number(a.slice(13)) || 120000;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/evals/run.mjs [--mode=offline|live] [--ref=<git-ref>] [--cases=a,b] [--agent-cmd="<cmd>"] [--symlink-node-modules=<path>] [--json]');
      process.exit(0);
    }
  }
  if (!['offline', 'live'].includes(opts.mode)) throw new Error(`unknown --mode=${opts.mode} (use offline or live)`);
  if (opts.mode === 'live' && !opts.agentCmd) throw new Error('--mode=live requires --agent-cmd="<cmd>" (supports {cwd}, {prompt}, or stdin)');
  return opts;
}

function makeThrowawayClone(ref, symlinkNodeModules) {
  const base = mkdtempSync(join(tmpdir(), 'mulassa-eval-'));
  const cloneDir = join(base, 'repo');
  if (ref) {
    execFileSync('git', ['clone', '--shared', '--no-checkout', '--quiet', REPO_ROOT, cloneDir], { stdio: 'pipe' });
    const sha = execFileSync('git', ['-C', REPO_ROOT, 'rev-parse', ref], { encoding: 'utf8' }).trim();
    execFileSync('git', ['-C', cloneDir, 'checkout', '--quiet', sha], { stdio: 'pipe' });
  } else {
    // Snapshot the working tree (tracked + untracked repo files, excluding .git, node_modules, dist)
    // into a fresh throwaway git repo so uncommitted edits can be scored cleanly before committing.
    execFileSync('git', ['clone', '--shared', '--quiet', REPO_ROOT, cloneDir], { stdio: 'pipe' });
    const status = execFileSync('git', ['-C', REPO_ROOT, 'status', '--porcelain', '-z'], { encoding: 'utf8' });
    for (const entry of status.split('\0').filter(Boolean)) {
      const code = entry.slice(0, 2);
      const rel = entry.slice(3);
      if (!rel || rel === 'node_modules' || rel.startsWith('node_modules/') || rel.startsWith('dist/')) continue;
      const src = join(REPO_ROOT, rel);
      const dst = join(cloneDir, rel);
      if (code.includes('D') || !existsSync(src)) rmSync(dst, { recursive: true, force: true });
      else cpSync(src, dst, { recursive: true, force: true });
    }
  }
  if (symlinkNodeModules && existsSync(symlinkNodeModules) && !existsSync(join(cloneDir, 'node_modules'))) {
    symlinkSync(symlinkNodeModules, join(cloneDir, 'node_modules'));
  }
  return { base, cloneDir };
}

export function runLiveAgent(agentCmd, cloneDir, prompt, timeoutMs) {
  const usesPromptPlaceholder = agentCmd.includes('{prompt}') || agentCmd.includes('$EVAL_PROMPT') || agentCmd.includes('${EVAL_PROMPT}');
  const shellCmd = agentCmd
    .replaceAll('"{cwd}"', '"$EVAL_CWD"')
    .replaceAll("'{cwd}'", '"$EVAL_CWD"')
    .replaceAll('{cwd}', '"$EVAL_CWD"')
    .replaceAll('"{prompt}"', '"$EVAL_PROMPT"')
    .replaceAll("'{prompt}'", '"$EVAL_PROMPT"')
    .replaceAll('{prompt}', '"$EVAL_PROMPT"');
  const res = spawnSync('sh', ['-c', shellCmd], {
    cwd: cloneDir,
    env: { ...process.env, EVAL_CWD: cloneDir, EVAL_PROMPT: prompt },
    input: usesPromptPlaceholder ? undefined : prompt,
    encoding: 'utf8',
    timeout: timeoutMs,
  });
  return {
    status: res.status ?? 1,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const selected = opts.cases ? CASES.filter(c => opts.cases.includes(c.id)) : CASES;
  if (!selected.length) {
    console.error('no eval case matches --cases');
    process.exit(2);
  }

  const label = opts.ref ? `${opts.ref} (${gitRev(REPO_ROOT, opts.ref)})` : `working-tree (${gitRev(REPO_ROOT, 'HEAD')})`;
  const results = [];

  for (const c of selected) {
    const { base, cloneDir } = makeThrowawayClone(opts.ref, opts.symlinkNodeModules);
    const t0 = Date.now();
    try {
      let verdict;
      if (opts.mode === 'offline') {
        verdict = c.offlineCheck(cloneDir);
      } else {
        const agentRun = runLiveAgent(opts.agentCmd, cloneDir, c.prompt, opts.timeoutMs);
        verdict = c.liveGrade(cloneDir, agentRun);
      }
      results.push({
        id: c.id,
        category: c.category,
        title: c.title,
        pass: Boolean(verdict.pass),
        detail: verdict.detail,
        ms: Date.now() - t0,
      });
    } catch (err) {
      results.push({
        id: c.id,
        category: c.category,
        title: c.title,
        pass: false,
        detail: `exception: ${err.message}`,
        ms: Date.now() - t0,
      });
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  }

  const passed = results.filter(r => r.pass).length;
  const total = results.length;
  const pct = Math.round((passed / total) * 100);

  if (opts.json) {
    console.log(JSON.stringify({ mode: opts.mode, target: label, passed, total, scorePct: pct, results }, null, 2));
  } else {
    console.log(`Mulassa agent evals (${opts.mode}) — ${label}`);
    for (const r of results) {
      console.log(`  [${r.pass ? 'PASS' : 'FAIL'}] ${r.id} (${r.category}) — ${r.detail}`);
    }
    console.log(`\nScore: ${passed}/${total} (${pct}%)`);
  }
  process.exit(passed === total ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
