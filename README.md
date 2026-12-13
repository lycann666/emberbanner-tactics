# Emberbanner Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lycann666/emberbanner-tactics/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lycann666/emberbanner-tactics/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600/leaderboard)

A complete turn-based tactics game in the browser. Four heroes — Ser Branna the
Knight, Wren the Archer, Odric the Mage and Sister Mael the Cleric — fight the
Warlord Vexkar's host across two battles: the river ford with its choking
bridges, then the ruined court where Vexkar himself waits.

- **Initiative turn order** across the top: fastest acts first, heroes win ties.
- **Move, then act**: blue tiles are movement (terrain costs apply), red tiles
  are weapon range. Hover any foe to preview hit chance, damage, counterattack
  and exactly why the odds are what they are ("forest cover −20%").
- **Terrain decides plans**: forest and ruins give cover, hills hit harder and
  truer, rivers block, bridges choke, roads are firm going.
- **Abilities combine**: Ember Nova softens a knot of foes, Cleave finishes
  what stands beside the Knight, Piercing Shot threads a whole line, Mend
  pays back the cost. Misses explain themselves in the combat log.
- Enemy AI hunts the wounded, takes kills, keeps the Hexer at curse distance
  and ends its moves on cover. Seeded dice, WebAudio sounds, no assets, no
  network — plain static files under `game/`.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. Mouse: click a blue tile to
move, a red-marked foe to strike, panel buttons for Attack / ability / Wait.
Keyboard: WASD or arrows move the cursor, Enter confirms, Esc cancels,
Q ability, E wait, Tab cycles targets, R restarts.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entered on [make.fun](https://make.fun/c/best-turn-based-tactics-game-20261213-1600) — "Make the best turn-based tactics game".
