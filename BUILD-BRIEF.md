# Emberbanner Tactics — build brief

Bounty: best-turn-based-tactics-game-20261213-1600 (opens 2026-12-13T16:00Z).
Original game: four named heroes vs Warlord Vexkar's host, two battles
(river ford → ruined court with boss), initiative turn order, terrain cover,
damage previews with reasons, combining abilities, legible enemy AI.

## Judge criteria → design answers

1. **Complete tactics game in screenshots** — cover shows the 12x9 grid,
   blue move range + red weapon range at once, the turn-order strip with the
   active hero lit, an enemy host across the river, objective ribbon and a
   damage preview. Shot 2: Ember Nova 3x3 targeting. Shot 3: boss battle in
   the ruins with counterattack preview. Shot 4: victory screen with stats
   (rounds, foes routed, heroes standing, MVP) — the map ends.
2. **Fun & depth** — forest/ruins cover (−20%/−15% to be hit), hills +10% hit
   and +1 damage, rivers block, bridges choke, roads are firm; movement costs
   differ per tile. Abilities combine: Nova softens a knot, Cleave finishes
   beside the Knight, Piercing Shot threads a line, Mend pays the cost.
   Enemy AI takes kills, hunts the wounded, keeps the Hexer at range 2 and
   ends moves on cover.
3. **Feel & polish** — hover preview: hit %, damage, lethal flag, counterattack,
   and the reason ("hill cover −10% · shooting uphill"); misses float "MISS"
   plus the reason and are logged with the odds. Move/attack animations,
   damage numbers, particles, screen shake, combat log, WebAudio sfx.
4. **Look & originality** — hand-drawn vector terrain (trees, contour hills,
   animated river, plank bridges, broken pillars) and eight distinct unit
   silhouettes (plumed knight + ember shield, hooded archer, pointed-hat mage,
   haloed cleric, horned brute, masked skirmisher, glowing hexer, crowned
   warlord). Overlays tint and outline; the board stays readable underneath.
5. **Structure** — one job per file: `maps.js`, `units.js`, `board.js`
   (terrain/pathfinding), `combat.js` (hit/damage/preview), `ai.js`,
   `render.js`, `input.js`, `audio.js`, `shots.js` (screenshot staging),
   `main.js` (turn flow). No libraries, no network, seeded dice.

## Local tests (2026-12-13, headless Chromium 1255 + playwright-core)

- `node --check` passes on all 9 game modules.
- Scripted play: Archer moves, Wait cycles two enemy AI turns back to a hero;
  hover preview reads 76% / 5 dmg / lethal with reasons; strike routes the foe;
  Ember Nova hits the clustered host; Mend heals 10 → 23 HP; killing the last
  foe of Battle I opens the "ford taken" screen; clicking through starts
  Battle II (6 foes, boss 54 HP); routing all foes → victory; all heroes
  down → defeat; R restarts, WASD+Enter moves by keyboard. Zero console errors.
- Screenshots rendered from the real game (`?shot=cover|nova|boss|victory&seed=1`)
  at 1280x800, saved as JPEG q84: 178/174/180/137 KiB (cap 256 KiB each).
  Iterated twice after viewing: bigger faces/shoulders on figures, contour
  hills, solid bridge decks, stronger red range ring, restaged cover/boss.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` writes game/, screenshots/ and
  dossier.json (966,915 bytes, cap 1.5 MiB); two runs byte-identical.
- grade-local: not available for this competition — CLI reports the scorer
  is server-side ("its scorer and reference data are not published in the kit").
