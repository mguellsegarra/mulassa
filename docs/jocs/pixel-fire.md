# Pixel Fire: state and how to resume

Pixel Fire is our diables version of a conveyor puzzle, the reference puzzle. The goal is to be as faithful to the
original's rules and look as possible, with our own theme: diables with carretilles instead of pigs, the night square
instead of their stage. It plays the reference puzzle's own levels for now, so we can check that our engine matches theirs; our own
levels come at the end. State as of 7 Dec 2026, branch `wip/pixel-fire` (last commit `83fe6837`).

What the reference puzzle does and how each piece maps onto ours: `docs/jocs/pixel-fire-referencia.md`.

## Where things are

| What | Where |
| --- | --- |
| Branch and worktree | `wip/pixel-fire`, worktree `/Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b` (the folder still has the old name) |
| Page | `jocs/pixel-fire/index.html`; dev only (`DEV_ONLY_GAMES` in `vite.config.js`), so it never reaches a build |
| Code | `src/jocs/games/pixel-fire/` |
| Levels | `tools/dev/pixel-fire/pf-levels/<n>.json` + `index.json` (2,900 reference levels converted), made by `tools/dev/pixel-fire/pf-export.mjs`; committed at the owner's request (2248fc3c). Their colours are our correfoc palette, not the reference's: `fire-palette.mjs` (owner's call, 7 Dec 2026) |
| Tests | `tests/jocs/pixel-fire-{sim,rules,levels,progress}.mjs` |
| Diable art | `tools/dev/diable-sprites/` (viewer, pieces, bake) and `public/jocs/pixel-fire/sprites/` (`parts.webp`, `parts_m.webp`, `parts.json`) |
| Reference research (outside the repo) | `~/Desktop/*Inventari i recerca/` (below) |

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
  - `braser.js`: the braser at the belt's entrance, whose flame lights each maça as it gets on (owner's pick, 7 Dec 2026, replacing the encenedor). It is a horned iron cauldron with a four-frame flame («B-nb2 Calder de banyes»), baked by `tools/dev/pixel-fire-entrada/braser.py` from `tools/dev/pixel-fire-props/nb/nb-braser-2-*.png`. The owner placed it and the belt counter, which sits on its belly, with a drag tool on real captures (7 Dec 2026); diables draw in front of it.
  - `shots.js`: the shots; `spark.js`: each one drawn as a thrown carretilla (owner's pick of 12 proposals, 7 Dec 2026), from the maça's tip to the block; on the block only a few embers, so the block's own pop stays in view (owner, 7 Dec 2026).
  - `blocks.js`: the board's blocks.
  - `hazards.js` + `hazardArt.js`: big pixels, keys and padlocks, gates, snakes, pipes, hammers and frozen diables.
  - `eggs.js`: the egg boxes drawn as firecracker boxes.
  - `hazardImg.js` (the mechanics' art, from `tools/dev/pixel-fire-props/mecaniques/to-webp.py`), `snakeView.js` (the dragon's tail), `pipesView.js` (powder stores).
  - `slabsView.js`: ice and wood.
  - `mouths.js`: the pig pipe, our «boca de l'infern».
  - `counter.js`: the belt counter, on the braser's belly.
  - The drawing sits 1.5 rows lower than the belt's middle (`BOARD_DZ` in `blocks.js`): seen at 45° the blocks' height lifts it, and the owner wanted it centred.
    (owner, 7 Dec 2026); movement only, on their own tempo (`DRUM_BPM`); art: `tools/dev/pixel-fire-baix/build.py`.
  - `waitSlots.js`: the waiting slots and the danger glow.
  - `levelTitle.js`: level title and the hard tag.
  - `intro.js`: the new-mechanic card.
  - `night.js`, `paving.js`, `stage.js`, `track.js`, `particles.js`: the night look and the rest of the scene.
    The ground on every screen is an indigo felt with no fires and no setts, and a marked vignette (owner's pick of twelve
    smooth grounds, 8 Dec 2026: tiles fought with the blocks). The belt is «pedra lila» (`paving.js`) and the slots dark
    rounded squares with no frame (`waitSlots.js`). The board adds a soft shadow along the belt:
    `fireFloorGlsl.js`'s `BELT` define, set only by `night.js`.
  - In the app the status bar is hidden, so on a notch or Dynamic Island phone the pause and music buttons sit beside it
    and the level's number just under it (`style.css`'s `#hud`, from `--sat`); with no such strip they stay as on the web.
  - The diable, a 2D cut-out rig bent live every frame (no flipbook): `diableRig.js` (the maths, shared with the viewer),
    `diableAnim.js` (the clips, pre-sampled at 120 Hz), `sprite.js` (one mesh and one draw call each). `stage.js`'s
    `DIABLE` is its size. The live drawing is the kawaii «C1» girl (owner's pick, 8 Dec 2026): its parts are
    `tools/dev/diable-sprites/pieces-c1/`, built by `redisseny/kawaii-c1/build.py` (`uv run build.py`). The suit that
    takes the level's colour, mittens included, is each part's `mask/<name>.png`, not a colour rule. The levels' black
    (`#2a1d18`) is worn as a charcoal (`sprite.js`'s `SUIT`, owner, 8 Dec 2026); the blocks stay black. `pieces-a2/` is the
    previous drawing, kept for the viewer's comparison (`index.html#peces=c1`) and read by `build.py`. `pieces.json`
    gives the horns' roots. The ammo count sits under the feet (`actors.js`, owner's pick, 7 Dec 2026), 1.5× its first
    size (`stage.js`'s `count`). After a change to the pieces, repack them and the viewer's atlas with
    `node tools/dev/diable-sprites/tools/bake.mjs <dev server url> <playwright module> a`.
    Nothing per point may allocate: points go through `pt` (a `Float64Array`), not arguments or `Math.hypot`.
  - `perf.js`: `?perf`.
- **Shell:**
  - `main.js`: Plassa home.
  - `progress.js`: saved level.
  - `levels.js`: loads `pf-levels`.
  - `locales/ca.json`: the copy, written by Codex.

URL parameters (dev):
- `?l=<n>`: straight into level n (0-based index in the playable list), with no «Toca per jugar» and no level path; progress is not saved. Without it, the game opens on the furthest level reached on this device.
- `?solve`: the solver plays the level, for your own captures only.
- `?mute`: no sound.
- `?skipTap`: skips «Toca per jugar».
- `?fons`: only the background.
- `?visor`: block viewer.
- `?perf`: fps, worst frame, rig and render ms, diables and draw calls (`?perf=sync` also waits for the GPU).
- `?mida=<n>`: the diable's size (`0.08` by default).
- `?xifra=<n>`: the ammo count's size on a diable (`1.5` by default).

Links for the owner to try (owner's rule, 7 Dec 2026): always `?l=<n>` on the level that shows the change, never with
`?solve`, and next to it the link that opens it in the Mulassa Games app, an http page so it is clickable in T3 and
Safari (`tools/dev/app.html` jumps to `mulassa://joc?url=…`):
`http://<lan-ip>:5233/jocs/pixel-fire/?l=4` and `http://<lan-ip>:5233/tools/dev/app.html#pixel-fire&l=4` (no «?»: T3 cuts there).

Example for a capture: `http://<lan-ip>:5233/jocs/pixel-fire/?mute&l=230&solve`. Serve with `npx vite --host 0.0.0.0 --port 5233 --strictPort`
from the worktree.

## Done

- **Engine like the reference:**
  - belt of 5, 5 waiting slots;
  - each shot goes to the first block of its colour in the lane;
  - you lose when a diable comes back and the waiting slots are full, and also, early, when nothing can fire any more («No et queden jugades»);
  - a move log, `replay`, and a level path with saved progress.
- **Mechanics** (first reference level in brackets):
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
4. **Our own levels**, the last step: original drawings (Valls, the festa), queues by hand, ammo in packs of 10. The solver says whether a level poses a real decision. The reference levels must be replaced before any public release.
5. **Loose ends:**
   - `hazards.js` calls `a.sp.lift?.()` until the sprite thread commits its `sprite.js`; then it becomes a plain call.
   - The console warns `shots ≠ blocks per colour pf40 {0: -100}`. It is known and has not been looked at.
   - The solver is slow on some levels (358 ≈ 29 s), and an `unknown` result never proves a level is impossible.
   - Never measured on a phone.

## Resources outside the repo

- **`~/Desktop/*Inventari i recerca/`:**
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
  - Theme translation and plan: https://claude.ai/artifact/PYYx954adpPMVuVhfNUrMW
  - Mechanic-by-mechanic look comparison, original vs ours (M1-M13): https://claude.ai/artifact/TRQFVDUQwLUgyzrCH9yvav
  - Reference level inventory: https://claude.ai/artifact/EXkvRu161AqvXLQuwX6T8E. It does not have the exact drawings; the local `web/` does.
- **T3 threads:**
  - «Conveyor Puzzle to Diable Gameplay» (this work);
  - the inventory thread (`f9017ed2-74e5-4c58-a2e8-2f129d230fbb`);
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
