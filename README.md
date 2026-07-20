# King's Pass — a Hollow Knight clone

A playable recreation of **King's Pass**, the opening area of *Hollow Knight*, built
from scratch in TypeScript on Phaser 3. The level geometry is not hand-drawn: it was
extracted from the original game's own collision data and rasterised onto a tile grid,
so the room shapes, drops and ledges follow the real thing.

Everything you see is generated — sprites, tiles and backdrops are drawn by a Python
script at build time, and the music is synthesised in the browser with Tone.js. There
are no imported art or audio assets.

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
```

Other scripts:

```bash
npm run build    # production bundle
npm test         # unit tests for the pure game logic
```

## Controls

| Key | Action |
| --- | --- |
| Arrows | Move |
| `Z` | Jump — hold for height |
| `X` | Strike |
| `Down` + `X` in the air | Pogo off enemies and spikes |
| `Up` + `X` | Strike upwards |
| `A` (hold) | Focus: spend SOUL to heal a mask |
| `Esc` | Pause |
| `C` | Controls (while paused) |
| `M` | Mute |
| `R` | Restart the level (while paused) |

## What is in the level

- **Combat** — nail strikes in four directions, pogo bouncing, recoil, i-frames.
- **SOUL and Focus** — strikes gather SOUL; holding `A` on the ground spends 33 SOUL
  to heal a mask, with the original's 1.141 s / 0.891 s cast timings.
- **Lifeblood** — a cocoon high in one chamber bursts into Lifeseeds. Killing one
  grants a temporary blue mask that stacks past the maximum, is spent before real
  masks, and can never be healed back.
- **Shade** — dying leaves your geo behind in a Shade at the spot of death. Hunt it
  down to get the geo back.
- **Hazards** — falling stalactites, collapsing floors, a floor held up by a wooden
  strut, spikes with instant respawn.
- **Breakables** — stone walls, a huge ten-hit gate at the exit, geo caches inside
  dead husks.
- **Charm** — Fury of the Fallen sharpens the nail, and embers light in the Knight's
  eyes once it is taken.

## How the level was made

```
reference/extracted/tutorial01_colliders.json   colliders pulled from the original
        │                                       game files with UnityPy (not in this
        │                                       repo — it is Team Cherry's data)
        ▼
tools/extract_level.py                          rasterise to a 211×88 tile grid
        ▼
tools/level.txt                                 the level as ASCII, one char per tile
        ▼
tools/build_tilemap.py                          emit a Tiled-format JSON tilemap
        ▼
assets/tilemaps/kings-pass.json
```

Edit `tools/level.txt` and re-run `python3 tools/build_tilemap.py` to change the map.
Each character is a tile or an object marker: `#` rock, `^` spikes, `P` spawn,
`E` exit, `C` crawlid, `V` vengefly, `S` stalactite, `D` collapsing floor,
`F` beam-held floor, `K` the strut, `B` breakable wall, `W` the exit gate,
`b` thin wall, `G` geo cache, `L` lifeblood cocoon, `A` charm.

The extracted collider dump is not committed — it is derived from the original game's
files. `tools/level.txt` and the built tilemap are, so the level runs out of the box;
only re-extraction needs the dump.

Sprites live in the same pipeline: `python3 tools/generate_sprites.py` redraws
everything in `assets/sprites/`.

## Credit

*Hollow Knight* is made by Team Cherry. This is an unaffiliated study project that
recreates one room of it; no art, audio or code from the original game is included.

## Layout

```
src/
  scenes/      boot (asset loading), game (the level), ui (HUD and overlays)
  entities/    player, nail hitbox, enemies, hazards, breakables, pickups
  logic/       pure functions and state — the parts covered by unit tests
  level/       tilemap loading
  audio/       Tone.js synthesis
tools/         level and sprite generation (Python)
```

## Notes on feel

The game renders at a logical 432×243 and supersamples the canvas ×4, so motion
quantises to quarter-pixels — without this, falling visibly judders. Arcade physics
runs unfixed-step so it updates every rendered frame, which matters on 120 Hz
displays. Neither is cosmetic: both were traced back from real judder and measured.
