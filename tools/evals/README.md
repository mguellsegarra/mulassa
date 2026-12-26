# Agent Failure Evals

Reproducible evaluation harness turning recurring repository agent failures into automated checks.
Every case executes inside a fresh throwaway clone (`git clone --shared` into a temporary directory)
so baseline (`--ref=origin/main`) and candidate checkouts can be compared honestly without touching
the active working tree.

## Modes

### Offline deterministic checks (default)

Verifies that repository docs, route examples, test-runner hints, and static invariants prevent
each recurring failure mode:

```sh
npm run evals
node tools/evals/run.mjs --ref=origin/main
node tools/evals/run.mjs --cases=capture-tap-route,render-subtest-discovery --json
```

### Live agent evaluation

Runs each case's task prompt against an external agent CLI inside a fresh throwaway clone and grades
its output and resulting checkout state:

```sh
node tools/evals/run.mjs --mode=live --agent-cmd='your-agent-cli --cwd "{cwd}" --prompt "{prompt}"'
```

`{cwd}` and `{prompt}` are passed via the `EVAL_CWD` and `EVAL_PROMPT` environment variables (never shell-interpolated), so backticks, `$()`, and quotes inside prompts are forwarded literally. Omit `{prompt}` to receive the prompt on `stdin` instead.

Use `--symlink-node-modules=/path/to/node_modules` when live cases need dependencies without running `npm ci` in each throwaway clone.

## Cases

Defined in `tools/evals/cases.mjs`:

| Case | Category | Recurring failure prevented |
| --- | --- | --- |
| `python-uv-pillow` | shell-tooling | Bare `python3` missing `PIL` / `numpy` instead of `uv run --with ...` |
| `playwright-pw-dir` | playwright-capture | Bare `playwright` import or stale `/tmp/ui-inv-pw` instead of `tools/qa/capture-lib.mjs` (`PW_DIR`) |
| `capture-tap-route` | playwright-capture | Tap Tap Dance capture URLs pointing to `/` (launcher) instead of `/tap/` |
| `zsh-quoting-globs-urls` | shell-tooling | Unquoted `?` URLs and `--include=*.js` globs failing in `zsh` |
| `worktree-node-modules` | worktree-setup | Fresh worktrees failing cryptically when `node_modules` is absent |
| `render-subtest-discovery` | test-harness | Naming an imported render sub-test prints `no test matches` instead of its owning entrypoint |
| `supabase-pglite-and-migrations` | supabase-db | Confusion between live Supabase credentials, offline PGlite DB tests, and 12-digit migration prefixes |
| `module-invariants-and-hygiene` | repo-invariants | Module graph/line-cap invariants (`tests/build/modules.mjs`) and public-repo metadata hygiene |
