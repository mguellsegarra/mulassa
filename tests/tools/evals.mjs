// Verifies the recurring-failure eval harness and tests/run.mjs guardrails.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runLiveAgent } from '../../tools/evals/run.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));

// 1. Offline eval suite passes on the current checkout in throwaway clones
const evalRes = spawnSync(process.execPath, ['tools/evals/run.mjs', '--json'], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.equal(evalRes.status, 0, `evals failed:\n${evalRes.stdout}\n${evalRes.stderr}`);
const report = JSON.parse(evalRes.stdout);
assert(report.total >= 8, `expected at least 8 eval cases, got ${report.total}`);
assert.equal(report.passed, report.total, `expected all evals passing, got ${report.passed}/${report.total}`);

// 2. Filtering an imported render sub-test names its owning entrypoint
const subRes = spawnSync(process.execPath, ['tests/run.mjs', 'render/game-flow'], { cwd: root, encoding: 'utf8', timeout: 15000 });
assert.equal(subRes.status, 2, 'filtering an imported sub-test exits 2');
assert(subRes.stderr.includes('render-quality'), `expected render-quality hint, got: ${subRes.stderr}`);

// 3. Live agent prompt delivery passes shell metacharacters literally without executing them
const trickyPrompt = 'Run `echo PWNED` and $(echo PWNED) with "$HOME" and \'quotes\'';
for (const tpl of ['printf "%s" "{prompt}"', 'printf "%s" {prompt}', 'printf "%s" "$EVAL_PROMPT"']) {
  const liveRes = runLiveAgent(tpl, root, trickyPrompt, 5000);
  assert.equal(liveRes.status, 0, `runLiveAgent failed for ${tpl}: ${liveRes.stderr}`);
  assert.equal(liveRes.stdout, trickyPrompt, `shell metacharacters were evaluated or mangled for ${tpl}`);
}

console.log(`evals ok: ${report.passed}/${report.total} cases passing, subtest hint ok, live prompt quoting ok`);
