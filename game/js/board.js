// board.js — terrain rules and movement: what a tile costs, what cover it gives,
// and the cheapest path across the field (Dijkstra over tile costs).
export const COLS = 12, ROWS = 9, TILE = 64;
export const BOARD_X = 24, BOARD_Y = 84;

export const TERRAIN = {
  ".": { name: "Meadow", cost: 1, cover: 0, note: "open ground" },
  "F": { name: "Forest", cost: 2, cover: 20, note: "cover: attackers -20% to hit" },
  "H": { name: "Hill", cost: 2, cover: 10, high: true, note: "high ground: +10% hit, +1 damage" },
  "~": { name: "River", cost: Infinity, cover: 0, note: "impassable — use a bridge" },
  "=": { name: "Bridge", cost: 1, cover: 0, note: "a choke point over the river" },
  ":": { name: "Road", cost: 1, cover: 0, note: "firm going" },
  "R": { name: "Ruins", cost: 2, cover: 15, note: "cover: attackers -15% to hit" },
};

export const key = (x, y) => x + "," + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const tileAt = (state, x, y) => (inBoard(x, y) ? state.rows[y][x] : "~");
export const terrainAt = (state, x, y) => TERRAIN[tileAt(state, x, y)];
export const unitAt = (state, x, y) =>
  state.units.find((u) => !u.dead && u.x === x && u.y === y) || null;

/** Every tile `unit` can reach this turn, with the cheapest path to each. */
export function reachableTiles(state, unit) {
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > (best.get(key(cur.x, cur.y))?.cost ?? Infinity)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = TERRAIN[state.rows[ny][nx]].cost;
      if (!isFinite(step)) continue;
      const blocker = unitAt(state, nx, ny);
      if (blocker && blocker.id !== unit.id) continue; // nobody shares a tile
      const cost = cur.cost + step;
      if (cost > unit.mov) continue;
      if (cost < (best.get(key(nx, ny))?.cost ?? Infinity)) {
        const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        best.set(key(nx, ny), node);
        queue.push(node);
      }
    }
  }
  return best;
}

/** Tiles a unit could strike from where it stands (its weapon range ring). */
export function attackRing(unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = manhattan(unit.x, unit.y, x, y);
    if (d >= unit.minR && d <= unit.maxR) tiles.push({ x, y });
  }
  return tiles;
}

export function foesInRange(state, unit) {
  return state.units.filter((u) => !u.dead && u.hero !== unit.hero &&
    manhattan(unit.x, unit.y, u.x, u.y) >= unit.minR &&
    manhattan(unit.x, unit.y, u.x, u.y) <= unit.maxR);
}
