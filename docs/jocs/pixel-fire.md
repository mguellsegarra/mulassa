# Pixel Fire: state and how to resume

Pixel Fire is our diables version of the conveyor puzzle Pixel Flow (Loom Games). The goal is to be as faithful to the
original's rules and look as possible, with our own theme: diables with carretilles instead of pigs, the night square
instead of their stage. It plays Pixel Flow's own levels for now, so we can check that our engine matches theirs; our own
levels come at the end. State as of 7 Dec 2026, branch `wip/pixel-fire` (last commit `83fe6837`).

What Pixel Flow does and how each piece maps onto ours: `docs/jocs/pixel-fire-referencia.md`.

## Where things are

| What | Where |
| --- | --- |
| Branch and worktree | `wip/pixel-fire`, worktree `/Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b` (the folder still has the old name) |
| Page | `jocs/pixel-fire/index.html`; dev only (`DEV_ONLY_GAMES` in `vite.config.js`), so it never reaches a build |
| Code | `src/jocs/games/pixel-fire/` |
| Levels | `tools/dev/pixel-fire/pf-levels/<n>.json` + `index.json` (2,900 Pixel Flow levels converted), made by `tools/dev/pixel-fire/pf-export.mjs`; committed at the owner's request (2248fc3c). Their colours are our correfoc palette, not Pixel Flow's: `fire-palette.mjs` (owner's call, 7 Dec 2026) |
| Tests | `tests/jocs/pixel-fire-{sim,rules,levels,progress}.mjs` |
| Diable sprites | `tools/dev/diable-sprites/` (viewer, rig, bake) and `public/jocs/pixel-fire/sprites/`; another thread owns them |
| Pixel Flow research (outside the repo) | `~/Desktop/Pixel Flow - Inventari i recerca/` (below) |

## The code, by responsibility

- **Rules (pure, no drawing):**
  - `sim.js`: the turn-based model: `lapOf`, `createSim`, `groupFor`, `send`, `step`, which returns events (`shot`, `spent`, `back`, `gone`, `pass`); `stuck`, `replay`, `solve`, `openings`. The game plays on this same model and only draws it, so the solver and the game cannot disagree.
  - `logic.js`: the board: first voxel per lane, targets, burning, big pixels, keys, the surprise reveal.
  - `slabs.js`: ice and wood (`chill`, `smash`).
  - `pipes.js`: pixel pipes refilling burnt cells.
  - `playout.js`: the solver's tap choices (`reach`, `taps`, `byReach`, `parker`, `POLICIES`), with a seeded tie-break.
- **Drawing:**
  - `game.js` (≤300 lines): composition and the frame loop.
  - `actors.js`: diables in queues, on the belt and waiting.
  - `shots.js`: the shots.
  - `blocks.js`: the board's blocks.
  - `hazards.js` + `hazardArt.js`: big pixels, keys and padlocks, gates, snakes, pipes, hammers and frozen diables.
  - `eggs.js`: egg cracks.
  - `slabsView.js`: ice and wood.
  - `mouths.js`: the pig pipe, our «boca de l'infern».
  - `counter.js`: the belt counter.
  - `waitSlots.js`: the waiting slots and the danger glow.
  - `levelTitle.js`: level title and the hard tag.
  - `intro.js`: the new-mechanic card.
  - `night.js`, `paving.js`, `stage.js`, `track.js`, `sprite.js`, `particles.js`: the night look and the rest of the scene.
- **Shell:**
  - `main.js`: Plassa home.
  - `progress.js`: saved level.
  - `levels.js`: loads `pf-levels`.
  - `locales/ca.json`: the copy, written by Codex.

URL parameters (dev):
- `?pf=<n>`: start the list at Pixel Flow level n.
- `?l=<n>`: straight into level n (0-based index in the playable list), with no «Toca per jugar» and no level path; progress is not saved.
- `?solve`: the solver plays the level, for your own captures only.
- `?mute`: no sound.
- `?skipTap`: skips «Toca per jugar».
- `?fons`: only the background.
- `?visor`: block viewer.

Links for the owner to try (owner's rule, 7 Dec 2026): always `?l=<n>` on the level that shows the change, never with
`?solve`, and next to it the Mulassa Games app link with that URL percent-encoded:
`http://<lan-ip>:5233/jocs/pixel-fire/?l=4` and `mulassa://joc?url=http%3A%2F%2F<lan-ip>%3A5233%2Fjocs%2Fpixel-fire%2F%3Fl%3D4`.

Example for a capture: `http://<lan-ip>:5233/jocs/pixel-fire/?mute&pf=230&solve`. Serve with `npx vite --host 0.0.0.0 --port 5233 --strictPort`
from the worktree.

## Done

- **Engine like Pixel Flow:**
  - belt of 5, 5 waiting slots;
  - each shot goes to the first block of its colour in the lane;
  - you lose when a diable comes back and the waiting slots are full, and also, early, when nothing can fire any more («No et queden jugades»);
  - a move log, `replay`, and a level path with saved progress.
- **Mechanics** (first Pixel Flow level in brackets):
  - hooded diable (8);
  - linked diables (14);
  - big and hard pixels (30);
  - lock and key (40);
  - gate (55);
  - pixel pipe (70);
  - surprise pixel (85);
  - snake (100);
  - egg boxes (140);
  - pig pipe (171);
  - ice over blocks (200);
  - wood and hammers (230);
  - frozen diable (290).
- **Coverage:**
  - 832 of the 2,900 levels are playable (`index.json`, `missing` empty);
  - 351 of them are levels ≤400, and the solver wins all 351 with every `replay` winning too;
  - the first unplayable level is 120 (stone walls).
- **Rules confirmed against the reference** (videos, see the reference page):
  - Wood has one counter; each hammer strike takes 1 and the wood breaks whole at 0. A hammer strikes on its own when it reaches the head of its queue.
  - Eggs show no number: damage shows as cracks in 4 stages.
- **Rules inferred, which the solver needs to win every level:**
  - A diable that comes back with shots left, but with nothing of its colour on the board, leaves (`gone`) and takes no slot.
  - A key opens the lock nearest the front of any queue; on a tie, the leftmost queue's (264, 303 and 341 were impossible otherwise).
  - Linked diables board together.
  - For the other inferred readings (gate steps, pipe refill order, surprise reveal), see the comments in `sim.js` and `logic.js`.
- **Look like the original, approved by the owner on 7 Dec 2026:**
  - big counters (40-60 % of the object's height);
  - queues keep their colour, and only the number fades behind the head;
  - the locked diable is a large gold padlock (gold shackle); the key is a gold sprite that grows 2× as it flies;
  - wood is nailed planks with a big counter; the hammer replaces the diable (silver head, orange handle);
  - egg cracks.
- **UI:**
  - new-mechanic card (`intro.js`);
  - hard/very hard tag on the level title;
  - danger glow on the waiting slots;
  - «Nivells» hidden on the «Toca per jugar» screen;
  - all the copy rewritten by Codex.

## Not done

1. **Look of the other mechanics**, phases 4+. The owner paused this on 7 Dec 2026, «fins que avancem amb la resta del joc». Each difference, with a proposal and the file to touch, is in the comparison page (M1-M13) and summarised in the reference page:
   - ice;
   - frozen diable;
   - snake;
   - gate;
   - pixel pipe;
   - pig pipe;
   - surprise pixel;
   - hooded diable;
   - link bar.
2. **Mechanics not in the engine** (`missing` in `index.json`, first level and number of levels): walls 120 (274), colour doors 350 (195), biscuits 400 (87), split objects 500, UFOs 600, pumpkins 700, chains 801, curtains 901, cages 1001, multi-snakes 1101, bean boxes 1201, totems 1301, music toys 1401, crossbows 1501, accordions 1601, coloured cages 1701, slot cages 1801, matryoshkas 1901, astronauts and spaceships 2001, conveyor doors 2201, mixers 2401, loop diables 2601 and fireworks 2801. Next in line: walls (120) and colour doors (350), the only ones before 400.
3. **Animations in the comparison doc's list that are not built** (the order proposed there):
   - tap response with haptics;
   - embers on burning a block;
   - win with acceleration;
   - cascade entry;
   - counter punch;
   - burst on a colour's last block.
4. **Our own levels**, the last step: original drawings (Valls, the festa), queues by hand, ammo in packs of 10. The solver says whether a level poses a real decision. The Pixel Flow levels must be replaced before any public release.
5. **Loose ends:**
   - `hazards.js` calls `a.sp.lift?.()` until the sprite thread commits its `sprite.js`; then it becomes a plain call.
   - The console warns `shots ≠ blocks per colour pf40 {0: -100}`. It is known and has not been looked at.
   - The solver is slow on some levels (358 ≈ 29 s), and an `unknown` result never proves a level is impossible.
   - Never measured on a phone.

## Resources outside the repo

- **`~/Desktop/Pixel Flow - Inventari i recerca/`:**
  - `HANDOFF.md`, `LLEGEIX-ME.md`;
  - `web/`: the inventory page with all 2,900 levels, served with `python3 -m http.server 5293 --bind 0.0.0.0 --directory web`;
  - `dades-origen/`: decoded JSON and the APK's level files;
  - `eines/`: the `parse` / `enrich` / `board` / `pack` / `meta` scripts;
  - `recerca/`:
    - `mechanics.md`, `board.md` / `board.json` and `materials.json` (palette ids 0-33);
    - `neon-research.md` (web research with YouTube timestamps);
    - captures.
  - `conveyor-puzzle-gdd-i-handoff.md`: the Conveyor Puzzle GDD and implementation handoff the owner pasted, verbatim. It is kept out of this public repo because it is a reverse engineering of the commercial game.
- To rebuild the levels: unzip `dades-origen/nivells-principals-json.zip`, then `node tools/dev/pixel-fire/pf-export.mjs <raw dir> "<…>/recerca/materials.json"`.
- Then `node tools/dev/pixel-fire/pf-unlocks.mjs` rewrites `pf-levels/unlocks.json` (the level that first brings each mechanic), which the level path (`levelPath.js`, between the home and a level) shows as medallions.
- **Owner's pages on claude.ai:**
  - Theme translation and plan, «Pixel Fire vs Pixel Flow: què aprofitem»: https://claude.ai/artifact/PYYx954adpPMVuVhfNUrMW
  - Mechanic-by-mechanic look comparison, original vs ours (M1-M13): https://claude.ai/artifact/TRQFVDUQwLUgyzrCH9yvav
  - Pixel Flow level inventory: https://claude.ai/artifact/EXkvRu161AqvXLQuwX6T8E. It does not have the exact drawings; the local `web/` does.
- **T3 threads:**
  - «Conveyor Puzzle to Diable Gameplay» (this work);
  - «Pixel Flow Pixel-Level Accuracy» (`f9017ed2-74e5-4c58-a2e8-2f129d230fbb`, the inventory);
  - the diable sprite thread.

## Resuming

1. Read this page and the reference page. Then check `git log wip/pixel-fire` and `git status` in the worktree: the sprite thread leaves uncommitted work there (`sprite.js`, `paving.js`, sprites), so never commit it with yours.
2. Run `node tests/run.mjs jocs` (the Pixel Fire tests are in it).
3. **A rule change:**
   - Edit `sim.js` / `logic.js` only; the drawing follows.
   - Run the solver sweep: `solve()` with its defaults must still win every playable level ≤400, and every `replay` must win. Before any change, a level the solver fails points to the rule, or to the solver's search.
   - Prove a rule against a reference video before changing it.
4. **A look change:** follow the comparison page's table for that mechanic; capture original next to ours at 393×852 with `?solve`, and show it to the owner before writing tests.
5. Player-facing text is always written by Codex (`locales/ca.json`).
