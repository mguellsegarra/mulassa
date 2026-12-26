// The project's test suite (npm run check): every *.mjs under tests/ that no other test imports (an imported one is part of
// its importer, e.g. render-quality.mjs's `import './finale-effects.mjs'`), plus check.mjs and the Python tests below, so a new test
// only needs its file. Tests run in parallel (`--jobs=N`, default half the idle cores; each test's output is printed whole when it
// ends), FIRST first; ALONE ones (they time themselves) run one by one afterwards. A run of the whole suite starts with the
// STATIC ones and stops there if any fails; past them, every test runs even after a failure, and the failures are listed at
// the end. Arguments filter by path: `node tests/run.mjs drac` (any path containing "drac"), `node tests/run.mjs db/ ui/`;
// `--group=leaderboard` runs the leaderboard set; `--bail` stops at the first failure.
// The GPU tests queue on one machine-wide lock (tools/qa/capture-lib.mjs), behind any capture: the plain run leaves them out.
// `--gpu` runs only them; `--full` runs everything with CHECK_FULL=1, which also turns on the Drac's exhaustive sweeps. Naming one by path runs it.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { availableParallelism, cpus } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
// Quick and broad, then the longest, so they don't start last and leave the run waiting on them.
const FIRST = ['check.mjs', 'tests/build/modules.mjs', 'tests/render/render-quality.mjs', 'tests/figures/drac/drac-compare-comic.mjs', 'tests/db/short-ranking-db.mjs'];
// Under a second together, and the ones a half-done edit breaks most: with one of them red the check has to run again anyway,
// so the whole suite does not spend minutes of every core on it. A run filtered by path or group has no such gate.
const STATIC = ['check.mjs', 'tests/build/modules.mjs', 'tests/ui/i18n.mjs', 'tests/build/css-costs.mjs'];
const GPU = ['tests/render/gl-budget.mjs', 'tests/render/prod-play.mjs', 'tests/render/alloc-budget.mjs'];
// The mocked-DOM render tests fake performance.now, so they share the machine; these drive a real browser or time themselves.
const ALONE = t => [...GPU, 'tests/build/audio.mjs'].includes(t);
// Python tests run through uv with these packages (the generators' own environment); tests/db/db_backup_test.py runs from db-backup.mjs.
const PYTHON = [
  { py: 'tests/figures/drac/drac-audio.py', uv: '--python 3.11 --with numpy --with scipy --with soundfile --with mido' },
];
const files = [];
const walk = dir => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.mjs')) files.push(p); } };
walk(join(root, 'tests'));
walk(join(root, 'packages/plassa/tests')); // Plassa's own (packages/plassa/README.md)
const imported = new Set([fileURLToPath(import.meta.url)]);
const importers = new Map();
for (const f of files) for (const [, spec] of readFileSync(f, 'utf8').matchAll(/(?:^import\s+|\sfrom\s+|import\(\s*)'(\.{1,2}\/[^']+\.mjs)'/gm)) {
  const target = resolve(dirname(f), spec);
  imported.add(target);
  (importers.get(target) ?? importers.set(target, []).get(target)).push(relative(root, f));
}
const found = files.filter(f => !imported.has(f)).map(f => relative(root, f)).filter(f => !FIRST.includes(f)).sort();
const TESTS = [...FIRST, ...found, ...PYTHON];
const GROUPS = { leaderboard: ["tests/services/leaderboard.mjs", "tests/db/leaderboard-db.mjs", "tests/services/leaderboard-delete.mjs", "tests/services/alias-rules.mjs", "tests/services/leaderboard-all.mjs", "tests/services/seed-phaseout.mjs", "tests/game/score-ceiling.mjs", "tests/ui/board-ui.mjs", "tests/ui/profile-ui.mjs", "tests/services/captcha.mjs", "tests/db/short-ranking-db.mjs", "tests/db/record-by-score-db.mjs", "tests/game/score-scale.mjs", "tests/db/seasons-db.mjs", "tests/db/player-stats-db.mjs", "tests/services/medley-board.mjs", "tests/db/medley-board-db.mjs"] };

const args = process.argv.slice(2), bail = args.includes('--bail'), gpu = args.includes('--gpu'), full = args.includes('--full');
const group = args.find(a => a.startsWith('--group='))?.slice(8);
const filters = args.filter(a => !a.startsWith('--'));
if (group && !GROUPS[group]) { console.error(`unknown group: ${group} (${Object.keys(GROUPS).join(', ')})`); process.exit(2); }
const pathOf = t => typeof t === 'string' ? t : t.py;
const wanted = t => filters.length ? filters.some(f => pathOf(t).includes(f)) : gpu ? GPU.includes(pathOf(t)) : full || !GPU.includes(pathOf(t));
const chosen = TESTS.filter(t => (!group || GROUPS[group].includes(pathOf(t))) && wanted(t));
if (!chosen.length) {
  const nested = filters.length ? [...importers.entries()].map(([p, by]) => [relative(root, p), by]).filter(([rel]) => filters.some(f => rel.includes(f))) : [];
  if (nested.length) {
    for (const [rel, by] of nested) console.error(`${rel} is imported by ${by.join(', ')} — run: node tests/run.mjs ${by[0].replace(/^tests\/|\.mjs$/g, '')}`);
  } else {
    console.error('no test matches');
  }
  process.exit(2);
}
const NEEDS_NODE_MODULES = /^(?:tests\/(?:db|render|figures|jocs)\/|tests\/build\/(?:pages|bundle-size|precompile))/;
if (!existsSync(join(root, 'node_modules')) && chosen.some(t => typeof t === 'string' && NEEDS_NODE_MODULES.test(t))) {
  console.error('node_modules is missing in this checkout/worktree. Run `npm ci` or symlink `node_modules` from the main checkout (and remove the symlink before committing).');
  process.exit(2);
}
// Default: half the cores, fewer when other work (another agent's check, browsers) uses the machine now. Measured, not loadavg():
// that average remembers a burst for minutes, and left whole runs on one job with 12 of 18 cores idle.
const cores = availableParallelism(), ticks = () => cpus().reduce(([idle, all], { times: t }) => [idle + t.idle, all + t.idle + t.user + t.nice + t.sys + t.irq], [0, 0]);
const idleCores = async () => { const [i0, a0] = ticks(); await new Promise(r => setTimeout(r, 500)); const [i1, a1] = ticks(); return Math.floor(cores * (i1 - i0) / (a1 - a0)); };
const jobs = Math.max(1, Number(args.find(a => a.startsWith('--jobs='))?.slice(7)) || Math.min(Math.floor(cores / 2), chosen.length > 1 ? await idleCores() : 1));

const failed = [], running = new Set();
let ran = 0, stop = false;
const run = t => new Promise(done => {
  const [cmd, argv] = typeof t === 'string' ? [process.execPath, [t]] : ['uv', ['run', ...t.uv.split(/\s+/), 'python', t.py]];
  const start = Date.now(), out = [], child = spawn(cmd, argv, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: full ? { ...process.env, CHECK_FULL: '1' } : process.env });
  running.add(child);
  child.stdout.on('data', d => out.push(d));
  child.stderr.on('data', d => out.push(d));
  child.on('error', e => out.push(Buffer.from(`${e.message}\n`)));
  child.on('close', code => {
    running.delete(child);
    if (stop) return done(); // killed by --bail
    ran++;
    process.stdout.write(`\n── ${pathOf(t)} ${code === 0 ? 'ok' : 'FAILED'} (${((Date.now() - start) / 1000).toFixed(1)} s)\n${Buffer.concat(out)}`);
    if (code !== 0) { failed.push(pathOf(t)); if (bail) { stop = true; for (const c of running) c.kill(); } }
    done();
  });
});
const gate = filters.length || group || gpu ? [] : chosen.filter(t => STATIC.includes(pathOf(t)));
await Promise.all(gate.map(run));
if (failed.length) { stop = true; console.log(`\nstopped at the static checks: fix them and run again (${chosen.length - ran} tests not run)`); }
const queue = chosen.filter(t => !ALONE(pathOf(t)) && !gate.includes(t));
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => { while (queue.length && !stop) await run(queue.shift()); }));
for (const t of chosen.filter(t => ALONE(pathOf(t)))) if (!stop) await run(t);
console.log(`\n${ran - failed.length}/${chosen.length} tests passed${failed.length ? `; failed:\n  ${failed.join('\n  ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
