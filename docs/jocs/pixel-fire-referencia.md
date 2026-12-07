# Pixel Fire: what the reference puzzle does and how it maps onto ours

A digest of the material studied on 6-7 Dec 2026:
- the «Conveyor Puzzle» game design document and implementation handoff (from a reverse engineering of the reference puzzle's APK, version 0.39.2);
- the level inventory and mechanics research from the inventory thread (`f9017ed2-74e5-4c58-a2e8-2f129d230fbb`);
- reference videos.

The full texts are outside the repo; `docs/jocs/pixel-fire.md` lists where. The current state of our game is on that page too.

## Rule of thumb

We take the mechanics, not the content or the business. We do not take:
- their drawings, queues, names, art or sounds;
- lives, coins, purchases, ads, battle pass or teams: Mulassa Games has no economy, and minors play it;
- prices that rise after each failure;
- their Unity architecture (events, injected conditions, DOTween).

What is worth having from that architecture is already in `sim.js`: a pure simulator, a deterministic move log and a replay.

## The core loop (confirmed in their code)

1. **Queues of shooters:** a level has 2-5 queues of shooters `{id, ammo, material}`. Ammo comes in packs of 10, 20, 30, 40 or 50; 20 is the most common, then 10 and 40.
2. **Launching:** the player taps the head of a queue, or a shooter in a waiting slot. It rides a belt round the board. At most `ConveyorLimit` = 5 are on the belt; 6 only in level 2314.
3. **Shooting:** each shooter fires at the first solid cube of its colour in the lane it passes, one ammo per shot. Targets are reserved, so two shooters never spend shots on the same dying cube.
4. **Ammo:**
   - A shooter whose ammo runs out leaves.
   - One that finishes the lap with ammo left goes to one of `SlotCount` = 5 waiting slots, in every level.
   - If no slot is free, the level is lost (`OutOfSpace`).
5. **Winning:** you win when no shooters are left; ammo per colour is exactly that colour's cubes.
6. **Losing:**
   - Besides `OutOfSpace`, a deadlock check fails the level when no shooter can hit anything.
   - Each fail reason opens a paid rescue offer (we skip that).
   - Time limits exist in the data, but no level uses them.
7. **Merged shooter:** burning charges a bar. When it is full, the shooters in the slots merge and fire a burst. It is in the code, but we have never seen it in play, so check it in a video before copying.

## Levels

- **Data:** each level is gzip+base64 JSON with `Difficulty`, `SlotCount`, `ConveyorLimit`, `QueueGroup.shooterQueues` and `PixelImageData`:
  - `pixels{x, y, material, areaX, areaY}` + `pixelHealths`;
  - one list per board obstacle.
  - **Pitfall:** `y = 0` is the bottom row, and a big pixel's `(x, y)` is its smallest corner. `pf-export.mjs` flips the rows.
- **Difficulty rhythm** (from level 101): levels ending in 0 are Very Hard, in 5 or 9 Hard, in 3 or 7 Medium, the rest Easy. Real difficulty comes from the queue order and the mechanics, not from the label.
- **Curve** (medians):
  - levels 1-10: 400 cubes, 3 colours, 14 shooters;
  - levels 11-50: 625 cubes, 6 colours, 26 shooters;
  - levels 101-200: 700 cubes, 41 shooters;
  - levels 201-500: about 1,000 cubes, 63 shooters.
  - Boards range from 16×15 to 36×44.
- **Pacing:** a new mechanic every 10-40 levels early on (8, 14, 30, 40, 55, 70, 85, 100…), each with its own intro level and card. From level 801, one new mechanic every 100 levels; from 2001, every 200.

## Theme translation and our rules

The names are working names; player copy is Codex's. «Rule in our engine» is what `sim.js` does. **(i)** marks an inference the data does not state; **(v)** marks a rule confirmed in a reference video.

| Reference puzzle (first level) | Pixel Fire | Rule in our engine | Built |
| --- | --- | --- | --- |
| Pig shooter with ammo | Diable with carretilles | Shoots the first block of its colour in each lane | yes |
| Belt round the drawing | The square's rotllana | One lap, at most 5 diables at once | yes |
| 5 waiting slots | 5 waiting places | Back with shots → waits; no room → lose. Back with shots but nothing of its colour left → leaves **(i)** | yes |
| Surprise pig (8) | Hooded diable | Colour and count hidden until it reaches the head of its queue | yes |
| Connected pig (14) | Linked pair | Members board together **(i)** | yes |
| Big/hard pixels (30) | Big block | One block over w×h cells taking `hp` hits; no health entry = 1 | yes |
| Locks and keys (40) | Padlocked diable + key | A key frees when its cell has a clear path out; it opens the lock nearest the front of any queue, leftmost on a tie **(i)** | yes |
| Gate (55) | Gate | Covers cells; diables of its colour push it back step by step **(i)** | yes |
| Pixel pipe (70) | Polvorí | Refills burnt cells from its stock, nearest pipe first **(i)** | yes |
| Surprise pixel (85) | «?» block | Hidden until a straight empty run reaches the edge (look only) **(i)** | yes |
| Snake (100) | Snake / dragon's tail | Path from the nest, pulled back like a gate; ammo = pixels + count **(i)** | yes |
| Walls (120) | Stone wall | — | no |
| Egg boxes (140) | Egg boxes | Each egg is a big pixel with its own hp; no number, cracks in 4 stages **(v)** | yes |
| Pig pipe (171) | Boca de l'infern | A mouth in the queue that lets diables out one by one, in data order **(v)** | yes |
| Ice blocks (200) | Ice over blocks | Covers cells until enough shots melt it | yes |
| Wood and hammers (230) | Planks and hammer | A hammer strikes on reaching the head of its queue; one hp per strike; breaks whole at 0 **(v)** | yes |
| Frozen pig (290) | Frozen diable | Cannot be sent until N other diables have emptied | yes |
| Shackles (801) | Chained diables | Freed when all of them reach the front | no |
| Bull totem (1301) | A figure blocking a queue | Blocks until N diables leave | no |
| Music toy (1401) | Tabalers and drums | The mallet of a colour breaks the note of that colour | no |
| Slot cage (1801) | Closed waiting place | Opens after N blocks of its colour | no |
| Astro pig (2001) | Castle-of-fire diable | Empty, it lights a rocket that uncovers blocks | no |
| Conveyor wall (2201) | Street door on the rotllana | Only its colour passes | no |
| Octopig (2601) | Diable that never stops | Laps until empty, never waits | no |
| Merged shooter | Carretillada | A bar charged by burning; when full, a joint burst | no |

## Look: original vs ours

The look comparison page (link in `pixel-fire.md`) has a capture of every mechanic, original next to ours, with a table of differences and the file to change.

**Done:**
- counters at 40-60 % of the object's height;
- queues keep their colour;
- padlock and key;
- wood and hammers;
- egg cracks.

**What is left, in short:**
- **Hooded (8):** light lavender with swirls and a white rim (now near-black `#3b2a4d`). The «?» is big and white with a dark outline, and never fades.
- **Link (14):** a thin two-colour bar at chest height that can run diagonally. The pair rides the belt touching, bar visible.
- **Big pixel (30):** no fuse or ember.
- **Gate (55):** a thin striped colour/white bar with round ends, a cap with two slots at the nest, no counter, pure colour.
- **Pixel pipe (70):** the body in the colour it pours, a square spout, and a big counter. The new block slides out of the spout.
- **Surprise pixel (85):** light lavender-grey background (~`#a3a8dc`) and a white «?» filling ~75 % of the cell.
- **Snake (100):** a continuous rounded scaly tube with a head with eyes and a nest box outside the board. No counter. It retracts along its path.
- **Pig pipe (171):** a glossy vertical lavender-blue capsule over the lower half of the diable, with a big counter in its middle.
- **Ice (200):** one opaque cracked cyan slab (~`#5fd8ff`, opacity 0.9) hiding the blocks, a counter about a third of the slab, chips on each hit and hundreds of shards on breaking.
- **Frozen (290):** an ice silhouette of the diable hiding its colour and count, a light-blue countdown in the middle, big shards on breaking.

## Reference videos

| Level | Video |
| --- | --- |
| Most mechanics | The CherieGaming channel at 720p |
| 140, eggs | https://www.youtube.com/watch?v=j3F5Bw7Jh0I (MasKaeG); also `ngBx36Jp0qE` |
| 230, wood | `bw2YgoG6YK4` (`P_8YYaHlnn4` is too low-resolution) |
| 262, wood + pipes | `YoUBw6vapzw`. The player keeps 6 magenta diables alive: 3 waiting, 3 lapping |

Video numbering can differ from the bundled data (versions, A/B funnels); match the drawing before trusting it.

## The solver

`solve(level, { budget = 5000, start, beams = [20, 100], parks = 200 })` works in three stages:
1. a depth-first search;
2. 200 `parker` playouts, which keep diables alive by parking them on the belt and re-sending the waiting ones;
3. beam searches.

Over the 351 playable levels ≤400 it wins them all, in about 220 s of wall time with 4 in parallel. A level that stays `unknown` is not proof that it is impossible: in this work every one turned out to be a wrong rule (lock order) or a search limit (262, 169).
