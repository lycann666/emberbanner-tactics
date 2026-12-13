// main.js — Emberbanner Tactics game flow: initiative turn order, move then
// act, abilities that combine, enemy turns, two battles, win and defeat.
// Blue tiles are where the active hero can move; red tiles are weapon range;
// hovering a foe previews hit chance, damage, counter and cover before you commit.
import { BOARD_X, BOARD_Y, TILE, attackRing, foesInRange, key, manhattan, reachableTiles, unitAt } from "./board.js";
import { MAPS } from "./maps.js";
import { makeUnit, resetUnitIds } from "./units.js";
import { makeDice, previewStrike, resolveStrike } from "./combat.js";
import { planEnemyTurn } from "./ai.js";
import { drawGame, buttonRects } from "./render.js";
import { attachInput } from "./input.js";
import { sfx } from "./audio.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);
const dice = makeDice(Number(params.get("seed") || 20261213));

const state = {
  battle: 0, mapName: "", objective: "", rows: [], units: [], order: [], turnIdx: 0,
  round: 1, phase: "play", mode: "move", reach: new Map(), attackTiles: [],
  abilityArea: [], pathPreview: [], preview: null, cursor: { x: 2, y: 4 },
  log: [], floats: [], particles: [], banner: "", bannerUntil: 0,
  stats: { rounds: 1, kills: 0 }, gen: 0, busy: false, endButton: null,
};
const activeUnit = () => state.units.find((u) => u.id === state.order[state.turnIdx]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function log(text, color = "#f3e9d2") {
  state.log.push({ text, color });
  if (state.log.length > 30) state.log.shift();
}
function banner(text, ms = 1300) { state.banner = text; state.bannerUntil = performance.now() + ms; }

/* ---------------- battle setup & initiative ---------------- */
function startBattle(index, keepStats = false) {
  const map = MAPS[index];
  state.gen++; state.busy = false;
  state.battle = index; state.mapName = map.name; state.objective = map.objective;
  state.rows = map.rows; state.round = 1; state.phase = "play"; state.mode = "move";
  state.preview = null; state.floats = []; state.particles = []; state.log = [];
  if (!keepStats) state.stats = { rounds: 1, kills: 0 };
  resetUnitIds();
  state.units = [
    ...map.heroes.map(([kind, x, y]) => makeUnit(kind, x, y)),
    ...map.foes.map(([kind, x, y], i) => makeUnit(kind, x, y, i)),
  ];
  // Initiative: fastest first; heroes win ties so the player opens the battle.
  state.order = [...state.units]
    .sort((a, b) => b.spd - a.spd || (b.hero - a.hero) || a.id - b.id)
    .map((u) => u.id);
  state.turnIdx = 0;
  log(index === 0 ? "The host holds the far bank. Take the bridges!" : "Vexkar rises in his ruined court…", "#ffe9b0");
  banner(map.name, 1500);
  beginTurn();
}
function refresh() {
  const u = activeUnit();
  if (!u) return;
  state.reach = u.moved ? new Map() : reachableTiles(state, u);
  state.attackTiles = attackRing(u);
}
function beginTurn() {
  if (checkEnd()) return;
  let guard = 0;
  while (activeUnit()?.dead && guard++ < 40) advancePointer();
  const u = activeUnit();
  if (!u) return;
  u.moved = false; u.acted = false;
  if (u.cooldown > 0) u.cooldown--;
  state.mode = "move"; state.preview = null; state.pathPreview = []; state.abilityArea = [];
  state.cursor = { x: u.x, y: u.y };
  refresh();
  statusEl.textContent = `${u.name}, ${u.title}, ${u.hero ? "your turn" : "enemy turn"}. Round ${state.round}.`;
  if (!u.hero) { state.phase = "enemy"; runEnemyTurn(u); }
  else state.phase = "play";
}
function advancePointer() {
  state.turnIdx++;
  if (state.turnIdx >= state.order.length) {
    state.turnIdx = 0; state.round++; state.stats.rounds++;
    banner(`Round ${state.round}`, 1000);
  }
}
function endTurn() {
  const u = activeUnit();
  if (u) u.acted = true;
  state.preview = null; state.pathPreview = []; state.abilityArea = [];
  advancePointer();
  beginTurn();
}
function checkEnd() {
  const heroesAlive = state.units.some((u) => u.hero && !u.dead);
  const foesAlive = state.units.some((u) => !u.hero && !u.dead);
  if (!foesAlive && state.phase !== "victory" && state.phase !== "battleWon") {
    state.phase = state.battle === 0 ? "battleWon" : "victory";
    sfx.horn(); banner(state.phase === "victory" ? "VICTORY!" : "THE FORD IS TAKEN!", 1800);
    return true;
  }
  if (!heroesAlive && state.phase !== "defeat") {
    state.phase = "defeat"; sfx.defeat(); return true;
  }
  return ["battleWon", "victory", "defeat"].includes(state.phase);
}

/* ---------------- animation helpers ---------------- */
let anim = null; // { unit, path, seg, t, resolve } or a lunge
function animatePath(unit, path) {
  if (!path.length) return Promise.resolve();
  return new Promise((resolve) => { anim = { unit, path, seg: 0, t: 0, resolve }; });
}
function animateLunge(unit, target) {
  const dx = Math.sign(target.x - unit.x) * 0.34, dy = Math.sign(target.y - unit.y) * 0.34;
  return new Promise((resolve) => {
    anim = { lunge: true, unit, dx, dy, t: 0, resolve };
  });
}
function stepAnimation(dt) {
  if (!anim) return;
  const u = anim.unit;
  if (anim.lunge) {
    anim.t += dt * 4.2;
    const k = Math.sin(Math.min(1, anim.t) * Math.PI);
    u.px = u.x + anim.dx * k; u.py = u.y + anim.dy * k;
    if (anim.t >= 1) { u.px = u.x; u.py = u.y; const r = anim.resolve; anim = null; r(); }
    return;
  }
  anim.t += dt * 5.2; // tiles per second
  while (anim && anim.t >= 1) {
    anim.t -= 1;
    const node = anim.path[anim.seg++];
    u.x = node.x; u.y = node.y; u.px = node.x; u.py = node.y;
    sfx.step();
    if (anim.seg >= anim.path.length) { const r = anim.resolve; anim = null; r(); }
  }
  if (anim) {
    const from = anim.seg === 0 ? { x: u.x, y: u.y } : anim.path[anim.seg - 1];
    const to = anim.path[anim.seg];
    u.px = from.x + (to.x - from.x) * anim.t;
    u.py = from.y + (to.y - from.y) * anim.t;
  }
}
function floatText(unit, text, color, size = 21) {
  state.floats.push({
    text, color, size, born: performance.now(),
    x: BOARD_X + unit.px * TILE + TILE / 2, y: BOARD_Y + unit.py * TILE - 4,
  });
}
function burst(unit, color, n = 16, speed = 130) {
  const cx = BOARD_X + unit.px * TILE + 32, cy = BOARD_Y + unit.py * TILE + 30;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.75);
    state.particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50,
      r: 2 + Math.random() * 3.4, life: 1, color });
  }
}

/* ---------------- strikes & abilities ---------------- */
async function strike(attacker, defender, power = 0, allowCounter = true) {
  sfx.swing();
  await animateLunge(attacker, defender);
  const r = resolveStrike(state, attacker, defender, dice, power);
  if (r.hit) {
    defender.flash = 0.22; defender.shake = 7; sfx.hit();
    burst(defender, defender.hero ? "#ffb0a0" : "#ffd76e", 14);
    floatText(defender, `-${r.damage}`, "#ffe27a", 24);
    log(`${attacker.name} hits ${defender.name} for ${r.damage}.`, attacker.hero ? "#a8d4ff" : "#ffb0a0");
    if (r.killed) {
      sfx.fall(); burst(defender, "#e05a4a", 26, 170);
      floatText(defender, "ROUTED!", "#ff9a8a", 22);
      log(`${defender.name} is routed!`, "#ffd76e");
      if (!defender.hero) state.stats.kills++;
    }
  } else {
    sfx.miss();
    floatText(defender, "MISS", "#cfe8ff", 22);
    floatText(defender, r.why, "#9fc8ee", 14);
    log(`${attacker.name} misses ${defender.name} — ${r.why} (${r.chance}% to hit).`, "#c9b896");
  }
  await sleep(430);
  if (allowCounter && !defender.dead && !attacker.dead &&
      manhattan(attacker.x, attacker.y, defender.x, defender.y) >= defender.minR &&
      manhattan(attacker.x, attacker.y, defender.x, defender.y) <= defender.maxR) {
    log(`${defender.name} counterattacks!`, "#ffb0a0");
    await strike(defender, attacker, 0, false);
  }
}

function abilityTilesFor(unit, tx, ty) {
  const tiles = [];
  if (unit.kind === "mage") {
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++)
      if (x >= 0 && y >= 0 && x < 12 && y < 9) tiles.push({ x, y });
  } else if (unit.kind === "knight") {
    tiles.push({ x: tx, y: ty }, { x: tx + 1, y: ty }, { x: tx - 1, y: ty }, { x: tx, y: ty + 1 }, { x: tx, y: ty - 1 });
  } else if (unit.kind === "archer") {
    const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
    for (let i = 1; i <= 3; i++) tiles.push({ x: unit.x + dx * i, y: unit.y + dy * i });
  } else tiles.push({ x: tx, y: ty });
  return tiles.filter((t) => t.x >= 0 && t.y >= 0 && t.x < 12 && t.y < 9);
}
function updateAbilityArea(tx, ty) {
  const u = activeUnit();
  state.abilityArea = u ? abilityTilesFor(u, tx, ty) : [];
}
async function useAbility(tx, ty) {
  const u = activeUnit();
  if (!u || u.cooldown > 0) return;
  const area = abilityTilesFor(u, tx, ty);
  const foesThere = state.units.filter((v) => !v.dead && !v.hero &&
    area.some((t) => t.x === v.x && t.y === v.y));
  if (u.kind === "cleric") {
    const ally = unitAt(state, tx, ty);
    if (!ally || !ally.hero || manhattan(u.x, u.y, tx, ty) > 2) { log("Mend needs an ally within 2 tiles.", "#c9b896"); return; }
    const healed = Math.min(13, ally.maxHp - ally.hp);
    ally.hp += healed; sfx.mend(); burst(ally, "#a8ffc8", 18, 90);
    floatText(ally, `+${healed}`, "#a8ffc8", 24);
    log(`${u.name} mends ${ally.name} for ${healed}.`, "#a8ffc8");
  } else if (u.kind === "mage") {
    if (manhattan(u.x, u.y, tx, ty) > 3 || !foesThere.length) { log("Ember Nova needs foes within range 3.", "#c9b896"); return; }
    sfx.nova(); banner("EMBER NOVA!", 900);
    for (const t of area) burst({ px: t.x, py: t.y }, "#ff9a3c", 7, 110);
    await sleep(300);
    for (const foe of foesThere) await strike(u, foe, 1, false);
  } else if (u.kind === "knight") {
    const target = unitAt(state, tx, ty);
    if (!target || target.hero || manhattan(u.x, u.y, tx, ty) !== 1) { log("Cleave needs a foe beside the Knight.", "#c9b896"); return; }
    banner("CLEAVE!", 800);
    for (const foe of foesThere) await strike(u, foe, 0, false);
  } else if (u.kind === "archer") {
    const straight = tx === u.x || ty === u.y;
    if (!straight || manhattan(u.x, u.y, tx, ty) > 3 || !foesThere.length) {
      log("Piercing Shot flies in a straight line, range 3.", "#c9b896"); return;
    }
    banner("PIERCING SHOT!", 800);
    for (const foe of foesThere) await strike(u, foe, 0, false);
  }
  u.cooldown = 3;
  state.mode = "move"; state.abilityArea = [];
  if (!checkEnd()) endTurn();
}

/* ---------------- enemy turn ---------------- */
async function runEnemyTurn(unit) {
  const gen = state.gen;
  await sleep(620);
  if (gen !== state.gen || unit.dead) return;
  const plan = planEnemyTurn(state, unit);
  if (plan.path.length) {
    await animatePath(unit, plan.path);
    log(`${unit.name} advances.`, "#c9b896");
    await sleep(220);
  }
  if (gen !== state.gen) return;
  if (plan.target && !plan.target.dead) await strike(unit, plan.target);
  else log(`${unit.name} waits, watching.`, "#c9b896");
  if (gen !== state.gen) return;
  if (!checkEnd()) endTurn();
}

/* ---------------- player commands ---------------- */
async function clickTile(x, y) {
  if (state.phase !== "play" || state.busy) return;
  const u = activeUnit();
  if (!u || !u.hero || u.acted) return;
  state.cursor = { x, y };
  if (state.mode === "ability") { state.busy = true; await useAbility(x, y); state.busy = false; return; }
  const target = unitAt(state, x, y);
  if (target && !target.hero && foesInRange(state, u).includes(target)) {
    state.busy = true;
    await strike(u, target);
    state.busy = false;
    if (!checkEnd()) endTurn();
    return;
  }
  const node = state.reach.get(key(x, y));
  if (!u.moved && node && node.cost > 0) {
    state.busy = true;
    await animatePath(u, node.path);
    u.moved = true; state.pathPreview = []; state.preview = null;
    refresh();
    const inRange = foesInRange(state, u);
    log(inRange.length ? `${u.name} moves — ${inRange.map((f) => f.name).join(", ")} in range!`
      : `${u.name} moves. No foe in range — Wait, or use an ability.`, "#a8d4ff");
    state.busy = false;
  }
}
function hoverTile(x, y) {
  state.cursor = { x, y };
  const u = activeUnit();
  if (state.phase !== "play" || !u || !u.hero) return;
  const node = state.reach.get(key(x, y));
  state.pathPreview = !u.moved && node && node.cost > 0 ? node.path : [];
  if (state.mode === "ability") {
    updateAbilityArea(x, y);
    const foe = unitAt(state, x, y);
    if (foe && !foe.hero) setPreview(u, foe);
    else if (u.kind === "mage") {
      const inArea = state.units.find((v) => !v.dead && !v.hero &&
        state.abilityArea.some((t) => t.x === v.x && t.y === v.y));
      if (inArea) setPreview(u, inArea, { hit: 92, damage: Math.max(1, u.atk + 1 - inArea.def),
        counter: null, kills: false, reasons: ["ember burst, no counterattack"] });
      else state.preview = null;
    } else state.preview = null;
    return;
  }
  const foe = unitAt(state, x, y);
  if (foe && !foe.hero && foesInRange(state, u).includes(foe)) setPreview(u, foe);
  else state.preview = null;
}
function setPreview(attacker, defender, p) {
  state.preview = { attacker, defender, p: p || previewStrike(state, attacker, defender) };
}
function pressButton(id) {
  const u = activeUnit();
  if (id === "restart") { sfx.select(); startBattle(0); return; }
  if (state.phase !== "play" || !u || !u.hero || state.busy) return;
  sfx.select();
  if (id === "wait") { log(`${u.name} waits, banner held high.`, "#c9b896"); endTurn(); }
  else if (id === "attack") { state.mode = "attack"; state.abilityArea = []; }
  else if (id === "ability") {
    if (u.cooldown > 0) { log(`${u.ability} is ready in ${u.cooldown} turn(s).`, "#c9b896"); return; }
    state.mode = state.mode === "ability" ? "move" : "ability";
    if (state.mode === "ability") updateAbilityArea(state.cursor.x, state.cursor.y);
    else state.abilityArea = [];
  }
}
function clickPoint(px, py, tile) {
  if (["battleWon", "victory", "defeat"].includes(state.phase)) {
    const b = state.endButton;
    if (b && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      sfx.horn();
      if (state.phase === "battleWon") startBattle(1, true);
      else startBattle(0);
    }
    return;
  }
  for (const b of buttonRects())
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { pressButton(b.id); return; }
  if (tile) clickTile(tile.x, tile.y);
}
function cycleTarget() {
  const u = activeUnit();
  if (!u || !u.hero) return;
  const targets = foesInRange(state, u);
  if (!targets.length) return;
  const i = targets.findIndex((t) => t.x === state.cursor.x && t.y === state.cursor.y);
  const next = targets[(i + 1) % targets.length];
  hoverTile(next.x, next.y);
}

/* ---------------- boot, staging, main loop ---------------- */
attachInput(canvas, {
  hoverTile, clickPoint, pressButton, cycleTarget,
  moveCursor: (dx, dy) => hoverTile(
    Math.max(0, Math.min(11, state.cursor.x + dx)),
    Math.max(0, Math.min(8, state.cursor.y + dy))),
  confirmCursor: () => clickTile(state.cursor.x, state.cursor.y),
  cancel: () => { state.mode = "move"; state.abilityArea = []; state.preview = null; },
});
startBattle(0);
const shot = params.get("shot");
if (shot) {
  state.banner = ""; state.bannerUntil = 0;
  stageShot(state, shot, { refresh, setPreview, updateAbilityArea, startBattle });
  state.banner = ""; state.bannerUntil = 0;
}
window.__ember = { state, clickTile, pressButton, startBattle, hoverTile, activeUnit };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  stepAnimation(dt);
  for (const u of state.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.shake > 0) u.shake = Math.max(0, u.shake - dt * 26);
  }
  state.particles = state.particles.filter((p) => (p.life -= dt * 1.6) > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  state.floats = state.floats.filter((f) => now - f.born < 1450);
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
