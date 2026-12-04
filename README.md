# Starlight Expedition
[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/jolly-heron-77-5419/starlight-expedition/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/jolly-heron-77-5419/starlight-expedition/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete original space exploration game for the make.fun
**best-space-exploration-game-20261204-1200** bounty. Fly the survey ship
SS Lumen across a 4200×3000 star map, scan nine uncharted worlds, harvest
their resources, and mind your fuel and the five-minute mission clock.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network request is made; everything is static
files under `game/`.

- **WASD / arrow keys** — thrust (the ship has real inertia and drift)
- **Click a planet** — set the autopilot to fly there; **click anywhere** — set a waypoint
- **E** (or the SCAN button) — scan an unknown world in range, revealing it
- **F** (or the DOCK button) — dock with a world to harvest its cargo, with
  Meridian Station to refuel, or with a fuel cache for +45 fuel
- **P / Esc** — pause · **M** — mute · **R** — fly again

Chart all nine worlds before the clock runs out. Docking and scanning eat
mission time, thrusting burns fuel, so every route is a decision: push on to
the next world, or swing back to Meridian Station to refuel.

## What's inside

- `game/index.html` — the page (one canvas, no libraries)
- `game/src/config.js` — tuning, palette, the star map's nine worlds
- `game/src/world.js` — ship physics, scanning, docking, fuel, clock, scoring
- `game/src/render.js` — canvas drawing: starfield, planets, ship, HUD, log, minimap
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised WebAudio bleeps (no sound files)
- `game/src/log.js` — the expedition log
- `game/src/shots.js` — autopilot and the staged screenshot scenes
- `game/src/main.js` — game loop and screen flow
- `screenshots/` — four real renders of the game (title, mid-expedition,
  discovery, mission complete)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library

All art, names and sounds are original. Sounds are synthesised at run time;
no asset is copied from any other game.

## License

MIT — see `LICENSE`.

<sub>Entered on [make.fun](https://make.fun/?ref=app9czp7&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
