// The release gate: the suite is skipped only with proof that this very commit passed it.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { greenSuite, JOB, STEP } from '../../tools/deploy/suite-already-green.mjs';

const sha = 'a'.repeat(40);
const job = (over = {}, step = 'success') => ({ name: JOB, conclusion: 'success', html_url: 'job', steps: [{ name: STEP, conclusion: step }], ...over });
const check = (jobs, run = {}, shard = '') => greenSuite(async path => path.startsWith('workflows/')
  ? { workflow_runs: [{ id: 1, head_sha: sha, event: 'push', ...run }] } : { jobs }, sha, shard);

assert.equal(await check([job()]), 'job');
assert.equal(await check([job()], { event: 'workflow_dispatch' }), 'job');
assert.equal(await check([job({ name: `${JOB} (2)` })], {}, '2'), 'job', 'matching shard proves this shard green');
assert.equal(await check([job({ name: `${JOB} (1)` })], {}, '2'), '', 'another shard does not prove shard 2 green');
assert.equal(await check([job()], {}, '2'), 'job', 'an unsharded full suite proves any shard green');
assert.equal(await check([job()], { head_sha: 'b'.repeat(40) }), '', 'another commit');
assert.equal(await check([job()], { event: 'pull_request' }), '', 'a PR run tests a merge commit');
assert.equal(await check([job({ conclusion: 'failure' }, 'failure')]), '', 'red');
assert.equal(await check([job({ conclusion: null }, null)]), '', 'still running');
assert.equal(await check([job({}, 'skipped')]), '', 'a job that reused a result proves nothing by itself');
assert.equal(await check([job({ name: 'deploy' })]), '', 'another job');
assert.equal(await greenSuite(async () => ({ workflow_runs: [] }), sha), '', 'never ran');
await assert.rejects(greenSuite(async () => ({ message: 'Bad credentials' }), sha), 'main() turns this into "run the suite"');

const workflow = await readFile(new URL('../../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8');
const testJob = workflow.match(new RegExp(`^  ${JOB}:\\n(?:(?:    .*)?\\n)+`, 'm'))?.[0] ?? '';
assert.match(testJob, new RegExp(`- name: ${STEP}\\n        if: steps\\.prior\\.outputs\\.green != 'true'\\n        run: npm run check:full(?: -- --shard=\\$\\{\\{ matrix\\.shard \\}\\}/\\d+)?\\n`), 'runs unless proven green');
assert.match(testJob, /    concurrency:[^\n]*\n(?:      #.*\n)*      group: suite-\$\{\{ github\.sha \}\}(?:-\$\{\{ matrix\.shard \}\})?\n      queue: max\n/, "a tag waits for main's suite on the same commit");
assert(!/continue-on-error/.test(workflow), 'a red suite stops the release');
console.log('suite reuse ok');
