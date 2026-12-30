# AGENTS.md — Mulassa Tap Tap Dance

A Taiko-style rhythm game (Vite + three.js, no framework) about the Mulassa de Valls (Fira de Santa Úrsula).
Agent docs are in English; **Catalan is the source language for UI copy; released translations use the i18n catalogues** (see `docs/agents/ui.md`).

## Public repository & private docs (`mulassa-docs`)

**This repository (`mguellsegarra/mulassa`) is PUBLIC.** Keep internal iteration artifacts out of it:

- **What goes into the private companion repository `mguellsegarra/mulassa-docs`** (cloned alongside this repo at `../mulassa-docs`):
  - Screenshots, screen recordings, visual review packs, before/after captures, and raw proposal SVGs/PNGs.
  - One-off review pages, A/B design proposals, and figure comparison viewers (never add throwaway review pages under `tools/dev/`).
  - Choreography/music research logs, market research, rollout plans, handoff notes, and review transcripts (`research/`, `docs/jocs/research/`, `*-revisio.md`).
  - Social media campaigns, teasers, and raw source assets for unreleased figures (`tools/social/`, `tools/qa/clips/`, raw score PDFs/zips). Read `../mulassa-docs/AGENTS.md` before designing or capturing any Instagram Reel, Story or cover.
- **What stays in this public repository:** production code, tests, active build/QA tooling, concise technical docs (`docs/`), and reusable skills (`.agents/skills/`).
- **Never commit private or internal metadata** in code comments, docs, or skills:
  - No personal names or verbatim owner feedback quotes ("Marc", "the owner: ..."), no AI model/provider names ("Codex", "Claude", "Opus", "Sonnet", "Gemini"), and no thread/worktree provenance logs.
  - No local filesystem paths (`~/.t3/`, `~/.codex/`, `/Users/...`, `/Volumes/...`), personal machine hostnames, LAN IP addresses, personal accounts, or password-vault names.
  - Write neutral technical comments explaining *why* the code behaves as it does, not *who* asked for it or *which* iteration produced it.

## Read by area

This file holds the rules that apply to every task. Read the page for the area you touch before changing it; they are in `docs/agents/`.

| Area | Page |
| --- | --- |
| Module layout, `src/`, `tools/`, generated files | `docs/agents/structure.md` |
| Layers, dependency directions, conflict hotspots, lanes for parallel agents | `docs/architecture.md` |
| Browser testing, URL params, `?cam`, `?perf`, mock leaderboard | `docs/agents/testing.md` |
| Measuring on the real phones (S10 over adb, iPhone Safari), blocking-cost reviews and their pitfalls | `docs/agents/device-profiling.md` |
| Public pages, SEO, `llms.txt` | `docs/agents/seo.md` |
| Chart, judging, scoring, energy, HUD lane | `docs/agents/gameplay.md` |
| UI conventions, selector, sheets, loading, safe areas | `docs/agents/ui.md` |
| Dances, cameras, crowd, frame pacing, mobile GPUs, DOM blocking costs, GPU context loss and canvas caches | `docs/agents/graphics.md` |
| Music style and audio rules | `docs/agents/audio.md` |
| Mini-games: their pages, the shared base `packages/plassa/src/` (look, keyboard, UI sound, boot) | `docs/jocs/README.md` |

## Implementation quality from the first change

Apply these rules during each coding iteration, before writing new behavior. Do not
plan to grow a monolith now and modularize it in a later cleanup pass.

- Read the relevant existing modules and search for reusable rules, components and
  adapters. Identify the owner of the new behavior, its state and dependency direction.
  A small change needs a quick check, not a separate architecture document.
- Put each new responsibility directly in its owning module (see `docs/agents/structure.md`). Keep
  `main.js` as the composition root. Extract cohesive responsibilities when needed;
  keep small tightly coupled helpers local. Avoid catch-all utilities, pass-through
  wrappers, speculative abstractions and files split merely to satisfy a line count.
- Reuse a stable shared contract rather than copying an existing implementation.
  Preserve intentional differences. Keep state ownership and initialization explicit;
  do not add cycles, hidden side effects or parallel copies of state.
- Check dynamic uses, CSS/DOM hooks, generated entrypoints and the concatenating test
  harness before removing code. Import searches alone cannot establish that code is dead.
- Keep error handling and resource cleanup at their actual owner. Do not add arbitrary
  waits, silent catches, retries or test-only production hooks to hide an unexplained failure.
- Guard `addEventListener` on non-Node `EventTarget`s (`visualViewport`, `AudioContext`, etc.) individually with `try/catch`, and pass `doc.createTextNode(...)` (never raw strings) to `Element.prototype.append` / `prepend` / `before` / `after` / `replaceWith` / `replaceChildren`: some browser extensions proxy these methods assuming every target/argument is a DOM `Node` (`element.nodeName`) and throw synchronously, aborting module evaluation. Keep built chunk/asset names opaque (`vite.config.js`, `tests/build/chunk-names.mjs`) so content blockers cannot match descriptive filenames.
- Shared state goes in `G` only with its owner and readers listed in `state.js`'s header; other cross-module state sits behind a `setX()`.
- No figure-id check outside `src/figures/`: add a trait or a hook (`docs/agents/structure.md`).
- The line cap is met by structure, not by joining statements or moving comments to line tails.
- A new top-level name in an inlined module must be unique repo-wide (`tests/render/load-main.mjs` concatenates them); grep first.
- Validate the affected behavior and existing module constraints. Prove meaningful
  regression tests fail for the intended reason when feasible. Remove task-added
  workarounds for abandoned approaches; preserve unrelated work.

Use these Mulassa-only skills selectively. Read the entrypoint when its task applies;
do not load or execute every audit on every edit. Paths are relative to this checkout.
The canonical copies live in `.agents/skills/`; `.claude/skills/` (`mulassacat-*`, `bestiari-reference-analysis`, `uipolish`) contains
relative links to those same folders. `CLAUDE.md` is a link to this file. Codex and the
Codex desktop app use the repository skill location; T3 agents can load these exact
paths from this table even when a host skill picker has not refreshed. Prefer the
`mulassa-*` guides for this project; keep shared global skills unchanged.
Existing worktrees need these files in their own checkout; do not assume uncommitted
instructions have propagated through Git or copy them into unrelated projects.

| When | Skill entrypoint |
| --- | --- |
| Before adding responsibilities; scoped cleanup, duplication or module structure | `.agents/skills/mulassacat-code-simplifier/SKILL.md` |
| Final confidence review when requested or warranted by the change | `.agents/skills/mulassacat-finalize/SKILL.md` |
| Designing or repairing meaningful tests | `.agents/skills/mulassacat-test-audit/SKILL.md` |
| Frame, audio-clock, loading or render-cost investigation | `.agents/skills/mulassacat-web-performance-diagnosis/SKILL.md` |
| New-version preparation, compatibility, migration review, backups or a requested restore rehearsal | `.agents/skills/mulassacat-release-compatibility/SKILL.md` |
| Changes to trust boundaries, RPC/Auth, quotas or private diagnostics | `.agents/skills/mulassacat-security-boundary-review/SKILL.md` |
| Runtime incidents, async races, WebGL recovery or Sentry diagnosis | `.agents/skills/mulassacat-runtime-incident-diagnosis/SKILL.md` |
| Reference-video choreography analysis and synchronized video/3D/overhead research | `.agents/skills/bestiari-reference-analysis/SKILL.md` |
| Any camera: selector framing, showreel cuts, idle screen, play camera, free play (mouse, pointer lock, touch, shake) | `.agents/skills/mulassacat-camera/SKILL.md` |
| Starting, resuming or auditing a new figure: the phases and which skill owns each | `.agents/skills/mulassacat-nova-figura/SKILL.md` |
| A figure's music: score or recordings to song and chart, arrangement, cuts, intros, wrong notes | `.agents/skills/mulassacat-musica/SKILL.md` |
| A figure's voxel model, carriers and tail; holes, blinks, floating parts, sliding feet | `.agents/skills/mulassacat-voxel/SKILL.md` |
| A figure's colla, the crowd around it and its own festa effects | `.agents/skills/mulassacat-colla-festa/SKILL.md` |
| Selector vector portraits, pixel portraits and pending silhouettes | `.agents/skills/mulassacat-miniatures/SKILL.md` |
| Making an approved figure playable on every screen | `.agents/skills/mulassacat-integracio-figura/SKILL.md` |
| Starting or touching any mini-game: the shared base in `packages/plassa/src/` (a game never copies a base piece; add it to the base) | `.agents/skills/mulassacat-minijoc/SKILL.md` |
| **Any UI change or proposal (mandatory):** centred, equal margins, proportional and equidistant spacing, one card style per role; measured at several viewports | `.agents/skills/uipolish/SKILL.md` |
| UI changes affecting interaction, focus, layout or loading states; before reporting any visual change; the owner's screen recordings | `.agents/skills/mulassacat-validacio-visual/SKILL.md` |
| Proposals, review pages, prototypes and decisions with the owner | `.agents/skills/mulassacat-revisio-amb-marc/SKILL.md` |

These guides do not authorize delegation, production access, publication or Git history
operations. Preserve the existing confirmation and no-messaging rules. Historical thread
results are examples, not proof about today's checkout, device or deployed release.
For documentation-only changes, validate the changed documents and references; game tests,
benchmarks and device sessions are unnecessary unless the task also changes runtime behavior.

## Commands

- `npm run dev` — Vite on port 5178 with `--host` (phones on the LAN).
- `npm run check` — every test, in parallel (`node tests/run.mjs`; `node tests/run.mjs drac` or `db/` runs the matching ones, `--bail` stops at the first failure, `--jobs=N`). The whole suite stops at once when a static check (module graph, i18n, CSS costs, chart) is red; runs filtered by path do not. Leaves out the real-GPU tests and the Drac's exhaustive sweeps, and several can run at once.
- `npm run check:gpu` — only `gl-budget`, `prod-play` and `alloc-budget` (garbage per frame, no per-frame program re-evaluation), which queue on the machine-wide GPU lock behind any capture (agents' checks and captures can run together; captures keep their frame timing). A wait fails after 15 minutes (`CAPTURE_LOCK_WAIT_S`) naming the holder: report it, do not kill another agent's process. Run it after changing rendering, GPU resources, the build or the boot, and before a release. `npm run check:full` runs everything plus the exhaustive sweeps (`build:pages` and the deploy workflow's `test` job use it, so every deployed commit has passed the sweeps; CI has no Playwright, so the GPU tests skip themselves there; anywhere else a missing or broken Playwright fails them with the install command).
- `npm run check` must be green before a change is finished or committed, but after the owner's visual OK when the change has a visible result (see Process); for documentation-only work, validate the affected documents and references. Once approved, run the matching tests, and the whole check once at the end.
- `npm run evals` — runs the recurring-failure eval suite (`tools/evals/run.mjs`) in fresh throwaway clones (`--ref=origin/main` to compare against baseline; `--mode=live --agent-cmd=...` for live runs).
- **Shell, worktree, Python & Playwright pitfalls** (see `docs/agents/testing.md`):
  - Fresh git worktrees have no `node_modules`: run `npm ci` or symlink `node_modules` from the main checkout, and remove the symlink before committing.
  - System `python3` has no `PIL` or `numpy`: use `uv run --with pillow python3 ...` for image inspection/cropping and `uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido ...` for audio/chart scripts.
  - Playwright is not in `package.json` or `/tmp`: load it via `PW_DIR` / `launchBrowser` from `tools/qa/capture-lib.mjs` (`~/.cache/mulassa-playwright`; `pwInstall()` prints the repair command).
  - In `zsh`, always single-quote URLs with `?` (`--url='http://localhost:5178/tap/?mute'`) and glob flags (`--include='*.js'`) to avoid `no matches found`.
- Regenerate music + chart (only when the task is about music/chart):
  `uv run --python 3.11 --with numpy --with scipy --with soundfile --with mido tools/music/build_taiko.py`
- Never hardcode the BPM (it has changed before): the Drac changes tempo phrase by phrase (the Mulassa has run at 152 so far but may change), so read the local grid (`song.beats`, `beatAtTime`/`timeAtBeat`); `song.bpm` is only the opening tempo.
- Release channels (one branch, channels by deploy): `main` is the only long-lived branch. A repository ruleset blocks
  direct pushes, force pushes and deletion on it: changes reach it only through a merged PR (from the `release/X.Y.Z`
  branch; no review required), so a `git push origin main` fails. Every merge into it deploys beta.mulassa.cat on the
  test Supabase (GitHub environment `beta`: its own `VITE_SUPABASE_*`, `SUPABASE_PROJECT_REF`, `SUPABASE_POOLER_HOST`, `SUPABASE_DB_PASSWORD`), a tag `vX.Y.Z` equal to package.json's version
  deploys mulassa.cat (environment `production`); running the workflow by hand on an old tag redeploys it. Each tag is a
  separately confirmed operation. `.github/workflows/deploy-pages.yml` refuses a beta build on the real Supabase.
  Following a deploy (the exact run, the live stamp, beta → production steps): `docs/ops/deploys.md`.
- Audio must stay **bit-identical** unless the task is about music: compare `shasum public/music/*` before/after.

## Sentry

Read-only issue inspection (organization `ondori`, project `mulassa-tap-tap-dance`, EU host) is described in `docs/ops/sentry.md`: where the dedicated read token lives, how to pass it without printing it, and which reads are allowed. Resolving, archiving, commenting or changing rules needs the owner's explicit confirmation.

## Process

- **The owner validates first, tests come after.** For anything with a visible result (UI, model, dance, camera, effect), the order is: edit, look at it yourself, give the owner the captures and URLs, wait for their OK, and only then write the tests and run them with `npm run check`. Before that OK, run no render tests, no other test files and no `npm run check`: a change the owner rejects or adjusts would waste them. Say in that report that the tests have not run yet, and do not call the work finished or commit it until the check is green, even when the owner asks for a commit: run the check first. Changes with nothing to see (logic, data, security, build) keep testing as they work. This order overrides any skill or reference that puts tests earlier.
- **Never go quiet on a wait.** When a background command, a delegated agent, a deploy or a CI run you started finishes, its notification is your cue to act in that same turn: read the result, do the next step you announced (check the deployed `version.json`, hand over the link, run the next check) and report to the owner. Never answer a completion notification with an empty or «no response» turn; the owner should never have to ask «com va?». Follow a deploy or CI run to the end: before ending the turn, start the wait in the background (`gh run watch <id> --exit-status`) and register it with the host's wait tool (T3: `t3_background_wait`); when it finishes, verify the result yourself before reporting. If the next step needs the owner's confirmation, ask for it in that same report.
- **Give the links before you start looking.** With anything visible, as soon as the edit is in and before your own captures, say in the chat where to try it: the LAN URL (`http://<lan-ip>:<port>/…`), never `localhost`, from the server of this worktree, so the owner can try it while you check. Every server link given to the owner is a LAN link. Carry on without waiting for an answer. How: `.agents/skills/mulassacat-validacio-visual/SKILL.md`, «Handing over a link».
- **Blocking cost in ms, before anything is called done.** Every new or changed screen, sheet, transition, interaction,
  CSS rule, DOM structure, SVG or 3D object states what it blocks, measured on the reference Android (Galaxy S10 over adb,
  Chrome DevTools Protocol) before and after: the longest main-thread task and frame of the interaction, and the GPU raster
  when a screen first shows. Budget: no task or frame over 50 ms for an interaction (a tap, a sheet opening, a figure change,
  the UI hiding); a screen's first show says its total. Report the numbers with the device and state; over budget, find the
  owner or ask the owner before shipping it. Nothing is assumed cheap. How, with the tools and the traps met:
  `docs/agents/device-profiling.md`; the owners found so far: `docs/agents/graphics.md` ("DOM blocking costs").
- **First paints and layer changes cost on a phone** (100-400 ms frames on the S10 with no long JavaScript): anything in
  HTML and CSS that first shows after the page cover, or that gains or loses a layer, follows the rules in
  `docs/agents/graphics.md` ("DOM blocking costs") and is measured with `tools/qa/device/android-frames.mjs`. The S10 is
  shared: ask the owner that it is free before a run.
- **A performance complaint: ask where, read the verdict, then measure.** First the exact flow (which screen, playing or
  watching, which phone, Low Power Mode), then the game's own `[quality]` lines with `?perf`, then the device the owner
  holds, not a stand-in that cannot reproduce it. Read `docs/agents/device-profiling.md` ("A performance hunt") and
  `docs/agents/graphics.md` ("iPhones before iOS 18, and first draws") before starting one.
- Every UI change is validated with real screenshots before it is shown to the owner; apply `.agents/skills/uipolish/SKILL.md` (a must, not optional) inside that evaluation loop (measure, look at the capture, fix, repeat). Unit tests alone never prove a layout. Viewports: at least 375×667 and 320×568, plus desktop when it applies; menus and sheets use the whole set: phones 320×568, 375×667, 393×852, 430×932; tablet 1024×768; desktop 1280×800, a wide-short window (1440×700) and a large one (1920×1080). This set overrides the matrix of any generic skill (e.g. a global `uipolish` listing 667×375, 852×393 or 768×1024).
- Orientation (`src/ui/fullscreen.js`): phones are portrait only and tablets landscape only; the other orientation shows the rotate cover («Gira el mòbil…»), so it is never a layout to capture, measure or put in a review or PDF. The one exception is phone free play, which is landscape.
- Small, targeted edits; keep the existing style and comment voice (short "why" comments).
- Add a test for new logic (a new file in the right `tests/<area>/` folder, which `tests/run.mjs` finds, or `check.mjs`), after the owner's OK when the change is visible; keep `npm run check` green.
- Don't commit unless asked.
- A commit holds only that task's changes, never another agent's. `git commit -- <paths>` is not enough: it takes every edit in those files, and another agent may have touched them since you last looked. Right before committing, re-read `git diff` for each path and check the index with `git diff --cached --stat`; if a file mixes work, stage only your hunks (`git apply --cached`) and commit the index. Before any push, check that `git show --stat` matches what the owner confirmed.
- Several agents may edit the same files at once: use targeted edits (no whole-file rewrites), re-read right before editing,
  and stay out of areas another agent owns. Put new code in the module that owns the concern (see `docs/agents/structure.md`) — `main.js` does not grow.

## UI copy punctuation

- **Drop the final full stop from short UI text.** Apply this across the main game, every mini-game, shared UI and
  public-facing pages, in every language. Labels, taglines, card blurbs, hints, captions, toasts and brief status messages
  omit the closing `.` or `。`, even if the text contains more than one sentence. For example, «Atrapa la Mulassa.
  Evita els Dracs.» becomes «Atrapa la Mulassa. Evita els Dracs». Keep punctuation between sentences, abbreviation
  periods, question marks, exclamation marks and ellipses. Use normal punctuation in long explanatory paragraphs,
  help and privacy prose, documentation and SEO text (titles, metadata, JSON-LD and `llms.txt`).
- **Check this before handing off any UI change.** Review new and edited copy and any text newly shown by the change,
  including reused strings, every locale, and matching inline or generated fallbacks. Read the rendered text in
  context when strings are joined so that a period separating sentences stays in place. Apply the same check in
  code review.

## Brand logo

- **Always use the current Baloo 2 MULASSA logo from `src/brand/`** (`mulassa.svg`, `m.svg`, `mulassa-<game>.svg`, generated by `tools/brand/logo.py`) in UI, social media, videos, thumbnails, OG images and store art. Never draw, copy or reuse the retired `Jersey 10` pixel wordmark (even when adapting older social scripts or templates).
