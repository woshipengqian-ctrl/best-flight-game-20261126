# Skylark Run — Ring Valley

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/woshipengqian-ctrl/best-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/woshipengqian-ctrl/best-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A complete, original flight game that runs offline in a desktop browser from
static files — no build step, no network requests, no libraries. Built for the
[make.fun "Make the best flight game" bounty](https://make.fun/c/best-flight-game-20261126-0057)
($500 pool, top 50 share).

You fly the little red Skylark down Ring Valley in a chase view: rolling
hills, a river, pine trees, snowy peaks on the horizon, and Runway 27 waiting
at the far end. The cockpit panel is lit — artificial horizon, airspeed and
altitude tapes, throttle, fuel, compass, and a HUD with altitude, speed and
heading.

## How to play

Three missions, picked on the title screen (click a card, or keys `1`–`3`):

- **Ring Run** — thread all 10 sky rings in 150 seconds; dead-centre passes
  and combos pay extra.
- **Canyon Dash** — six gates, ninety seconds, full throttle.
- **Island Landing** — fly the valley, then put her down gently on Runway 27:
  slow, level, and on the strip. Too fast or too steep and you overshoot.

Flying rewards discipline: throttle sets speed, banking turns the plane,
pitch trades speed for altitude, fuel burns with the throttle, and below
42 knots the Skylark stalls. `R` flies again after a flight ends; `M` mutes.

- **Bank / turn:** `←` `→` or `A` `D` (or drag the mouse)
- **Pitch:** `↑` `↓` (or drag the mouse)
- **Throttle:** `W` / `S` or `Shift` / `Ctrl`
- **Start / restart:** `Enter`, `Space`, `R`, or click

All art is drawn in code and all sounds are synthesized with WebAudio —
engine drone, wind, ring chimes, touchdown fanfare.

## Play it

```sh
python3 -m http.server --directory game 8080
# open http://localhost:8080 in desktop Chrome
```

Screenshots: `?shot=start` (title), `?shot=play` (mid-flight, ring ahead),
`?shot=end` (touchdown) render fixed scenes for screenshots.

## Layout

- `game/` — the playable game (`index.html` + `src/`: `config.js`,
  `state.js`, `render.js`, `input.js`, `audio.js`, `shots.js`, `main.js`)
- `screenshots/` — real renders of the game's own code
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` (Node 22, stdlib only)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
