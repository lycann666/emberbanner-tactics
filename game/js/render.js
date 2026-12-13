// render.js — all drawing: terrain tiles with texture, vector unit figures with
// distinct silhouettes, range overlays that tint but never hide the board,
// the turn-order strip, the command panel, damage previews and end screens.
import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, key, terrainAt } from "./board.js";
import { previewStrike } from "./combat.js";

export const PANEL_X = 808, PANEL_W = 448;
const INK = "#f3e9d2", DIM = "#c9b896", GOLD = "#f2c14e", RED = "#e05a4a", BLUE = "#5aa7e8";

export function buttonRects() {
  const y = 468;
  return [
    { id: "attack", x: PANEL_X + 16, y, w: 132, h: 44 },
    { id: "ability", x: PANEL_X + 158, y, w: 150, h: 44 },
    { id: "wait", x: PANEL_X + 318, y, w: 114, h: 44 },
    { id: "restart", x: PANEL_X + 318, y: 742, w: 114, h: 36 },
  ];
}
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, color = INK, align = "left", weight = "bold") {
  c.fillStyle = color; c.font = `${weight} ${size}px Georgia, serif`;
  c.textAlign = align; c.textBaseline = "middle"; c.fillText(s, x, y);
}
const hash = (x, y, i) => { let h = (x * 374761393 + y * 668265263 + i * 974634) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };

export function drawGame(c, state, now) {
  const bg = c.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, "#241a2e"); bg.addColorStop(0.6, "#1a1424"); bg.addColorStop(1, "#120e1a");
  c.fillStyle = bg; c.fillRect(0, 0, 1280, 800);
  drawTurnOrder(c, state, now);
  drawBoard(c, state, now);
  drawBottomStrip(c, state);
  drawSidePanel(c, state, now);
  if (state.banner && now < state.bannerUntil) drawBanner(c, state.banner);
  if (["battleWon", "victory", "defeat"].includes(state.phase)) drawEndOverlay(c, state);
}

/* ---------------- turn order strip ---------------- */
function drawTurnOrder(c, state, now) {
  c.fillStyle = "rgba(10,8,16,.72)"; c.fillRect(0, 0, 1280, 72);
  c.fillStyle = GOLD; c.fillRect(0, 71, 1280, 2);
  text(c, "EMBERBANNER", 24, 22, 21, GOLD);
  text(c, "T A C T I C S", 24, 48, 13, DIM);
  text(c, "TURN ORDER →", 196, 36, 13, DIM);
  const units = state.order.map((id) => state.units.find((u) => u.id === id)).filter(Boolean);
  const w = Math.min(82, 760 / Math.max(1, units.length));
  units.forEach((u, i) => {
    const x = 292 + i * w, active = i === state.turnIdx && !u.dead;
    c.save();
    if (u.dead) c.globalAlpha = 0.32;
    rr(c, x, 8, w - 6, 56, 9);
    c.fillStyle = active ? "#4a3418" : "#221a30"; c.fill();
    c.lineWidth = active ? 3 : 1.5;
    c.strokeStyle = active ? GOLD : (u.hero ? "#3f6fb5" : "#8a3a30"); c.stroke();
    c.beginPath(); c.arc(x + 17, 27, 12, 0, 7); c.fillStyle = u.main; c.fill();
    c.lineWidth = 2; c.strokeStyle = u.trim; c.stroke();
    text(c, u.badge, x + 17, 28, 13, "#fff", "center");
    text(c, u.name.split(" ").pop().slice(0, 7), x + 33, 22, 12.5, active ? "#ffe9b0" : INK);
    text(c, u.title.split(" ")[0].slice(0, 8), x + 33, 38, 10.5, DIM, "left", "normal");
    c.fillStyle = "#100c18"; c.fillRect(x + 8, 50, w - 22, 7);
    c.fillStyle = u.hp / u.maxHp > 0.35 ? "#7ec850" : RED;
    c.fillRect(x + 8, 50, (w - 22) * Math.max(0, u.hp / u.maxHp), 7);
    if (active) text(c, "▼", x + (w - 6) / 2, 2 + Math.sin(now / 220) * 1.5, 12, GOLD, "center");
    c.restore();
  });
  text(c, `Round ${state.round}`, 1256, 24, 17, INK, "right");
  text(c, state.mapName.split("—")[0].trim(), 1256, 48, 12.5, DIM, "right", "normal");
}

/* ---------------- board & terrain ---------------- */
function drawBoard(c, state, now) {
  c.save();
  rr(c, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14);
  c.fillStyle = "#0d0a14"; c.fill(); c.lineWidth = 2; c.strokeStyle = "rgba(242,193,78,.45)"; c.stroke();
  c.beginPath(); c.rect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE); c.clip();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    drawTerrainTile(c, state.rows[y][x], x, y, now);
  drawOverlays(c, state, now);
  const sorted = [...state.units].filter((u) => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnitOnBoard(c, state, u, now);
  drawParticles(c, state);
  drawFloats(c, state, now);
  c.restore();
}

function drawTerrainTile(c, glyph, x, y, now) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const checker = (x + y) % 2 === 0;
  const base = { ".": checker ? "#5d7d3c" : "#557538", "F": "#47632f", "H": "#8a7a4e",
    "~": "#2e6b8a", "=": "#8a6a44", ":": "#a08a5e", "R": "#6e6a5e" }[glyph];
  c.fillStyle = base; c.fillRect(px, py, TILE, TILE);
  // speckled texture, deterministic per tile
  for (let i = 0; i < 9; i++) {
    const sx = px + 4 + hash(x, y, i) * 56, sy = py + 4 + hash(y, x, i + 9) * 56;
    c.fillStyle = hash(x, y, i + 20) > 0.5 ? "rgba(255,255,230,.10)" : "rgba(0,0,0,.13)";
    c.beginPath(); c.ellipse(sx, sy, 3.4, 1.8, hash(x, y, i) * 3, 0, 7); c.fill();
  }
  if (glyph === ".") { // grass tufts + occasional flower
    c.strokeStyle = "rgba(190,230,140,.55)"; c.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + hash(x, y, 30 + i) * 48, gy = py + 14 + hash(y, x, 30 + i) * 42;
      c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx - 3, gy - 7); c.moveTo(gx + 3, gy); c.lineTo(gx + 5, gy - 8); c.stroke();
    }
    if (hash(x, y, 77) > 0.72) { c.fillStyle = "#ffd76e"; c.beginPath(); c.arc(px + 14 + hash(x, y, 78) * 36, py + 14 + hash(y, x, 78) * 36, 2.6, 0, 7); c.fill(); }
  }
  if (glyph === "F") { drawTree(c, px + 20, py + 42, 1); drawTree(c, px + 44, py + 48, 0.78); drawTree(c, px + 33, py + 30, 0.6); }
  if (glyph === "H") {
    c.fillStyle = "#7f7c4c";
    c.beginPath(); c.ellipse(px + 32, py + 40, 29, 19, 0, 0, 7); c.fill();
    c.fillStyle = "#8f8a55";
    c.beginPath(); c.ellipse(px + 32, py + 34, 22, 15, 0, 0, 7); c.fill();
    c.fillStyle = "#a89a63";
    c.beginPath(); c.ellipse(px + 32, py + 28, 14.5, 10, 0, 0, 7); c.fill();
    c.strokeStyle = "rgba(80,66,36,.55)"; c.lineWidth = 1.8;
    for (const [ry, rx] of [[40, 29], [34, 22], [28, 14.5]]) {
      c.beginPath(); c.ellipse(px + 32, py + ry, rx, rx * 0.62, 0, Math.PI * 0.08, Math.PI * 0.92); c.stroke();
    }
    c.fillStyle = "#8d887a";
    c.beginPath(); c.moveTo(px + 12, py + 52); c.lineTo(px + 19, py + 43); c.lineTo(px + 26, py + 52); c.closePath(); c.fill();
    text(c, "▲", px + 53, py + 12, 12, "#ffe9b0", "center");
  }
  if (glyph === "~") {
    c.strokeStyle = "rgba(190,235,255,.65)"; c.lineWidth = 2.2; c.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const wy = py + 15 + i * 17, off = Math.sin(now / 650 + x + i * 2) * 4;
      c.beginPath(); c.moveTo(px + 8 + off, wy); c.quadraticCurveTo(px + 20 + off, wy - 5, px + 32 + off, wy);
      c.quadraticCurveTo(px + 44 + off, wy + 5, px + 56 + off, wy); c.stroke();
    }
  }
  if (glyph === "=") { // bridge deck over the river, rails top and bottom
    c.fillStyle = "#2e6b8a"; c.fillRect(px, py, TILE, TILE);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? "#9a784e" : "#87663f";
      c.fillRect(px + 3 + i * 12, py + 7, 11, TILE - 14);
    }
    c.fillStyle = "#5e452a"; c.fillRect(px, py + 2, TILE, 6); c.fillRect(px, py + TILE - 8, TILE, 6);
    c.fillStyle = "#e8dcc0";
    for (let i = 0; i < 4; i++) { c.fillRect(px + 6 + i * 17, py + 3.5, 3, 3); c.fillRect(px + 6 + i * 17, py + TILE - 6.5, 3, 3); }
  }
  if (glyph === ":") {
    c.fillStyle = "rgba(230,214,180,.5)";
    for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(px + 10 + hash(x, y, 50 + i) * 44, py + 10 + hash(y, x, 50 + i) * 44, 5, 3.4, i, 0, 7); c.fill(); }
  }
  if (glyph === "R") { // broken pillars and rubble
    c.fillStyle = "#8d887a"; c.fillRect(px + 10, py + 16, 11, 34); c.fillRect(px + 42, py + 26, 11, 24);
    c.fillStyle = "#a39d8d"; c.fillRect(px + 7, py + 11, 17, 7); c.fillRect(px + 39, py + 21, 17, 7);
    c.strokeStyle = "rgba(40,38,30,.55)"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(px + 15, py + 20); c.lineTo(px + 13, py + 34); c.moveTo(px + 47, py + 30); c.lineTo(px + 49, py + 42); c.stroke();
    c.fillStyle = "#7c7769";
    c.beginPath(); c.moveTo(px + 24, py + 54); c.lineTo(px + 34, py + 42); c.lineTo(px + 44, py + 54); c.closePath(); c.fill();
  }
  c.strokeStyle = "rgba(20,26,14,.35)"; c.lineWidth = 1;
  c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}
function drawTree(c, cx, baseY, s) {
  c.fillStyle = "#5a4230"; c.fillRect(cx - 2.4 * s, baseY - 9 * s, 4.8 * s, 10 * s);
  for (const [dy, r, col] of [[-26, 15, "#2e5226"], [-36, 11.5, "#38622e"], [-45, 8, "#43743a"]]) {
    c.fillStyle = col; c.beginPath(); c.arc(cx, baseY + dy * s, r * s, 0, 7); c.fill();
  }
  c.fillStyle = "rgba(190,240,150,.35)";
  c.beginPath(); c.arc(cx - 4 * s, baseY - 40 * s, 4.4 * s, 0, 7); c.fill();
}

/* ---------------- overlays: move / attack / ability / path ---------------- */
function tileTint(c, x, y, fill, stroke) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  c.fillStyle = fill; c.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  c.strokeStyle = stroke; c.lineWidth = 2; c.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
}
function drawOverlays(c, state, now) {
  const active = state.units.find((u) => u.id === state.order[state.turnIdx]);
  if (state.phase === "play" && active && active.hero && !active.acted) {
    if (!active.moved && state.mode !== "ability")
      for (const t of state.reach.values())
        if (t.cost > 0) tileTint(c, t.x, t.y, "rgba(70,150,235,.26)", "rgba(150,205,255,.8)");
    if (state.mode === "ability") {
      for (const t of state.abilityArea) tileTint(c, t.x, t.y, "rgba(255,140,40,.42)", "rgba(255,190,90,.95)");
    } else {
      for (const t of state.attackTiles) {
        const foe = state.units.find((u) => !u.dead && !u.hero && u.x === t.x && u.y === t.y);
        tileTint(c, t.x, t.y, foe ? "rgba(230,60,45,.45)" : "rgba(230,60,45,.15)",
          foe ? "rgba(255,140,115,1)" : "rgba(255,120,100,.7)");
        if (foe) text(c, "✕", BOARD_X + t.x * TILE + 54, BOARD_Y + t.y * TILE + 12, 15, "#ffd2c8", "center");
      }
    }
    if (state.pathPreview?.length) {
      c.strokeStyle = "#ffe27a"; c.lineWidth = 4; c.lineCap = "round"; c.setLineDash([1, 9]);
      c.beginPath();
      c.moveTo(BOARD_X + active.x * TILE + 32, BOARD_Y + active.y * TILE + 32);
      for (const p of state.pathPreview) c.lineTo(BOARD_X + p.x * TILE + 32, BOARD_Y + p.y * TILE + 32);
      c.stroke(); c.setLineDash([]);
    }
  }
  const cur = state.cursor;
  if (cur) {
    const px = BOARD_X + cur.x * TILE, py = BOARD_Y + cur.y * TILE;
    c.strokeStyle = "#fff3cf"; c.lineWidth = 3;
    const L = 15;
    for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1], [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
      c.beginPath(); c.moveTo(cx + dx * L, cy); c.lineTo(cx, cy); c.lineTo(cx, cy + dy * L); c.stroke();
    }
  }
}

/* ---------------- unit figures ---------------- */
function drawUnitOnBoard(c, state, u, now) {
  const cx = BOARD_X + u.px * TILE + TILE / 2, baseY = BOARD_Y + u.py * TILE + TILE - 7;
  const active = state.order[state.turnIdx] === u.id && state.phase !== "victory";
  c.save();
  if (u.shake > 0) c.translate((Math.random() - 0.5) * u.shake, 0);
  c.beginPath(); c.ellipse(cx, baseY + 2, 21, 6.5, 0, 0, 7);
  c.fillStyle = "rgba(0,0,0,.35)"; c.fill();
  c.beginPath(); c.ellipse(cx, baseY + 2, 23, 7.5, 0, 0, 7);
  c.lineWidth = active ? 3.5 : 2.4;
  c.strokeStyle = active ? GOLD : (u.hero ? "#7ec3ff" : "#ff8a76"); c.stroke();
  if (active) { // bouncing marker so the eye finds whose turn it is
    const bob = Math.sin(now / 200) * 3;
    c.fillStyle = GOLD;
    c.beginPath(); c.moveTo(cx - 8, baseY - 74 + bob); c.lineTo(cx + 8, baseY - 74 + bob); c.lineTo(cx, baseY - 62 + bob); c.closePath(); c.fill();
  }
  drawUnitFigure(c, u, cx, baseY, u.boss ? 1.28 : 1);
  // HP bar + number + class badge
  const bw = 46, bx = cx - bw / 2, by = BOARD_Y + u.py * TILE + 3;
  c.fillStyle = "rgba(8,6,12,.85)"; rr(c, bx - 2, by - 2, bw + 4, 13, 4); c.fill();
  c.fillStyle = "#3a1420"; c.fillRect(bx, by, bw, 9);
  c.fillStyle = u.hp / u.maxHp > 0.35 ? "#7ec850" : "#e84a3a";
  c.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 9);
  text(c, `${u.hp}`, cx, by + 5, 10.5, "#fff", "center");
  c.beginPath(); c.arc(cx + 24, baseY - 4, 9.5, 0, 7);
  c.fillStyle = u.hero ? "#24507e" : "#7e2a20"; c.fill();
  c.lineWidth = 1.8; c.strokeStyle = "#f3e9d2"; c.stroke();
  text(c, u.badge, cx + 24, baseY - 3.5, 11, "#fff", "center");
  c.restore();
}

/** One vector figure per class — silhouette first: hat, hood, shield, horns, halo. */
export function drawUnitFigure(c, u, cx, baseY, s = 1) {
  const dir = u.hero ? 1 : -1, flash = u.flash > 0;
  const main = flash ? "#ffffff" : u.main, dark = flash ? "#e8e8e8" : u.dark;
  c.save(); c.translate(cx, baseY); c.scale(dir * s, s); c.lineJoin = "round";
  const bulk = u.kind === "brute" || u.boss ? 1.35 : 1;
  // cape / cloak behind
  c.fillStyle = dark;
  c.beginPath(); c.moveTo(-6, -44); c.quadraticCurveTo(-20 * bulk, -26, -16 * bulk, -2);
  c.lineTo(10, -2); c.quadraticCurveTo(14, -28, 8, -44); c.closePath(); c.fill();
  // body: broad shoulders, armoured torso tapering to a skirt of cloth / mail
  c.fillStyle = main;
  c.beginPath(); c.moveTo(-13 * bulk, -47); c.quadraticCurveTo(0, -52, 13 * bulk, -47);
  c.lineTo(15 * bulk, -4); c.lineTo(-15 * bulk, -4); c.closePath(); c.fill();
  c.strokeStyle = "rgba(16,12,20,.55)"; c.lineWidth = 2; c.stroke();
  c.fillStyle = "rgba(255,255,255,.16)";
  c.beginPath(); c.moveTo(-13 * bulk, -47); c.lineTo(0, -49); c.lineTo(-3, -4); c.lineTo(-15 * bulk, -4); c.closePath(); c.fill();
  // arms in sleeves, hands toward the weapon side
  c.strokeStyle = dark; c.lineWidth = 7.5; c.lineCap = "round";
  c.beginPath(); c.moveTo(-11 * bulk, -43); c.lineTo(-16 * bulk, -27); c.stroke();
  c.beginPath(); c.moveTo(11 * bulk, -43); c.lineTo(16 * bulk, -29); c.stroke();
  c.fillStyle = flash ? "#fff" : u.skin;
  c.beginPath(); c.arc(-16 * bulk, -26, 3.6, 0, 7); c.fill();
  c.beginPath(); c.arc(16 * bulk, -28, 3.6, 0, 7); c.fill();
  c.fillStyle = u.trim; c.fillRect(-12 * bulk, -30, 24 * bulk, 4.5); // belt / sash
  c.fillStyle = dark; c.fillRect(-14 * bulk, -8, 28 * bulk, 4);
  c.fillStyle = "#3a2c22"; // boots
  c.fillRect(-11, -3.5, 8, 3.5); c.fillRect(4, -3.5, 8, 3.5);
  // head: big enough to read at board scale, face toward the foe
  c.fillStyle = flash ? "#fff" : u.skin;
  c.beginPath(); c.arc(1, -56, 9.8, 0, 7); c.fill();
  c.strokeStyle = "rgba(16,12,20,.45)"; c.lineWidth = 1.6; c.stroke();
  c.fillStyle = "#26202a"; c.beginPath(); c.arc(5.8, -57, 1.7, 0, 7); c.fill(); // eye
  c.strokeStyle = "rgba(90,50,30,.8)"; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(4.5, -50.5); c.lineTo(8, -50.5); c.stroke(); // mouth
  const steel = flash ? "#fff" : "#cfd8e2", wood = "#7a5a38";
  if (u.kind === "knight") {
    c.fillStyle = steel; c.beginPath(); c.arc(0, -57, 10.6, Math.PI, 0); c.fill(); c.fillRect(-10.6, -58, 21.2, 4.5);
    c.fillStyle = "#2c3440"; c.fillRect(1, -56, 8.5, 3.2); // visor slit
    c.strokeStyle = "#e03a2e"; c.lineWidth = 4.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(-8, -64); c.quadraticCurveTo(0, -72, 9, -65); c.stroke(); // plume
    c.fillStyle = "#2c5a96"; // heater shield with ember banner sigil
    c.beginPath(); c.moveTo(10, -44); c.lineTo(24, -44); c.lineTo(24, -24); c.quadraticCurveTo(17, -14, 10, -24); c.closePath(); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = 2.2; c.stroke();
    c.fillStyle = "#ff9a3c"; c.beginPath(); c.moveTo(17, -40); c.quadraticCurveTo(22, -31, 17, -25); c.quadraticCurveTo(12, -31, 17, -40); c.fill();
    c.strokeStyle = steel; c.lineWidth = 3.6; c.beginPath(); c.moveTo(-12, -34); c.lineTo(-22, -52); c.stroke(); // sword
    c.strokeStyle = GOLD; c.lineWidth = 3; c.beginPath(); c.moveTo(-16, -38); c.lineTo(-9, -42); c.stroke();
  } else if (u.kind === "archer") {
    c.fillStyle = dark; c.beginPath(); c.arc(-1.5, -56, 12.2, 0, 7); c.fill(); // hood
    c.fillStyle = flash ? "#fff" : u.skin; c.beginPath(); c.arc(2, -55, 8.2, 0, 7); c.fill(); // face in the hood
    c.fillStyle = "#26202a"; c.beginPath(); c.arc(6.2, -56, 1.6, 0, 7); c.fill();
    c.strokeStyle = u.trim; c.lineWidth = 2.4; c.beginPath(); c.arc(-1.5, -56, 12.2, Math.PI * 1.15, Math.PI * 1.95); c.stroke();
    c.strokeStyle = wood; c.lineWidth = 3.4; c.lineCap = "round";
    c.beginPath(); c.arc(15, -34, 17, -1.25, 1.25); c.stroke(); // bow
    c.strokeStyle = "#f3e9d2"; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(20.5, -50); c.lineTo(20.5, -18); c.stroke();
    c.strokeStyle = steel; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(2, -34); c.lineTo(24, -34); c.stroke(); // nocked arrow
    c.fillStyle = "#e8dcc0"; c.beginPath(); c.moveTo(24, -34); c.lineTo(18, -37.5); c.lineTo(18, -30.5); c.closePath(); c.fill();
    c.fillStyle = wood; c.fillRect(-15, -46, 6, 15); // quiver
  } else if (u.kind === "mage") {
    c.fillStyle = dark; // tall pointed hat, bent tip
    c.beginPath(); c.moveTo(-11, -58); c.lineTo(14, -58); c.lineTo(4, -84); c.quadraticCurveTo(10, -88, 13, -84); c.lineTo(7, -76); c.closePath(); c.fill();
    c.fillStyle = u.trim; c.fillRect(-11, -60, 25, 4);
    c.strokeStyle = wood; c.lineWidth = 3.6; c.lineCap = "round";
    c.beginPath(); c.moveTo(16, -6); c.lineTo(19, -58); c.stroke(); // staff
    const glow = c.createRadialGradient(19, -63, 1, 19, -63, 13);
    glow.addColorStop(0, "rgba(255,210,120,.95)"); glow.addColorStop(0.4, "rgba(255,140,50,.75)"); glow.addColorStop(1, "rgba(255,120,40,0)");
    c.fillStyle = glow; c.beginPath(); c.arc(19, -63, 13, 0, 7); c.fill();
    c.fillStyle = "#ffb84e"; c.beginPath(); c.arc(19, -63, 5, 0, 7); c.fill();
  } else if (u.kind === "cleric") {
    c.strokeStyle = GOLD; c.lineWidth = 3; // halo
    c.beginPath(); c.ellipse(0, -68, 10, 3.6, 0, 0, 7); c.stroke();
    c.fillStyle = dark; c.beginPath(); c.arc(0, -57, 10.8, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(9, -48); c.lineTo(-9, -48); c.closePath(); c.fill(); // coif
    c.fillStyle = flash ? "#fff" : u.skin; c.beginPath(); c.arc(2, -54.5, 7.6, 0, 7); c.fill();
    c.fillStyle = "#26202a"; c.beginPath(); c.arc(6, -55.5, 1.6, 0, 7); c.fill();
    c.fillStyle = GOLD; c.fillRect(-2, -44, 4.5, 13); c.fillRect(-5.5, -40, 11.5, 4); // sun cross
    c.strokeStyle = wood; c.lineWidth = 3.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(14, -18); c.lineTo(20, -42); c.stroke(); // mace haft
    c.fillStyle = steel; c.beginPath(); c.arc(21, -46, 6.4, 0, 7); c.fill();
    c.strokeStyle = steel; c.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(21 + Math.cos(a) * 5, -46 + Math.sin(a) * 5); c.lineTo(21 + Math.cos(a) * 9.5, -46 + Math.sin(a) * 9.5); c.stroke(); }
  } else if (u.kind === "brute") {
    c.strokeStyle = "#e8dcc0"; c.lineWidth = 4; c.lineCap = "round"; // horns
    c.beginPath(); c.moveTo(-7, -60); c.quadraticCurveTo(-17, -66, -18, -56); c.stroke();
    c.beginPath(); c.moveTo(8, -60); c.quadraticCurveTo(17, -66, 18, -56); c.stroke();
    c.fillStyle = dark; c.fillRect(-9, -63, 19, 6); // brow band
    c.fillStyle = "#e8dcc0"; c.beginPath(); c.moveTo(3, -48); c.lineTo(6.5, -48); c.lineTo(4.8, -52.5); c.closePath(); c.fill(); // tusk
    c.strokeStyle = wood; c.lineWidth = 4;
    c.beginPath(); c.moveTo(14, -14); c.lineTo(22, -48); c.stroke(); // axe haft
    c.fillStyle = steel; c.beginPath(); c.moveTo(22, -56); c.quadraticCurveTo(36, -48, 30, -34); c.quadraticCurveTo(24, -42, 20, -42); c.closePath(); c.fill();
  } else if (u.kind === "skirmisher") {
    c.fillStyle = dark; c.beginPath(); c.arc(-1.5, -56, 12, 0, 7); c.fill(); // hood
    c.fillStyle = flash ? "#fff" : u.skin; c.beginPath(); c.arc(2, -55, 8, 0, 7); c.fill();
    c.fillStyle = "#173f3c"; c.fillRect(-4, -53, 14.5, 6.5); // face mask
    c.fillStyle = "#26202a"; c.beginPath(); c.arc(6.2, -57, 1.6, 0, 7); c.fill();
    c.strokeStyle = steel; c.lineWidth = 3.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(12, -30); c.lineTo(26, -40); c.stroke(); // dagger
    c.beginPath(); c.moveTo(-12, -28); c.lineTo(-23, -20); c.stroke();
    c.strokeStyle = u.trim; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-13, -44); c.quadraticCurveTo(-20, -34, -15, -24); c.stroke(); // scarf tail
  } else if (u.kind === "hexer") {
    c.fillStyle = dark; c.beginPath(); c.moveTo(-12, -46); c.quadraticCurveTo(-13, -68, 1, -70);
    c.quadraticCurveTo(15, -68, 12, -46); c.lineTo(6, -50); c.lineTo(-6, -50); c.closePath(); c.fill(); // deep hood
    c.fillStyle = u.trim; c.beginPath(); c.arc(4.6, -55, 2.1, 0, 7); c.fill(); // glowing eye
    c.strokeStyle = "#3a2c22"; c.lineWidth = 3.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(15, -6); c.lineTo(18, -54); c.stroke();
    const glow = c.createRadialGradient(18, -59, 1, 18, -59, 12);
    glow.addColorStop(0, "rgba(160,255,220,.95)"); glow.addColorStop(1, "rgba(60,220,180,0)");
    c.fillStyle = glow; c.beginPath(); c.arc(18, -59, 12, 0, 7); c.fill();
    c.fillStyle = "#a8f0d8"; c.beginPath(); c.arc(18, -59, 4.4, 0, 7); c.fill();
  } else if (u.kind === "warlord") {
    c.fillStyle = "#7e1f18"; // great red cape
    c.beginPath(); c.moveTo(-8, -48); c.quadraticCurveTo(-26, -30, -22, -2); c.lineTo(6, -2); c.closePath(); c.fill();
    c.fillStyle = steel; c.beginPath(); c.arc(0, -57, 11, Math.PI, 0); c.fill(); c.fillRect(-11, -58, 22, 5);
    c.fillStyle = "#14161c"; c.fillRect(-2, -56.5, 12, 4.6); // visor
    c.fillStyle = "#ff5a3c"; c.beginPath(); c.arc(6.4, -54.2, 1.8, 0, 7); c.fill(); // ember eye
    c.strokeStyle = "#e8dcc0"; c.lineWidth = 4.4; c.lineCap = "round"; // crown horns
    c.beginPath(); c.moveTo(-8, -62); c.quadraticCurveTo(-19, -72, -17, -58); c.stroke();
    c.beginPath(); c.moveTo(9, -62); c.quadraticCurveTo(19, -72, 17, -58); c.stroke();
    c.fillStyle = GOLD; c.fillRect(-8, -66, 17, 4.5);
    c.fillStyle = RED; c.beginPath(); c.arc(0.5, -38, 5, 0, 7); c.fill(); // ember heart gem
    c.strokeStyle = steel; c.lineWidth = 4.6;
    c.beginPath(); c.moveTo(13, -30); c.lineTo(28, -60); c.stroke(); // greatsword
    c.strokeStyle = GOLD; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(8, -38); c.lineTo(18, -32); c.stroke();
    c.fillStyle = dark; // spiked pauldrons
    c.beginPath(); c.arc(-13, -46, 8, Math.PI, 0); c.fill();
    c.beginPath(); c.arc(13, -46, 8, Math.PI, 0); c.fill();
  }
  c.restore();
}

/* ---------------- particles & floating combat text ---------------- */
function drawParticles(c, state) {
  for (const p of state.particles) {
    c.globalAlpha = Math.max(0, p.life);
    c.fillStyle = p.color;
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
}
function drawFloats(c, state, now) {
  for (const f of state.floats) {
    const age = (now - f.born) / 1400;
    if (age > 1) continue;
    c.save(); c.globalAlpha = 1 - age * age;
    const y = f.y - age * 44;
    c.font = `bold ${f.size}px Georgia, serif`; c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = 5; c.strokeStyle = "rgba(10,6,10,.9)";
    c.strokeText(f.text, f.x, y); c.fillStyle = f.color; c.fillText(f.text, f.x, y);
    c.restore();
  }
}

/* ---------------- bottom strip: terrain readout + controls ---------------- */
function drawBottomStrip(c, state) {
  const x = BOARD_X - 8, y = BOARD_Y + ROWS * TILE + 16, w = COLS * TILE + 16;
  rr(c, x, y, w, 800 - y - 14, 12);
  c.fillStyle = "rgba(16,12,24,.92)"; c.fill();
  c.lineWidth = 1.5; c.strokeStyle = "rgba(242,193,78,.35)"; c.stroke();
  const cur = state.cursor || { x: 0, y: 0 };
  const t = terrainAt(state, cur.x, cur.y);
  const who = state.units.find((u) => !u.dead && u.x === cur.x && u.y === cur.y);
  text(c, who ? `${who.name} · ${who.title} — HP ${who.hp}/${who.maxHp}` : `${t.name} — ${t.note}`,
    x + 18, y + 24, 16.5, who ? (who.hero ? "#a8d4ff" : "#ffb0a0") : INK);
  text(c, "Click blue tile to move · click a red-marked foe to strike · Q ability · E wait · WASD cursor, Enter confirm, Esc cancel",
    x + 18, y + 52, 13.5, DIM, "left", "normal");
  text(c, "Forest/ruins give cover · hills hit harder · rivers block · bridges choke", x + 18, y + 76, 13.5, "#9a8a68", "left", "normal");
}

/* ---------------- side command panel ---------------- */
function drawSidePanel(c, state, now) {
  const x = PANEL_X;
  rr(c, x, 84, PANEL_W, 702, 14);
  c.fillStyle = "rgba(18,13,27,.96)"; c.fill();
  c.lineWidth = 2; c.strokeStyle = "rgba(242,193,78,.5)"; c.stroke();
  text(c, state.mapName, x + 20, 108, 19, GOLD);
  // objective ribbon
  rr(c, x + 16, 124, PANEL_W - 32, 40, 9);
  c.fillStyle = "#33220f"; c.fill(); c.strokeStyle = "rgba(242,193,78,.55)"; c.lineWidth = 1.5; c.stroke();
  text(c, "⚑ " + state.objective, x + PANEL_W / 2, 145, 15.5, "#ffe9b0", "center");
  const active = state.units.find((u) => u.id === state.order[state.turnIdx]);
  if (active) drawUnitCard(c, state, active);
  drawActionButtons(c, state, active);
  drawPreviewBox(c, state);
  // combat log
  text(c, "COMBAT LOG", x + 20, 648, 12.5, DIM);
  state.log.slice(-4).forEach((line, i) =>
    text(c, line.text, x + 20, 670 + i * 21, 13.5, line.color, "left", "normal"));
  // restart
  const rb = buttonRects().find((b) => b.id === "restart");
  rr(c, rb.x, rb.y, rb.w, rb.h, 9); c.fillStyle = "#241a30"; c.fill();
  c.strokeStyle = "rgba(201,184,150,.5)"; c.lineWidth = 1.5; c.stroke();
  text(c, "↻ Restart", rb.x + rb.w / 2, rb.y + rb.h / 2 + 1, 14, DIM, "center");
  text(c, `Foes left: ${state.units.filter((u) => !u.dead && !u.hero).length} · Heroes standing: ${state.units.filter((u) => !u.dead && u.hero).length}/4`,
    x + 20, 760, 13.5, DIM, "left", "normal");
}

function drawUnitCard(c, state, u) {
  const x = PANEL_X;
  rr(c, x + 16, 176, PANEL_W - 32, 196, 11);
  c.fillStyle = u.hero ? "#1d2a44" : "#3d1d1d"; c.fill();
  c.lineWidth = 2; c.strokeStyle = u.hero ? "#5aa7e8" : "#e05a4a"; c.stroke();
  // portrait plinth
  rr(c, x + 28, 190, 104, 168, 10);
  const g = c.createLinearGradient(0, 190, 0, 358);
  g.addColorStop(0, "#3a2c4e"); g.addColorStop(1, "#1c1428");
  c.fillStyle = g; c.fill(); c.strokeStyle = "rgba(242,193,78,.6)"; c.stroke();
  drawUnitFigure(c, u, x + 80, 344, 1.55);
  text(c, u.hero ? "YOUR TURN" : "ENEMY TURN", x + 80, 204, 12, u.hero ? "#a8d4ff" : "#ffb0a0", "center");
  text(c, u.name, x + 148, 202, 23, INK);
  text(c, u.title + (u.boss ? "  ★ BOSS" : ""), x + 148, 228, 15, GOLD, "left", "normal");
  // HP bar
  c.fillStyle = "#100c18"; rr(c, x + 148, 242, 268, 17, 5); c.fill();
  c.fillStyle = u.hp / u.maxHp > 0.35 ? "#7ec850" : RED;
  rr(c, x + 148, 242, 268 * Math.max(0, u.hp / u.maxHp), 17, 5); c.fill();
  text(c, `HP ${u.hp} / ${u.maxHp}`, x + 282, 251, 13.5, "#fff", "center");
  const stats = [["MOV", u.mov], ["RANGE", u.minR === u.maxR ? u.maxR : `${u.minR}–${u.maxR}`],
    ["ATK", u.atk], ["DEF", u.def], ["SPD", u.spd]];
  stats.forEach(([label, v], i) => {
    const sx = x + 148 + i * 55;
    rr(c, sx, 268, 50, 46, 8); c.fillStyle = "rgba(10,8,16,.55)"; c.fill();
    text(c, label, sx + 25, 281, 10.5, DIM, "center");
    text(c, String(v), sx + 25, 300, 18, INK, "center");
  });
  if (u.hero) {
    text(c, `✦ ${u.ability}${u.cooldown ? `  (ready in ${u.cooldown})` : "  — ready"}`,
      x + 148, 334, 15.5, u.cooldown ? DIM : "#ffd76e");
    text(c, u.abilityText, x + 148, 355, 13, DIM, "left", "normal");
  } else {
    text(c, u.abilityText, x + 148, 340, 13.5, DIM, "left", "normal");
  }
}

function drawActionButtons(c, state, active) {
  const canAct = state.phase === "play" && active && active.hero && !active.acted;
  const labels = {
    attack: "⚔ Attack",
    ability: active ? `✦ ${active.ability.split(" ")[0]}` : "✦ Ability",
    wait: "⏳ Wait (E)",
  };
  for (const b of buttonRects().filter((b) => b.id !== "restart")) {
    const on = canAct && ((b.id === "attack" && state.mode !== "ability") ||
      (b.id === "ability" && state.mode === "ability"));
    const disabled = !canAct || (b.id === "ability" && active && active.cooldown > 0);
    rr(c, b.x, b.y, b.w, b.h, 10);
    c.fillStyle = on ? "#6e4a14" : "#2a2038"; c.fill();
    c.lineWidth = on ? 3 : 1.8;
    c.strokeStyle = disabled ? "rgba(140,128,105,.4)" : (on ? GOLD : "rgba(242,193,78,.65)"); c.stroke();
    text(c, labels[b.id], b.x + b.w / 2, b.y + b.h / 2 + 1, 16,
      disabled ? "#8a7c62" : "#ffe9b0", "center");
  }
  const hint = !active ? "" : !active.hero ? "The host is moving…"
    : active.acted ? "" : state.mode === "ability" ? "Choose the ability's target tile"
    : active.moved ? "Now strike a red-marked foe, use an ability, or Wait"
    : "Move on a blue tile, or strike from here";
  text(c, hint, PANEL_X + PANEL_W / 2, 532, 14.5, "#a8d4ff", "center", "normal");
}

/** The damage preview: odds, damage, counter, and the reason behind the odds. */
function drawPreviewBox(c, state) {
  const x = PANEL_X;
  rr(c, x + 16, 546, PANEL_W - 32, 88, 11);
  c.fillStyle = "rgba(10,8,16,.6)"; c.fill();
  c.lineWidth = 1.5; c.strokeStyle = "rgba(224,90,74,.55)"; c.stroke();
  const pv = state.preview;
  if (!pv) {
    text(c, "Hover a foe in range to preview the blow:", x + 32, 574, 14.5, DIM, "left", "normal");
    text(c, "hit chance · damage · counterattack · cover", x + 32, 600, 14.5, DIM, "left", "normal");
    return;
  }
  const { attacker, defender } = pv;
  const p = pv.p || previewStrike(state, attacker, defender);
  text(c, `${attacker.name} → ${defender.name}`, x + 32, 566, 16.5, INK);
  text(c, `${p.hit}% to hit`, x + PANEL_W - 32, 566, 19, p.hit >= 75 ? "#7ec850" : "#ffb84e", "right");
  text(c, `Damage ${p.damage}${p.kills ? "  — LETHAL" : `  (foe left at ${defender.hp - p.damage} HP)`}`,
    x + 32, 592, 15, p.kills ? "#ffd76e" : INK, "left", "normal");
  text(c, p.counter ? `Counter: ${p.counter.hit}% for ${p.counter.damage}` : "No counterattack",
    x + PANEL_W - 32, 592, 14.5, p.counter ? "#ffb0a0" : "#7ec850", "right", "normal");
  text(c, p.reasons.length ? "Why: " + p.reasons.join(" · ") : "Why: open ground, a clean shot",
    x + 32, 616, 13.5, DIM, "left", "normal");
  // floating tag over the defender on the board
  const fx = BOARD_X + defender.px * TILE + 32, fy = BOARD_Y + defender.py * TILE - 16;
  rr(c, fx - 62, fy - 15, 124, 30, 8);
  c.fillStyle = "rgba(12,8,14,.92)"; c.fill();
  c.lineWidth = 2; c.strokeStyle = GOLD; c.stroke();
  text(c, `${p.hit}% · ${p.damage} dmg`, fx, fy + 1, 15.5, "#ffe9b0", "center");
}

function drawBanner(c, label) {
  rr(c, 252, 330, 540, 64, 14);
  c.fillStyle = "rgba(12,8,16,.88)"; c.fill();
  c.lineWidth = 2.5; c.strokeStyle = GOLD; c.stroke();
  text(c, label, 522, 363, 27, "#ffe9b0", "center");
}

function drawEndOverlay(c, state) {
  c.fillStyle = "rgba(8,5,12,.66)"; c.fillRect(BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16);
  const cx = BOARD_X + COLS * TILE / 2;
  rr(c, cx - 300, 218, 600, 330, 18);
  c.fillStyle = "rgba(24,17,34,.97)"; c.fill();
  c.lineWidth = 3; c.strokeStyle = GOLD; c.stroke();
  const won = state.phase !== "defeat";
  text(c, state.phase === "victory" ? "⚑  THE BANNER IS YOURS" : state.phase === "battleWon" ? "⚑  THE FORD IS TAKEN" : "THE BANNER FALLS",
    cx, 272, 31, won ? "#ffd76e" : "#ff9a8a", "center");
  text(c, state.phase === "victory" ? "Warlord Vexkar is routed. The ember banner flies again."
    : state.phase === "battleWon" ? "The host breaks at the river. But Vexkar waits in his ruins…"
    : "Your heroes are scattered. Regroup and try the ford again.",
    cx, 308, 16, INK, "center", "normal");
  const heroes = state.units.filter((u) => u.hero);
  const mvp = [...heroes].sort((a, b) => b.dealt - a.dealt)[0];
  const rows = [
    ["Rounds fought", state.stats.rounds], ["Foes routed", state.stats.kills],
    ["Heroes standing", `${heroes.filter((u) => !u.dead).length} / 4`],
    ["MVP", mvp ? `${mvp.name} (${mvp.dealt} damage)` : "—"],
  ];
  rows.forEach(([label, v], i) => {
    text(c, label, cx - 210, 356 + i * 36, 16.5, DIM, "left", "normal");
    text(c, String(v), cx + 210, 356 + i * 36, 17.5, INK, "right");
  });
  rr(c, cx - 150, 492, 300, 46, 11);
  c.fillStyle = "#6e4a14"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = GOLD; c.stroke();
  text(c, state.phase === "battleWon" ? "March on the ruins  →" : "Play again  (R)", cx, 516, 18, "#ffe9b0", "center");
  state.endButton = { x: cx - 150, y: 492, w: 300, h: 46 };
}
export { key };
