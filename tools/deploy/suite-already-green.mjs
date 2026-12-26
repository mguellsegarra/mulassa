// Says whether this exact commit already passed the full suite in this workflow (a release tag points at a commit main tested).
// Any doubt (API error, odd answer, no proof) means "not green", so the suite runs.
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const JOB = 'test', STEP = 'Run the full suite'; // as named in deploy-pages.yml

// `get(path)` reads a path under the repository's /actions/ API. Returns the job that ran the suite, or ''.
// When `shard` is set (matrix job `test (N)`), either that exact shard or an unsharded `test` job proves it green.
export async function greenSuite(get, sha, shard = '') {
  const accepted = shard ? new Set([`${JOB} (${shard})`, JOB]) : new Set([JOB]);
  const { workflow_runs: runs } = await get(`workflows/deploy-pages.yml/runs?head_sha=${sha}&per_page=100`);
  for (const run of runs) {
    // a pull_request run tests a merge commit under the head's sha, so only these events prove the commit itself
    if (run.head_sha !== sha || !['push', 'workflow_dispatch'].includes(run.event)) continue;
    const { jobs } = await get(`runs/${run.id}/jobs?per_page=100`);
    // the step, not just the job: a job that reused another result is green too, with the step skipped
    const job = jobs.find(j => accepted.has(j.name) && j.conclusion === 'success'
      && j.steps.some(s => s.name === STEP && s.conclusion === 'success'));
    if (job) return job.html_url;
  }
  return '';
}

async function main() {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_TOKEN, GITHUB_OUTPUT, SUITE_SHARD = '' } = process.env;
  const get = async path => {
    const res = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/actions/${path}`,
      { headers: { authorization: `Bearer ${GITHUB_TOKEN}` }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    return res.json();
  };
  let url = '';
  try { url = await greenSuite(get, GITHUB_SHA, SUITE_SHARD); } catch (error) { console.log(`Could not check earlier runs: ${error.message}`); }
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `green=${Boolean(url)}\n`);
  console.log(url ? `${GITHUB_SHA} already passed the full suite: ${url}` : `No green suite for ${GITHUB_SHA}: running it`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
