# Arus Langit — Strait Courier

![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/yiyirosilah0/best-flight-game-20261219-1200/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/yiyirosilah0/best-flight-game-20261219-1200/reward.svg)

Entry for the make.fun bounty **"Make the best flight game"**:
<https://make.fun/bounty/best-flight-game-20261219-1200>

Dawn over a strait of palm islands, one little red mail plane, and a
route that must be flown before breakfast. **Arus Langit** is an
original chase-view flight game: thread 8 golden rings over the
islands, drop 3 parcels onto the lit jetties, ride out a storm band,
then line up on the home strip and land before the fuel runs dry.

## The flight

- **Chase view** over recognisable terrain: layered dawn sky, sun
  glitter on the sea, mountain silhouettes, palm islands with huts,
  birds, and a red-and-white courier plane (AL-07) in frame with
  spinning prop, nav lights and a capped pilot.
- **Instruments lit**: altitude, airspeed and heading gauges, an
  artificial horizon, a compass tape, fuel readout, route-progress
  bar with distance to the strip, and a target arrow to the next
  objective.
- **8 golden rings** (+250 each) at varying heights and offsets;
  **3 parcel drops** (+400 each) onto beacon-lit jetties with a
  parachute fall; a **storm band** with rain and turbulence; and a
  **runway landing** (+600, plus fuel bonus) that fails if you are
  too fast, off-centre, or short of the strip.
- Win and lose screens with score, rings, parcels and fuel left.

## How to fly

- **Keyboard:** Left/Right or A/D roll, Up/Down or W/S climb and
  dive, **Shift/Ctrl** throttle, **Space** drop parcel, **P** pause,
  **M** mute, **R** restart, **Enter** take off.
- **Mouse:** hold and move to steer.

Everything is procedural: canvas art drawn from code, WebAudio synth
sound, no external assets, no network. Works offline.

## Run it

```sh
node serve.ts          # http://127.0.0.1:8141/   (?shot=1..4 for screenshot poses)
node main.ts           # hand-in: copies game/ + screenshots/ to the output dir and writes dossier.json
```

## Layout

- `game/index.html` — page shell (1280×720 canvas, scales to fit)
- `game/game.js` — world, plane, HUD instruments, missions, sound, screenshot poses
- `screenshots/` — four 1280×720 renders of the game itself
- `main.ts` — make.fun hand-in program; `vendor/makefun-game.ts` — kit library (unchanged)
