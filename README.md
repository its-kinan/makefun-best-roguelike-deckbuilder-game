# makefun-best-roguelike-deckbuilder-game

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/its-kinan/makefun-best-roguelike-deckbuilder-game/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/its-kinan/makefun-best-roguelike-deckbuilder-game/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Ember Atlas** — a complete roguelike deckbuilder. You are Wren, cartographer of the Ashen Reaches: chart a branching route across nine floors of cinder and tide (fights, elites, rests, shops, strange events), build your deck card by card from 1-of-3 rewards, read every enemy's intent banner, manage ⚡ energy, Block, Burn, Weak, Exposed and Might — and put out the Lantern Tyrant at the summit, or die trying. Seeded runs (same seed, same chart), relics, tonics, card upgrades and erasures, expedition log, WebAudio sound, keyboard + mouse, original art and names throughout. Static files, no build step, plays offline in desktop Chrome.

## Run it

```sh
# play: serve the static game (any static server works)
python3 -m http.server 8000 --directory game
# then open http://localhost:8000  (add ?seed=ember-742 for a seeded run)

# hand in / verify: copies game/ + screenshots/ and writes dossier.json
MAKEFUN_OUTPUT_DIR=/tmp/ember-atlas-out node main.ts
```

Controls: click glowing rooms on the map; in combat click a card (or keys 1–9), click an enemy to target, Space/E ends the turn, D views the deck, H help, M sound, N new run.

---

<sub>Entered on [make.fun](https://make.fun/?ref=nhxa6mf5&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
