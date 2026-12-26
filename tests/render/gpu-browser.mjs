// The browser of the GPU tests. With no working Playwright or Chromium they fail with the install command: a skip counts as a
// pass, so `check:gpu` would be green with nothing tested. Only the deploy workflow's full run may skip (CI has no Playwright).
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, PW_DIR, pwInstall } from '../../tools/qa/capture-lib.mjs';

const unavailable = (label, what, err) => {
  const why = `${what}: ${String(err.message).split('\n')[0]}`;
  if (process.env.GITHUB_ACTIONS === 'true' && process.env.CHECK_FULL === '1') { console.log(`${label}: skipped (${why})`); process.exit(0); }
  console.error(`${label}: NOT TESTED (${why})\nInstall Playwright and its Chromium with:\n  ${pwInstall()}`);
  process.exit(1);
};

// Real GPU (Metal) by default, as the captures; `soft`, or no Chrome, falls back to software GL.
export async function openGpuBrowser(label, { soft: onlySoft = false } = {}) {
  let chromium;
  try { ({ chromium } = await import(pathToFileURL(join(PW_DIR, 'node_modules/playwright/index.mjs')).href)); }
  catch (err) { unavailable(label, `no working Playwright at ${PW_DIR}`, err); }
  for (const soft of onlySoft ? [true] : [false, true]) {
    try { return { browser: await launchBrowser(chromium, { soft }), soft }; }
    catch (err) { if (err.code === 'GPU_LOCK_BUSY') throw err; if (soft) unavailable(label, 'no Chromium', err); }
  }
}
