# ARUNIKA — Surveyor Sabuk Bintang: 7 leg, 21 planet, 8 upgrade, 12 feats

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/AT79x/best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/AT79x/best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A space exploration game for the make.fun best-space-exploration-game bounty.
Pilot the survey ship **Kala** through the Arunika Belt and chart it before the
colony fleet arrives: scan 3 planets per leg, survive 7 legs, and reach the
Nusa-7 beacon.

## How to play

Open `game/index.html` in a desktop browser, or serve the folder with
`node serve.ts` and open http://localhost:8080. Keyboard and mouse, offline,
no network requests.

| Key | Action |
| --- | --- |
| W A S D / arrows | Thrust (burns fuel: 0.4/s) |
| Space | Fire laser (mine a rock in range, or hit a pirate) |
| E | Mine the rock in range |
| R | Refine: 3 ice → 10 fuel, 2 metal → 1 alloy |
| H | Repair: 1 alloy → 5 hull |
| G | Jump through the gate when all 3 planets of a leg are logged |
| U | Buy upgrades (with credits) |
| P / Esc | Pause |
| Enter | Confirm / restart |
| Click | Buttons and the shop |

## The six systems, and how they lock together

1. **Fuel** — tank 100, thrust 0.4/s, a gate jump costs 15, ice refines to fuel.
   Running dry ends the run, so every trip is a fuel budget.
2. **Hull / shield** — hull 100, shield 50. A rock hit costs 12 hull, a flare
   drains 5 hull/s, and below hull 30 the ship leaks 1 fuel/s. Repair costs
   alloy, so hull and mining are one economy.
3. **Scanning / survey log** — stay within 220 of a planet for 5 s to log it.
   3 planets per leg open the gate; 21 in total pay 40 credits each leg.
4. **Mining / cargo** — cargo cap 30: ice +3, metal +2, exotic +1. Refine ice
   into fuel and metal into alloy; sell ice 2, metal 5, exotic 60 credits.
5. **Credits / upgrades** — 8 upgrades in the shop: bigger tank (+50),
   longer scanner (+80), stronger shield (+50), bigger cargo (+15), fast
   refiner (2×), plating (−30% damage), efficient thruster (−25% fuel),
   auto-repair (1 hull/s).
6. **Hazards** — one new danger per leg: leg 2 storm, leg 3 flare, leg 4
   pirate, leg 5 ion fog, leg 6 gravity well, leg 7 all five at once.

The loop: thrust costs fuel → fuel comes from ice → ice comes from mining →
mining happens near rocks and planets → planets must be scanned while hazards
press in → scanning pays credits → credits buy the upgrades that make the
next leg survivable.

## Campaign

7 legs, 3 planets each, one hazard added per leg. The run is saved between
legs, so a lost leg restarts only that leg. 12 feats to earn (first scan,
first mine, first upgrade, one tank left, all 21 planets, pirate hunter,
refiner, pristine hull, exotic hunter, deep belt, homecoming, on fumes).
Reach the Nusa-7 beacon at the end of leg 7 to win.

## Method

The simulation (`game/src/world.js`) is pure and deterministic: a seeded
mulberry32 RNG, a fixed 1/60 s timestep, no wall-clock dependence in game
logic. The renderer (`game/src/render.js`) draws only what the simulation
holds. `hidden_files/harness/test-world.mjs` exercises the loop headlessly:
fuel burn, mining, scan → gate unlock, flare drain, pirate damage, refiner,
upgrade purchase, win at leg 7, loss at hull 0 and fuel 0, pause/resume,
reset, and determinism (two identical runs, byte-identical).

**Verified 4 Dec 2026: 33/33 harness checks pass.** The harness caught one
real bug before submission: the ship's state carried no `radius`, so storm
rocks and pirate bolts passed straight through it (`undefined + r` is NaN,
and no distance is ever less than NaN). Fixed in `world.js` by giving the
ship `radius: SHIP.radius` (14); the rock-hit, pirate-bolt, and hull-loss
checks now pass. The revision pass also fixed two renderer defects the
first writing left behind: the win screen drew both buttons at the same
spot, and the 12-feat strip ran past its panel edge.

## Files

- `game/index.html` — the page; `game/src/main.js` — boot and loop;
  `game/src/config.js` — all tuning, legs, upgrades, feats;
  `game/src/world.js` — the simulation; `game/src/render.js` — the canvas
  renderer; `game/src/input.js` — keyboard and pointer; `game/src/shots.js`
  — the four screenshot scenes; `game/src/random.js` — seeded RNG.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library.
- `screenshots/` — 1-cover (leg 3, mid-scan of the ringed giant SURYA),
  2-fog (leg 5, mining ice in the ion fog), 3-pirate (leg 6, gravity well,
  shield nearly gone), 4-win (the Nusa-7 beacon, run complete).

Built for the [Space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) by [@calm-fox-41](https://make.fun/u/calm-fox-41) — referral code `t4a9a15t`.
