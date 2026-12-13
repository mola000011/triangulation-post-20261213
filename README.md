# Triangulation Post

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mola000011/triangulation-post-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mola000011/triangulation-post-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game where **geometry is the weapon**. A lone shot barely
scratches. But if the target stands inside the triangle formed by the attacker
plus two other anchors — two living allies, or one ally and a **survey post** —
the shot is **TRIANGULATED and deals ×3 damage**, with the triangle lighting up
across the board. Positioning is not about range; it is about angles.

## How to play

You command four surveyors — **Surveyor** (long sight lines, plants posts far),
**Lancer** (fast flanker), **Prism** (fragile ranged), **Anchor** (slow, tough
corner) — against husks, stingers, bulwarks and wraiths across **3 missions**
on a 10×7 grid.

- Each surveyor per turn: **move** (blue tiles), then **one action** — attack,
  plant/move a survey post (max 2; planting a third moves the oldest), or wait.
- **Triangulation:** attacker + 2 allies, or attacker + ally + post, are the
  triangle's corners. An enemy inside takes ×3 damage. Collinear corners make
  no triangle. The **forecast panel** previews lone vs triangulated damage
  before you commit, and the dashed triangle shows the exact geometry.
- **Survey posts** are the tactical core: they make a triangle corner where no
  unit can stand, so you shape the battlefield instead of just chasing HP.
- **Terrain:** forest gives cover (−2 damage taken, costs 2 to enter), hills
  grant +1 attack range, water and ruins block movement. Standing on the ★
  enemy relay wins the mission instantly.
- **Win** by defeating every enemy or seizing the relay; **lose** if all four
  surveyors fall. Score rewards triangulated kills, surviving HP, speed vs
  par, and relay captures. Enemies move and attack every turn — they hunt the
  weakest reachable surveyor but never triangulate; geometry is your edge.
- **Controls:** click tiles/units, or Tab/Q to select, arrow keys + Enter to
  aim and confirm, Esc cancel, Space end turn, E plant post, W wait,
  P pause, H help, M mute, R restart. Sound is synthesized WebAudio — no files.

## Run it

Static files, no build, no network, no library:

```sh
node serve.ts        # then open http://localhost:8080
```

Screenshot scenes are deterministic: `game/index.html?shot=cover|title|play|win`.

## Structure

- `main.ts` — entry program (Node standard library only): copies `game/` and
  `screenshots/` to the output and writes `dossier.json` via `vendor/`.
- `game/index.html` — canvas shell (1280×720 design, letterboxed to window).
- `game/src/config.js` — board, terrain, unit roster, the three missions.
- `game/src/world.js` — pure rules: point-in-triangle triangulation, movement
  (Dijkstra over terrain costs), posts, forecasts, enemy AI, win/lose, score.
  No DOM, so it is directly unit-testable.
- `game/src/render.js` — all canvas drawing: board, glowing triangle, HP bars,
  initiative bar, forecast panel, battle log, title/help/pause/win overlays.
- `game/src/input.js` — pointer/keyboard → design-space tiles and buttons.
- `game/src/audio.js` — tiny WebAudio synth (select, move, post, ×3 shot, win…).
- `game/src/shots.js` — the four deterministic screenshot scenes.
- `game/src/main.js` — game state, turn flow, stepped enemy phase, input rules.
- `screenshots/` — cover, title, gameplay forecast, victory (real captures).
- `shots.json` — how each screenshot is reproduced.

## License

MIT — see `LICENSE`.
