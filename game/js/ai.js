// ai.js — the Warlord's host thinks simply and legibly: take the tile that
// lets it hurt a hero most (a kill first, then the weakest hero), prefer
// cover, and let the Hexer keep its two-tile curse distance.
import { manhattan, reachableTiles, terrainAt } from "./board.js";
import { previewStrike } from "./combat.js";

/** Choose { path, target } for an enemy unit's whole turn. */
export function planEnemyTurn(state, unit) {
  const heroes = state.units.filter((u) => !u.dead && u.hero);
  if (!heroes.length) return { path: [], target: null };
  const spots = [...reachableTiles(state, unit).values()];
  let best = null;
  for (const spot of spots) {
    const ghost = { ...unit, x: spot.x, y: spot.y };
    for (const hero of heroes) {
      const d = manhattan(spot.x, spot.y, hero.x, hero.y);
      if (d < unit.minR || d > unit.maxR) continue;
      const p = previewStrike(state, ghost, hero);
      const score = (p.kills ? 1000 : 0) + p.damage * p.hit / 100
        + (hero.maxHp - hero.hp) * 0.35            // finish the wounded
        + terrainAt(state, spot.x, spot.y).cover * 0.06
        - spot.cost * 0.4;
      if (!best || score > best.score) best = { score, path: spot.path, target: hero };
    }
  }
  if (best) return best;
  // No blow in reach: close on the nearest hero, ending on cover if possible.
  let advance = null;
  for (const spot of spots) {
    const nearest = Math.min(...heroes.map((h) => manhattan(spot.x, spot.y, h.x, h.y)));
    const ideal = unit.kind === "hexer" ? Math.abs(nearest - 2) : nearest;
    const score = -ideal * 10 + terrainAt(state, spot.x, spot.y).cover * 0.08 - spot.cost * 0.3;
    if (!advance || score > advance.score) advance = { score, path: spot.path, target: null };
  }
  return advance || { path: [], target: null };
}
