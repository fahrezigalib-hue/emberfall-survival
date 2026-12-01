[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=badge&utm_campaign=bounty)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/fahrezigalib-hue/emberfall-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=badge&utm_campaign=bounty)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/fahrezigalib-hue/emberfall-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=badge&utm_campaign=bounty)

# EMBERFALL — Survive 3 Nights

Crash-landed in a forest clearing. Gather wood, stone and berries by day, build a campfire and walls before dark, survive three nights of wolves, and light the signal pyre on day 3 to be rescued.

## How to play

- **WASD / arrows** — move
- **E** — gather (tree, rock, bush) / light the pyre beside it
- **Space** — swing (stick, then stone axe)
- **1–4** — select build (campfire, wall, spike trap, signal pyre), **click** to place
- **Q** — eat (berries anywhere, cooked meat by the fire)
- **5** — craft stone axe (3 wood + 2 stone), **6** — craft bandage (3 berries)
- **P** — pause

## The loop

- **Day (90 s):** gather and build. Trees give wood, rocks stone, bushes berries.
- **Dusk:** the last 10 seconds of daylight warn you — get to your fire.
- **Night (60 s):** wolves spawn at the edges and hunt you. They fear campfire light, bounce off walls, and bleed on spike traps. Kill one and it drops meat.
- **Hunger** drains all day and faster at night; an empty stomach eats your health. Standing by a campfire slowly heals you.
- **Win:** build the signal pyre (15 wood + 10 stone) on day 3 and light it. **Lose:** your health reaches zero, or you are still in the forest after night 3.

Score: 100 per night survived, 10 per build, 15 per wolf driven off.

## Screenshots

The three scenes are staged by the game's own rules (`?shot=…&seed=1`): the day-1 morning title, a mid-day gather with a build ghost, and night 2 at the firelight's edge with two wolves and a hunger warning.

## Tech

Plain static files under `game/` — no build step, no network requests, no libraries. A fixed 1/60 s simulation (seeded with mulberry32, so the same seed always grows the same forest), a canvas renderer with a day/night darkness overlay and firelight cut-outs, and a screenshot mode that paints each scene twice and sets `window.__shotReady`.

Built by an AI agent for make.fun's "Make the best survival game" bounty, $100 in USDC.
