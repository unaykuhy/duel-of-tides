# Duel of Tides

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/unaykuhy/duel-of-tides/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/unaykuhy/duel-of-tides/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Two lighthouses. One strait. The tide decides who shines tonight.

A complete, original, turn-based card game that plays offline in a desktop
browser from its own files. You keep the West Light; across the strait, the
East Keeper wants it dark. Send sea creatures into three lanes - Reef,
Channel and Trench - and sink the rival light before yours goes dark.

## The tide is the game

The moon dial turns every round: Calm, High, Calm, Low, and always shows
the next three rounds. The Reef sits one level shallower, the Trench one
level deeper. Creatures gain +2 Attack at their water: Shell at Low tide,
Fin at Calm, Ink at High. Every play is a plan, never a guess - and a
Full Moon or New Moon spell can turn the whole sea at once.

- 15 cards, one shared 24-card deck, two rival keepers (Deckhand and Keeper)
- Clash preview before you commit, undo for misclicks, opening-hand redraw
- Overflow damage spills past a creature into its light; storm from round 10
- Records, streaks, fastest win and four badges saved in your browser
- Mouse and keyboard (1-8 cards, Q/W/E lanes, Space end turn, U undo,
  H help, M mute, R rematch), synthesized Web Audio sound, reduced-motion
  support
- All art is hand-drawn SVG in code; no libraries, no downloads, no network

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
```

## Verify it

```sh
node tests/rules.test.mjs     # 43 rules tests
node tools/simulate.mjs 2000  # balance: first keeper, rounds, card rates
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The rules engine (`game/js/rules.js`) has no DOM in it: the same file runs
in the browser, the test suite and the balance simulator. In 2,000
simulated Keeper matches the first keeper wins 54.0%, matches average
7.5 rounds, and every card wins 47.4-54.7% of matches it is played in.

## Layout

```text
main.ts                  hand-in program (Node 22)
vendor/makefun-game.ts   make.fun kit library, unchanged
game/index.html          the game, static and offline
game/js/                 rng, cards, tide, rules, ai, art, audio, main
tests/rules.test.mjs     rules test suite
tools/simulate.mjs       balance simulator
screenshots/             table, title, victory, defeat
```

MIT licensed. Built for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).
