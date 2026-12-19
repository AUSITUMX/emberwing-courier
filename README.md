# Emberwing Courier ✉

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/AUSITUMX/emberwing-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/AUSITUMX/emberwing-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A sunset mail-plane flight game, built for the
[make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).
You are already airborne when the page opens — no menu first. Thread the
numbered golden rings over canyon, coast, highland and violet dusk peaks,
grab the route stamps hidden off the line, ride thermals, then land gently
on the lit strip.

## The game in numbers

- **12 mail routes** across **4 regions** (Cinder Canyon, Saltwind Coast,
  Juniper Highlands, Violet Dusk Peaks), 8–18 rings each
- **6 unlockable aircraft**, each with its own paint, speed and turn rate
- **36 collectible route stamps**, **24 achievements**, star ratings,
  best scores and a **date-seeded daily challenge**
- 8 cargo kinds (love letters, wedding rings, grandma's jam…),
  5 weather moods with wind, gusts and thermals
- Chase and cockpit cameras, compass tape, altitude/airspeed tapes,
  route minimap, throttle/fuel/boost gauges — instruments lit at dusk
- Synthesised engine hum, ring chimes and landing thumps (WebAudio, no files)

## Controls

| Input | Action |
| --- | --- |
| ← → or A/D | bank and turn |
| ↑ ↓ or W/S | pitch |
| Mouse | gentle steering |
| Shift / Ctrl | throttle up / down |
| Space | boost |
| F | brake / flaps |
| C | chase ⇄ cockpit camera |
| M | route atlas (routes, aircraft, daily challenge) |
| P / R | pause / restart route |

Scoring rewards dead-centre ring hits, combos, stamps, beating par time and
feather-soft landings. Miss a ring and the combo resets; bounce off the
terrain and it costs 150 points.

## Run it

Static files, offline, no build step:

```sh
node serve.ts        # then open http://localhost:8080
```

or open `game/index.html` directly in a desktop browser.

## Layout

- `game/index.html` — page shell
- `game/src/data.js` — regions, routes, aircraft, stamps, achievements
- `game/src/world.js` — deterministic terrain, route layout, 3D renderer
- `game/src/plane.js` — the mail plane, shadow and contrail
- `game/src/hud.js` — instruments, minimap, atlas, results
- `game/src/game.js` — flight model, scoring, input, sound, save data
- `main.ts` — entry program that writes the make.fun dossier
- `vendor/makefun-game.ts` — make.fun kit library, unchanged
- `screenshots/` — real renders of the game (`shots.json` lists the scenes)

MIT licensed. Original art, names and code; no assets, no network requests.
